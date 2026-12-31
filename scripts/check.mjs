// Checks the built site in dist/ for broken links, plain HTTP URLs, CSP violations,
// and missing security files or headers.
import { existsSync, statSync } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import path from 'node:path';
import { findScripts } from './scripts.mjs';

const requiredFiles = [
  '404.html',
  '_headers',
  'index.html',
  'robots.txt',
  'llms.txt',
  'llms-full.txt',
  'docs.md',
  'docs/sources.md',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'favicon.svg',
  'og.png',
  '.well-known/security.txt',
];
const requiredHeaders = [
  'Content-Security-Policy',
  'Strict-Transport-Security',
  'X-Content-Type-Options',
  'Referrer-Policy',
  'Permissions-Policy',
  'Cross-Origin-Opener-Policy',
  'Cross-Origin-Resource-Policy',
  'X-Permitted-Cross-Domain-Policies',
];
const requiredCspDirectives = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
];

const problems = [];
for (const file of requiredFiles) {
  if (!existsSync(path.join('dist', file))) problems.push(`missing dist/${file}`);
}

// Check security headers in dist/_headers.
const headersPath = path.join('dist', '_headers');
if (existsSync(headersPath)) {
  const raw = await readFile(headersPath, 'utf8');
  const blocks = new Map();
  let current = null;
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    if (trimmed.length > 2000) problems.push(`_headers line exceeds 2000 bytes: ${trimmed.slice(0, 60)}...`);
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      current = trimmed;
      blocks.set(current, new Map());
    } else if (current && !trimmed.startsWith('!')) {
      const colon = trimmed.indexOf(':');
      if (colon < 1) {
        problems.push(`malformed header line under ${current}: ${trimmed}`);
        continue;
      }
      const name = trimmed.slice(0, colon).trim().toLowerCase();
      const value = trimmed.slice(colon + 1).trim();
      blocks.get(current).set(name, value);
    }
  }
  const global = blocks.get('/*');
  if (!global) {
    problems.push('_headers is missing the global /* block');
  } else {
    for (const header of requiredHeaders) {
      if (!global.has(header.toLowerCase())) problems.push(`/* is missing header ${header}`);
    }
    const csp = global.get('content-security-policy') ?? '';
    for (const directive of requiredCspDirectives) {
      if (!csp.split(';').map((d) => d.trim()).includes(directive)) {
        problems.push(`/* Content-Security-Policy is missing "${directive}"`);
      }
    }
    for (const forbidden of ["'unsafe-inline'", "'unsafe-eval'", '*']) {
      if (csp.includes(forbidden)) problems.push(`/* Content-Security-Policy must not contain ${forbidden}`);
    }
  }
}

// Collect HTML files and their element IDs.
const htmlFiles = [];
for await (const file of glob('dist/**/*.html')) htmlFiles.push(file.split(path.sep).join('/'));
if (htmlFiles.length === 0) problems.push('no HTML files found in dist/');

const htmlContents = new Map();
const pageIds = new Map();
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  htmlContents.set(file, html);
  pageIds.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
}

const isFile = (filePath) => existsSync(filePath) && statSync(filePath).isFile();
const resolveHtml = (pathname) => {
  const clean = pathname.replace(/^\/+/, '');
  const asIndex = path.join('dist', clean, 'index.html').split(path.sep).join('/');
  if (isFile(asIndex)) return asIndex;
  const asFile = path.join('dist', clean).split(path.sep).join('/');
  if (asFile.endsWith('.html') && isFile(asFile)) return asFile;
  return null;
};

for (const file of htmlFiles) {
  const html = htmlContents.get(file);
  const isDocs = file.startsWith('dist/docs/') || file === 'dist/docs.html';

  // Strict CSP check on non-docs pages.
  if (!isDocs) {
    for (const { attrs, body } of findScripts(html)) {
      if (!/\ssrc=|application\/(ld\+)?json/i.test(attrs) && body.trim()) {
        problems.push(`${file}: unexpected inline <script> (blocked by /* CSP)`);
      }
    }
    if (/\sstyle\s*=\s*["']/i.test(html)) {
      problems.push(`${file}: unexpected inline style attribute (blocked by /* CSP)`);
    }
  }

  // Internal src references must exist.
  for (const [, src] of html.matchAll(/\ssrc="([^"]+)"/g)) {
    if (src.startsWith('http://')) {
      problems.push(`${file}: plain http:// src ${src}`);
      continue;
    }
    if (!src.startsWith('/') || src.startsWith('//')) continue;
    const pathname = src.split(/[?#]/)[0];
    if (!isFile(path.join('dist', pathname.replace(/^\/+/, '')))) {
      problems.push(`${file}: missing src ${src}`);
    }
  }

  // Internal href references and fragments must exist; reject plain http:// links.
  for (const [, href] of html.matchAll(/\shref="([^"]+)"/g)) {
    if (href.startsWith('http://')) {
      problems.push(`${file}: plain http:// href ${href}`);
      continue;
    }
    if (href.startsWith('#')) {
      const id = decodeURIComponent(href.slice(1));
      if (id && !pageIds.get(file).has(id)) problems.push(`${file}: broken fragment ${href}`);
      continue;
    }
    if (!href.startsWith('/') || href.startsWith('//')) continue;
    const [rawPath, rawHash] = href.split('?')[0].split('#');
    const clean = rawPath.replace(/^\/+/, '');
    const targetFile = resolveHtml(rawPath);
    const exists = Boolean(targetFile) || isFile(path.join('dist', clean));
    if (!exists) {
      problems.push(`${file}: broken internal link ${href}`);
    } else if (rawHash && targetFile && pageIds.has(targetFile)) {
      const id = decodeURIComponent(rawHash);
      if (id && !pageIds.get(targetFile).has(id)) problems.push(`${file}: broken fragment ${href}`);
    }
  }
}

// Check that policy pages are noindex and excluded from the sitemap, while homepage and docs are included.
const sitemapPath = path.join('dist', 'sitemap-0.xml');
if (existsSync(sitemapPath)) {
  const sitemap = await readFile(sitemapPath, 'utf8');
  for (const excluded of ['/privacy', '/terms', '/security']) {
    if (sitemap.includes(`<loc>https://alertfold.com${excluded}</loc>`)) {
      problems.push(`sitemap-0.xml must not include ${excluded}`);
    }
    const policyHtml = path.join('dist', excluded.slice(1), 'index.html');
    if (existsSync(policyHtml)) {
      const content = await readFile(policyHtml, 'utf8');
      if (!content.includes('<meta name="robots" content="noindex">')) {
        problems.push(`${policyHtml}: missing noindex meta tag`);
      }
    }
  }
  for (const included of ['/', '/docs', '/docs/sources']) {
    if (!sitemap.includes(`<loc>https://alertfold.com${included}</loc>`)) {
      problems.push(`sitemap-0.xml is missing ${included}`);
    }
  }
}

if (problems.length) {
  for (const problem of problems) console.error(`Check failed: ${problem}`);
  process.exit(1);
}
console.log(`Checked ${htmlFiles.length} pages, links, assets, CSP and headers`);

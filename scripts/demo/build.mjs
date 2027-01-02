// Builds dist-demo/ for demo.alertfold.com using the real Alertfold web UI,
// injecting scripts/demo/demo-shim.js and fresh generated demo data.
//
// Usage:
//   node scripts/demo/build.mjs [--alertfold ../alertfold] [--rebuild] [--out dist-demo] [--now ISO] [--seed VALUE]
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { check } from './check.mjs';
import { buildDataset } from './generate.mjs';

const SCRIPTS = ['demo-shim.js', 'demo-playground.js'];
const EXPECTED_SOURCE_KINDS = [
  'events', 'alertmanager', 'gatus', 'diun', 'watchtower', 'trivy',
  'crowdsec', 'fail2ban', 'beszel', 'healthchecks', 'uptimekuma',
  'jobs', 'github', 'tls', 'proxmox', 'pbs',
];

const DEMO_HEADERS = `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Permitted-Cross-Domain-Policies: none
  X-Robots-Tag: noindex, nofollow

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/demo-data.json
  Cache-Control: no-cache
  Content-Type: application/json; charset=utf-8
`;

function parseArgs(argv) {
  let alertfold = process.env.ALERTFOLD ?? '../alertfold';
  let out = 'dist-demo';
  let rebuild = false;
  let now = new Date().toISOString();
  let seed = process.env.DEMO_SEED || now.slice(0, 13);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--alertfold' && argv[i + 1]) alertfold = argv[++i];
    else if (arg === '--out' && argv[i + 1]) out = argv[++i];
    else if (arg === '--rebuild') rebuild = true;
    else if (arg === '--now' && argv[i + 1]) now = argv[++i];
    else if (arg === '--seed' && argv[i + 1]) seed = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  const nowMs = Date.parse(now);
  if (Number.isNaN(nowMs)) throw new Error(`Invalid --now timestamp: ${now}`);
  return { alertfold: path.resolve(alertfold), out: path.resolve(out), rebuild, nowMs, seed };
}

function findProgram(name, fallbacks) {
  for (const candidate of fallbacks) {
    if (existsSync(candidate)) return candidate;
  }
  return name;
}

function removeGzipFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) removeGzipFiles(full);
    else if (entry.name.endsWith('.gz')) rmSync(full);
  }
}

async function main() {
  const { alertfold, out, rebuild, nowMs, seed } = parseArgs(process.argv.slice(2));
  const webDir = path.join(alertfold, 'web');
  const builtPagesDir = path.join(alertfold, 'crates', 'alertfold-server', 'pages');
  const themeJs = path.join(alertfold, 'crates', 'alertfold-server', 'templates', 'theme.js');

  if (!existsSync(webDir)) throw new Error(`Alertfold web directory not found: ${webDir}`);
  if (!existsSync(themeJs)) throw new Error(`Alertfold theme.js not found: ${themeJs}`);

  const needBuild = rebuild || !existsSync(path.join(builtPagesDir, 'index.html'));
  if (needBuild) {
    const bun = findProgram('bun', [
      path.join(process.env.HOME ?? '', '.bun', 'bin', 'bun'),
      '/usr/local/bin/bun',
      '/opt/homebrew/bin/bun',
    ]);
    console.log(`Installing web dependencies in ${webDir}...`);
    execFileSync(bun, ['install', '--frozen-lockfile'], { cwd: webDir, stdio: 'inherit' });
    console.log(`Building Alertfold web UI in ${webDir}...`);
    execFileSync(bun, ['run', 'build'], { cwd: webDir, stdio: 'inherit' });
  } else {
    console.log(`Using built Alertfold web UI from ${builtPagesDir} (pass --rebuild to rebuild)`);
  }

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(builtPagesDir, out, { recursive: true });
  removeGzipFiles(out);

  // Modules run in order, so window.fetch is patched before the app starts.
  const indexPath = path.join(out, 'index.html');
  const html = readFileSync(indexPath, 'utf8');
  if (!html.includes('<script type="module"')) {
    throw new Error('Could not find <script type="module"> in Alertfold index.html');
  }
  const patched = html.replace(
    '<script type="module"',
    '<script type="module" src="/demo-shim.js"></script>\n    <script type="module"',
  );
  writeFileSync(indexPath, patched);

  copyFileSync(themeJs, path.join(out, 'theme.js'));
  for (const name of SCRIPTS) copyFileSync(fileURLToPath(new URL(name, import.meta.url)), path.join(out, name));
  writeFileSync(path.join(out, '_headers'), DEMO_HEADERS);
  // They have to read the pages to see that X-Robots-Tag keeps them out of the results.
  writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow:\n');

  const dataset = buildDataset({ nowMs, seed });
  validateDataset(dataset);
  const dataPath = path.join(out, 'demo-data.json');
  const json = JSON.stringify(dataset);
  writeFileSync(dataPath, json);

  // Verify required output files.
  for (const required of ['index.html', ...SCRIPTS, 'demo-data.json', 'theme.js', '_headers', 'robots.txt']) {
    if (!existsSync(path.join(out, required))) throw new Error(`Missing demo output file: ${required}`);
  }

  await check({ data: json, webDir });

  const openCount = dataset.incidents.filter((i) => i.status === 'open').length;
  const kb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  console.log(
    `Built ${out}: demo-data.json ${kb} KB (${dataset.sources.length} sources, ${openCount} open alerts, ${dataset.attacks.length} attacks, seed=${seed})`,
  );
}

function validateDataset(dataset) {
  const presentKinds = new Set(dataset.sources.map((s) => s.kind));
  for (const kind of EXPECTED_SOURCE_KINDS) {
    if (!presentKinds.has(kind)) throw new Error(`Demo dataset is missing source kind: ${kind}`);
    const names = new Set(dataset.sources.filter((s) => s.kind === kind).map((s) => s.name));
    // Those of CrowdSec and fail2ban are made from the attacks.
    if (!dataset.incidents.some((inc) => names.has(inc.source)) && !dataset.attacks.some((a) => a.tool === kind)) {
      throw new Error(`Demo dataset has no incidents for source kind: ${kind}`);
    }
  }
  for (const days of [1, 7, 30, 90]) {
    const range = dataset.websitesByDays[days];
    if (!range || range.sites.length === 0) throw new Error(`Demo dataset is missing websites for ${days}d`);
    for (const site of range.sites) {
      if (range.parts.length !== site.website.parts.length + 1) {
        throw new Error(`Website ${site.website.id} (${days}d) parts length mismatch`);
      }
    }
  }
  if (!dataset.attacks.length) throw new Error('Demo dataset has no attacks');
}

await main();

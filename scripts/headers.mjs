// The documentation has a few scripts inside of its pages, and its search needs
// WebAssembly. Only /docs gets that, and only for these exact scripts. The search runs
// in a worker, which has the rules of its own file.
import { createHash } from 'node:crypto';
import { appendFile, glob, readFile } from 'node:fs/promises';

const hashes = new Set();
for await (const file of glob('dist/docs/**/*.html')) {
  for (const [, attributes, script] of (await readFile(file, 'utf8')).matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=|application\/(ld\+)?json/.test(attributes) || !script) continue;
    hashes.add(`'sha256-${createHash('sha256').update(script).digest('base64')}'`);
  }
}
if (hashes.size === 0 || hashes.size > 12) throw new Error(`${hashes.size} inline scripts in /docs`);
const policy = (scripts) => `default-src 'none'; script-src ${['\'self\'', '\'wasm-unsafe-eval\'', ...scripts].join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
if (policy(hashes).length > 1900) throw new Error('the policy is too long for Cloudflare');
const rule = (path, scripts) => `\n${path}\n  ! Content-Security-Policy\n  Content-Security-Policy: ${policy(scripts)}\n`;
await appendFile('dist/_headers', rule('/docs', hashes) + rule('/docs/*', hashes) + rule('/pagefind/*', []));
const written = await readFile('dist/_headers', 'utf8');
for (const line of written.split('\n')) {
  const trimmed = line.trim();
  if (trimmed.length > 2000) throw new Error(`header line exceeds Cloudflare's 2000-byte limit (${trimmed.length})`);
}
console.log(`/docs: ${hashes.size} inline scripts allowed`);

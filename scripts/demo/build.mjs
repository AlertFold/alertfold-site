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
import { buildDataset } from './generate.mjs';

const DEMO_HEADERS = `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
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

function main() {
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
    if (!existsSync(path.join(webDir, 'node_modules'))) {
      console.log(`Installing web dependencies in ${webDir}...`);
      execFileSync(bun, ['install', '--frozen-lockfile'], { cwd: webDir, stdio: 'inherit' });
    }
    console.log(`Building Alertfold web UI in ${webDir}...`);
    execFileSync(bun, ['run', 'build'], { cwd: webDir, stdio: 'inherit' });
  } else {
    console.log(`Using built Alertfold web UI from ${builtPagesDir} (pass --rebuild to rebuild)`);
  }

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  cpSync(builtPagesDir, out, { recursive: true });
  removeGzipFiles(out);

  // Inject the demo shim before the app module script so window.fetch is patched first.
  const indexPath = path.join(out, 'index.html');
  const html = readFileSync(indexPath, 'utf8');
  if (!html.includes('<script type="module"')) {
    throw new Error('Could not find <script type="module"> in Alertfold index.html');
  }
  const patched = html.replace(
    '<script type="module"',
    '<script src="/demo-shim.js"></script>\n    <script type="module"',
  );
  writeFileSync(indexPath, patched);

  copyFileSync(themeJs, path.join(out, 'theme.js'));
  copyFileSync(path.resolve('scripts/demo/demo-shim.js'), path.join(out, 'demo-shim.js'));
  writeFileSync(path.join(out, '_headers'), DEMO_HEADERS);
  writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

  const dataset = buildDataset({ nowMs, seed });
  const dataPath = path.join(out, 'demo-data.json');
  const json = JSON.stringify(dataset);
  writeFileSync(dataPath, json);

  // Verify required output files.
  for (const required of ['index.html', 'demo-shim.js', 'demo-data.json', 'theme.js', '_headers', 'robots.txt']) {
    if (!existsSync(path.join(out, required))) throw new Error(`Missing demo output file: ${required}`);
  }

  const openCount = dataset.incidents.filter((i) => i.status === 'open').length;
  const kb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  console.log(
    `Built ${out}: demo-data.json ${kb} KB (${dataset.sources.length} sources, ${openCount} open alerts, ${dataset.attacks.length} attacks, seed=${seed})`,
  );
}

main();

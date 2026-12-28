// Stops a release with a security.txt that is missing required fields or no longer valid.
import { readFile } from 'node:fs/promises';

const DAY_MS = 24 * 60 * 60 * 1000;
const problems = [];
const text = await readFile('public/.well-known/security.txt', 'utf8');
const field = (name) => text.match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1]?.trim();

const contact = field('Contact');
const expires = field('Expires');
const canonical = field('Canonical');
const policy = field('Policy');

if (!contact) problems.push('public/.well-known/security.txt is missing Contact');
if (!canonical) problems.push('public/.well-known/security.txt is missing Canonical');
else if (!canonical.startsWith('https://')) problems.push('public/.well-known/security.txt Canonical must use https://');
if (policy && !policy.startsWith('https://')) problems.push('public/.well-known/security.txt Policy must use https://');

const expiresAt = Date.parse(expires ?? '');
if (!expires || Number.isNaN(expiresAt)) {
  problems.push('public/.well-known/security.txt has a missing or invalid Expires date');
} else if (expiresAt <= Date.now()) {
  problems.push('public/.well-known/security.txt has expired');
} else if (expiresAt - Date.now() < 30 * DAY_MS) {
  const days = Math.floor((expiresAt - Date.now()) / DAY_MS);
  const message = `public/.well-known/security.txt expires in ${days} day(s) (${expires})`;
  if (process.env.GITHUB_ACTIONS) console.log(`::warning::${message}`);
  else console.warn(`Warning: ${message}`);
}

for (const problem of problems) console.error(`Not ready: ${problem}`);
process.exit(problems.length ? 1 : 0);

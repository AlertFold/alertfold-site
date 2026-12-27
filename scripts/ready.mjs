// Stops a release that would say something untrue or leave out what the law asks for.
import { readFile } from 'node:fs/promises';

const problems = [];
const site = await readFile('src/data/site.ts', 'utf8');
if (/export const owner[^=]*= null/.test(site)) problems.push('src/data/site.ts: `owner` is empty, and the policies must say who is responsible');
const expires = (await readFile('public/.well-known/security.txt', 'utf8')).match(/^Expires: (.+)$/m)?.[1];
if (!(Date.parse(expires) > Date.now())) problems.push('public/.well-known/security.txt has expired');
for (const problem of problems) console.error(`Not ready: ${problem}`);
process.exit(problems.length ? 1 : 0);

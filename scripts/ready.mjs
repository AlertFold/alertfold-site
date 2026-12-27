// Stops a release with a security.txt that is no longer valid.
import { readFile } from 'node:fs/promises';

const problems = [];
const expires = (await readFile('public/.well-known/security.txt', 'utf8')).match(/^Expires: (.+)$/m)?.[1];
if (!(Date.parse(expires) > Date.now())) problems.push('public/.well-known/security.txt has expired');
for (const problem of problems) console.error(`Not ready: ${problem}`);
process.exit(problems.length ? 1 : 0);

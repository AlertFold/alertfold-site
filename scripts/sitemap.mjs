// Removes non-indexed policy pages from the generated sitemap.
import { readFile, writeFile } from 'node:fs/promises';

const SITEMAP = 'dist/sitemap-0.xml';
const EXCLUDED = new Set([
  'https://alertfold.com/privacy',
  'https://alertfold.com/terms',
  'https://alertfold.com/security',
]);

const xml = await readFile(SITEMAP, 'utf8');
let removed = 0;
const filtered = xml.replace(/<url><loc>([^<]+)<\/loc><\/url>/g, (match, loc) => {
  if (EXCLUDED.has(loc)) {
    removed += 1;
    return '';
  }
  return match;
});

if (removed === 0) throw new Error('expected policy URLs were not found in dist/sitemap-0.xml');
await writeFile(SITEMAP, filtered);
console.log(`sitemap: removed ${removed} excluded page(s)`);

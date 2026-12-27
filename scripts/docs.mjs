// Brings the documentation from the code: pnpm docs:sync [commit, branch or tag]
// The README and docs/sources.md of Alertfold are the originals. This cuts them
// into pages, and stops if they have a section that is on none of them.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const from = process.env.ALERTFOLD ?? '../alertfold';
const ref = process.argv[2] ?? 'origin/main';
const git = (...args) => execFileSync('git', ['-C', from, ...args], { encoding: 'utf8' });
const commit = git('rev-parse', '--short=12', ref).trim();
const files = { readme: git('show', `${ref}:README.md`), sources: git('show', `${ref}:docs/sources.md`) };

/** Each heading with its text, without what is inside of a block of code. */
function cut(text) {
  const found = [];
  let code = false;
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) code = !code;
    const heading = !code && line.match(/^(#{1,3}) (.+)$/);
    if (heading) found.push({ level: heading[1].length, name: heading[2], lines: [], used: false });
    else found.at(-1)?.lines.push(line);
  }
  return found;
}
const sections = Object.fromEntries(Object.entries(files).map(([name, text]) => [name, cut(text)]));

/** A section, with those inside of it. `after` and `until` keep a part of it. */
function take({ file, name, after, until }) {
  const all = sections[file];
  const first = all.findIndex((section) => section.name === name);
  if (first < 0) throw new Error(`${file}: there is no section "${name}"`);
  const { level } = all[first];
  let end = first + 1;
  while (level > 1 && end < all.length && all[end].level > level) end++;
  const inside = all.slice(first, end);
  for (const section of inside) section.used = true;
  let text = inside
    .map((section, i) => (i ? `${'#'.repeat(section.level - level + 1)} ${section.name}\n` : '') + section.lines.join('\n'))
    .join('\n');
  for (const [mark, side] of [[after, 1], [until, 0]]) {
    if (!mark) continue;
    const parts = text.split(mark);
    if (parts.length !== 2) throw new Error(`${file}, "${name}": "${mark}" is there ${parts.length - 1} times`);
    text = side ? parts[1] : parts[0];
  }
  return text.trim();
}

const source = (kind, title, description, order) => ({
  page: `sources/${kind}`, title, description, order,
  parts: [{ file: 'sources', name: `${title} (\`kind = "${kind}"\`)` }],
});
const PAGE = 'The page filters by status';
const pages = [
  { page: 'sources/index', title: 'How sources work', description: 'Every tool sends to the same address, with a token of its own.', order: 0, parts: [{ file: 'sources', name: 'Sources' }] },
  { page: 'sources/events', title: 'Your own scripts', description: 'Send an alert from a script, a cron job or your own program.', order: 1, parts: [{ file: 'readme', name: 'Connect your tools', after: 'anything else:' }, { file: 'sources', name: 'Your own events (`kind = "events"`)' }] },
  source('alertmanager', 'Alertmanager', 'Send the alerts of Prometheus and Loki to Alertfold.', 2),
  source('gatus', 'Gatus', 'Send the alerts of Gatus to Alertfold.', 3),
  source('beszel', 'Beszel', 'Send the alerts of Beszel to Alertfold.', 4),
  source('github', 'GitHub', 'Send Dependabot, code scanning, leaked secrets and failed workflows to Alertfold.', 5),
  source('trivy', 'Trivy', 'Send the vulnerabilities of your images to Alertfold.', 6),
  source('diun', 'Diun', 'Send the new versions of your images to Alertfold.', 7),
  source('crowdsec', 'CrowdSec', 'Send what CrowdSec sees and blocks to Alertfold.', 8),
  source('fail2ban', 'fail2ban', 'Send the bans of fail2ban to Alertfold.', 9),
  { page: 'channels/telegram', title: 'Telegram', description: 'A topic for each kind of alert, for you or for a group.', order: 1, parts: [{ file: 'readme', name: 'Telegram' }] },
  { page: 'channels/ntfy', title: 'ntfy', description: 'Notifications on your phone, with ntfy.sh or your own server.', order: 4, parts: [{ file: 'readme', name: 'ntfy' }] },
  { page: 'channels/email', title: 'Email', description: 'Alerts by email, with any mail server or with Resend.', order: 5, parts: [{ file: 'readme', name: 'Email' }] },
  { page: 'channels/webhook', title: 'Webhook', description: 'Every alert as signed JSON, for your own programs.', order: 6, parts: [{ file: 'sources', name: "Receiving Alertfold's webhook" }] },
  { page: 'grouping', title: 'Many alerts at once', description: 'Alerts that come together can share one message.', order: 5, parts: [{ file: 'readme', name: 'Many alerts at once' }] },
  { page: 'messages', title: 'Your own messages', description: 'Change what the messages say, with templates.', order: 6, parts: [{ file: 'readme', name: 'Your own messages', until: PAGE }] },
  { page: 'page', title: 'The page and the playground', description: 'See every alert, take it or silence it, and try your messages.', order: 7, parts: [{ file: 'readme', name: 'Your own messages', after: PAGE, keep: true }] },
  { page: 'hardening', title: 'Protect it', description: 'Sign-in, private networks and what may be public.', order: 1, parts: [{ file: 'readme', name: 'Hardening' }] },
  { page: 'watching', title: 'Watch Alertfold', description: 'Two checks, so that something outside can tell you that it is down.', order: 2, parts: [{ file: 'readme', name: 'Do not let it be your only alarm' }] },
];
/** On no page: what the landing or the pages written here already say. */
for (const [file, name] of [['readme', 'Alertfold'], ['readme', 'Try it'], ['readme', 'License']]) {
  sections[file].find((section) => section.name === name).used = true;
}

const links = {
  '#many-alerts-at-once': '/docs/grouping', '#your-own-messages': '/docs/messages', '#hardening': '/docs/hardening',
  'docs/sources.md': '/docs/sources',
};
for (const { page, title, description, order, parts } of pages) {
  let text = parts.map((part) => (part.keep ? part.after : '') + take(part).replace(/^/, part.keep ? ' ' : '')).join('\n\n');
  text = text.replace(/\]\((?!https?:|\/)([^)]+)\)/g, (_, link) => {
    // The address of the code is not public yet: the text stays, without a link.
    if (link.startsWith('crates/')) return ']';
    if (!links[link]) throw new Error(`${page}: there is no page for the link ${link}`);
    return `](${links[link]})`;
  }).replace(/\[(`[^`]+`)\](?!\()/g, '$1');
  const top = `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\nsidebar:\n  order: ${order}\n---\n\n<!-- From Alertfold ${commit}, by scripts/docs.mjs. Change it there. -->\n\n`;
  writeFileSync(`src/content/docs/docs/${page}.md`, `${top}${text}\n`);
}
const left = Object.entries(sections).flatMap(([file, all]) => all.filter(({ used }) => !used).map(({ name }) => `${file}: ${name}`));
if (left.length) {
  console.error(`On no page. Add them to scripts/docs.mjs:\n  ${left.join('\n  ')}`);
  process.exit(1);
}
console.log(`${pages.length} pages from ${commit}`);

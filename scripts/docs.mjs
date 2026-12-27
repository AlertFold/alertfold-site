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
    const heading = !code && line.match(/^(#{1,4}) (.+)$/);
    if (heading) found.push({ level: heading[1].length, name: heading[2], lines: [], used: false });
    else found.at(-1)?.lines.push(line);
  }
  return found;
}
const sections = Object.fromEntries(Object.entries(files).map(([name, text]) => [name, cut(text)]));

/** A section, with those inside of it, unless it is the title of a file. `after`
    keeps only what follows a text, and `heading` puts one on top. */
function take({ file, name, after, whole = false, heading }) {
  const all = sections[file];
  const first = all.findIndex((section) => section.name === name);
  if (first < 0) throw new Error(`${file}: there is no section "${name}"`);
  const { level } = all[first];
  let end = first + 1;
  while ((level > 1 || whole) && end < all.length && all[end].level > level) end++;
  const inside = all.slice(first, end);
  for (const section of inside) section.used = true;
  let text = inside
    .map((section, i) => (i ? `${'#'.repeat(section.level - level + 1)} ${section.name}\n` : '') + section.lines.join('\n'))
    .join('\n');
  if (after) {
    const parts = text.split(after);
    if (parts.length !== 2) throw new Error(`${file}, "${name}": "${after}" is there ${parts.length - 1} times`);
    text = parts[1];
  }
  return (heading ? `## ${heading}\n\n` : '') + text.trim();
}

const source = (kind, title, description, order) => ({
  page: `sources/${kind}`, title, description, order,
  parts: [{ file: 'sources', name: `${title} (\`kind = "${kind}"\`)` }],
});
const readme = (page, title, description, order, name = title) => ({ page, title, description, order, parts: [{ file: 'readme', name }] });
const pages = [
  { page: 'sources/index', title: 'Sources overview', description: 'How tools authenticate and send alerts to Alertfold.', order: 0, parts: [{ file: 'sources', name: 'Sources' }] },
  { page: 'sources/events', title: 'Custom events', description: 'Send alerts from scripts and applications with the HTTP API.', order: 1, parts: [{ file: 'readme', name: 'Sources', after: 'for how to connect each supported tool.' }, { file: 'sources', name: 'Custom events (`kind = "events"`)', heading: 'Event format' }] },
  source('jobs', 'Scheduled jobs', 'Get an alert when a backup or cron job fails or stops running.', 2),
  source('alertmanager', 'Alertmanager', 'Receive alerts from Prometheus and Loki through Alertmanager.', 3),
  source('gatus', 'Gatus', 'Receive alerts from Gatus health checks.', 4),
  source('uptimekuma', 'Uptime Kuma', 'Receive alerts from Uptime Kuma monitors.', 5),
  source('beszel', 'Beszel', 'Receive server and container alerts from Beszel.', 6),
  source('healthchecks', 'Healthchecks', 'Receive alerts when a check in Healthchecks goes down.', 7),
  source('github', 'GitHub', 'Receive Dependabot, code scanning, secret scanning and workflow alerts.', 8),
  source('trivy', 'Trivy', 'Track vulnerabilities in your container images.', 9),
  source('diun', 'Diun', 'Get notified about new versions of your container images.', 10),
  source('watchtower', 'Watchtower', 'Get notified when Watchtower updates a container, or fails to.', 11),
  source('crowdsec', 'CrowdSec', 'Receive CrowdSec decisions and monitor its health.', 12),
  source('fail2ban', 'fail2ban', 'Receive a notice for every address that fail2ban bans.', 13),
  readme('channels/telegram', 'Telegram', 'Send alerts to a private chat or a group, sorted into topics.', 1),
  readme('channels/slack', 'Slack', 'Send alerts to Slack channels with a bot.', 2),
  readme('channels/discord', 'Discord', 'Send alerts to a Discord channel or forum with a webhook.', 3),
  readme('channels/ntfy', 'ntfy', 'Send push notifications with ntfy.sh or your own server.', 4),
  readme('channels/gotify', 'Gotify', 'Send push notifications with your own Gotify server.', 5),
  readme('channels/email', 'Email', 'Send alerts by email through SMTP or Resend.', 6),
  { page: 'channels/webhook', title: 'Webhook', description: 'Send alerts as signed JSON to your own programs.', order: 7, parts: [{ file: 'sources', name: 'Webhook destination', whole: true }] },
  readme('grouping', 'Grouping alerts', 'Combine alerts that arrive close together into one message.', 5),
  readme('messages', 'Message templates', 'Customize the content of Telegram messages.', 6),
  readme('page', 'Web interface', 'Browse and silence alerts, and preview message templates.', 7),
  readme('hardening', 'Security', 'Protect the web interface and the Telegram webhook.', 1),
  readme('watching', 'Monitoring Alertfold', 'Use the health endpoints to monitor Alertfold from outside.', 2),
];
/** On no page: what the landing or the pages written here already say. */
for (const [file, name] of [['readme', 'Alertfold'], ['readme', 'Quick start'], ['readme', 'Docker'], ['readme', 'From source'], ['readme', 'Destinations'], ['readme', 'Webhook'], ['readme', 'Removing or renaming a destination'], ['readme', 'License']]) {
  sections[file].find((section) => section.name === name).used = true;
}

const links = {
  '#grouping-alerts': '/docs/grouping', '#message-templates': '/docs/messages',
  '#securing-the-telegram-webhook': '/docs/hardening#securing-the-telegram-webhook',
};
/** The notes of GitHub, as those of Starlight. */
const notes = (text) => text.replace(/^> \[!(\w+)\]\n((?:>.*\n?)+)/gm, (_, kind, lines) =>
  `:::${kind === 'NOTE' || kind === 'TIP' ? kind.toLowerCase() : 'caution'}\n${lines.replace(/^> ?/gm, '').trimEnd()}\n:::\n`);
for (const { page, title, description, order, parts } of pages) {
  // Nothing may ever answer at this address: people copy it with their tokens.
  let text = notes(parts.map(take).join('\n\n')).replaceAll('alerts.example.com', 'alerts.alertfold.com');
  text = text.replace(/\]\((?!https?:|\/)([^)]+)\)/g, (_, link) => {
    // The address of the code is not public yet: the text stays, without a link.
    if (link.startsWith('crates/')) return ']';
    if (!links[link]) throw new Error(`${page}: there is no page for the link ${link}`);
    return `](${links[link]})`;
  }).replace(/\[(`[^`]+`)\](?!\()/g, '$1');
  const label = page === 'sources/index' ? '  label: Overview\n' : '';
  const top = `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\nsidebar:\n${label}  order: ${order}\n---\n\n<!-- From Alertfold ${commit}, by scripts/docs.mjs. Change it there. -->\n\n`;
  writeFileSync(`src/content/docs/docs/${page}.md`, `${top}${text}\n`);
}
const left = Object.entries(sections).flatMap(([file, all]) => all.filter(({ used }) => !used).map(({ name }) => `${file}: ${name}`));
if (left.length) {
  console.error(`On no page. Add them to scripts/docs.mjs:\n  ${left.join('\n  ')}`);
  process.exit(1);
}
console.log(`${pages.length} pages from ${commit}`);

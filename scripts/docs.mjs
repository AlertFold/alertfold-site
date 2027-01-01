// Brings the documentation from the code: pnpm docs:sync [commit, branch or tag]
// The files in docs/ of Alertfold are the originals. This cuts them into pages, and
// stops if they have a section that is on none of them.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const from = process.env.ALERTFOLD ?? '../alertfold';
const ref = process.argv[2] ?? 'origin/main';
// One that starts with a dash would be an option of git.
if (!/^\w[\w./~^+@{}-]*$/.test(ref)) throw new Error(`${ref} is not a commit, branch or tag`);
// Where it is usually, and not the first one in the PATH, which anybody may have put there.
const program = ['/usr/bin/git', '/usr/local/bin/git', '/opt/homebrew/bin/git', 'C:\\Program Files\\Git\\cmd\\git.exe'].find((path) => existsSync(path));
if (!program) throw new Error('git is in none of the usual places: add yours to scripts/docs.mjs');
// A picture can be larger than the 1 MiB that fits by default.
const bytes = (...args) => execFileSync(program, ['-C', from, ...args], { maxBuffer: 64 * 1024 * 1024 });
const git = (...args) => bytes(...args).toString();
const commit = git('rev-parse', '--short=12', ref).trim();
const names = git('ls-tree', '--name-only', ref, 'docs/').trim().split('\n').flatMap((path) => path.match(/^docs\/(.+)\.md$/)?.[1] ?? []);
const files = Object.fromEntries(names.map((name) => [name, git('show', `${ref}:docs/${name}.md`)]));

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

/** A section, with those inside of it, unless it is the title of a file.
    `heading` puts one on top. */
function take({ file, name, whole = false, heading }) {
  const all = sections[file];
  const first = all.findIndex((section) => section.name === name);
  if (first < 0) throw new Error(`${file}: there is no section "${name}"`);
  const { level } = all[first];
  let end = first + 1;
  while ((level > 1 || whole) && end < all.length && all[end].level > level) end++;
  const inside = all.slice(first, end);
  for (const section of inside) section.used = true;
  const text = inside
    .map((section, i) => (i ? `${'#'.repeat(section.level - level + 1)} ${section.name}\n` : '') + section.lines.join('\n'))
    .join('\n');
  return (heading ? `## ${heading}\n\n` : '') + text.trim();
}

/** `website` is the official one. The description links to it, where it has the title. */
const source = (kind, title, description, order, website) => ({
  page: `sources/${kind}`, title, description, order, website,
  parts: [{ file: 'sources', name: `${title} (\`kind = "${kind}"\`)` }],
});
const channel = (page, title, description, order, website) => ({ page: `channels/${page}`, title, description, order, website, parts: [{ file: 'destinations', name: title }] });
/** A whole file. */
const file = (page, file, title, description, order) => ({ page, title, description, order, parts: [{ file, name: title, whole: true }] });
const pages = [
  { page: 'sources/index', title: 'Sources overview', description: 'How tools authenticate and send alerts to Alertfold.', order: 0, parts: [{ file: 'sources', name: 'Sources' }] },
  { page: 'sources/events', title: 'Custom events', description: 'Send alerts from scripts and applications with the HTTP API.', order: 1, parts: [{ file: 'sources', name: 'Custom events (`kind = "events"`)' }] },
  { page: 'sources/about', title: 'What alerts are about', description: 'How alerts of different tools about the same server, website or image are related.', order: 14, parts: [{ file: 'sources', name: 'What alerts are about' }] },
  // After 0.0.3: older versions do not have the section.
  ...(sections.sources.some(({ name }) => name === 'Several copies of a tool') ? [{ page: 'sources/copies', title: 'Several copies of a tool', description: 'Run a tool twice for high availability without closing its alerts too early.', order: 15, parts: [{ file: 'sources', name: 'Several copies of a tool' }] }] : []),
  source('jobs', 'Scheduled jobs', 'Get an alert when a backup or cron job fails or stops running.', 2),
  source('alertmanager', 'Alertmanager', 'Receive alerts from Prometheus and Loki through Alertmanager.', 3, 'https://prometheus.io/docs/alerting/latest/alertmanager/'),
  source('gatus', 'Gatus', 'Receive alerts from Gatus health checks.', 4, 'https://gatus.io'),
  source('uptimekuma', 'Uptime Kuma', 'Receive alerts from Uptime Kuma monitors.', 5, 'https://uptime.kuma.pet'),
  source('beszel', 'Beszel', 'Receive server and container alerts from Beszel.', 6, 'https://beszel.dev'),
  source('healthchecks', 'Healthchecks', 'Receive alerts when a check in Healthchecks goes down.', 7, 'https://healthchecks.io'),
  source('github', 'GitHub', 'Receive Dependabot, code scanning, secret scanning and workflow alerts from GitHub.', 8, 'https://github.com'),
  source('trivy', 'Trivy', 'Track the vulnerabilities that Trivy finds in your container images.', 9, 'https://trivy.dev'),
  source('diun', 'Diun', 'Get notified when Diun finds new versions of your container images.', 10, 'https://crazymax.dev/diun/'),
  source('watchtower', 'Watchtower', 'Get notified when Watchtower updates a container, or fails to.', 11, 'https://containrrr.dev/watchtower/'),
  source('crowdsec', 'CrowdSec', 'Receive CrowdSec decisions and monitor its health.', 12, 'https://www.crowdsec.net'),
  source('fail2ban', 'fail2ban', 'Receive a notice for every address that fail2ban bans.', 13, 'https://github.com/fail2ban/fail2ban'),
  // After 0.0.4: older versions do not have the section.
  ...(sections.sources.some(({ name }) => name === 'TLS certificates (`kind = "tls"`)') ? [source('tls', 'TLS certificates', 'Get an alert before TLS certificates expire, or when an unexpected one is issued.', 16)] : []),
  ...(sections.sources.some(({ name }) => name === 'Proxmox VE (`kind = "proxmox"`)') ? [
    source('proxmox', 'Proxmox VE', 'Get an alert when a backup, a replication or a disk fails in Proxmox VE.', 17, 'https://www.proxmox.com/en/products/proxmox-virtual-environment/overview'),
    source('pbs', 'Proxmox Backup Server', 'Get an alert when a verification, a sync or another job fails in Proxmox Backup Server.', 18, 'https://www.proxmox.com/en/products/proxmox-backup-server/overview'),
  ] : []),
  channel('telegram', 'Telegram', 'Send alerts to a private chat or a group in Telegram, sorted into topics.', 1, 'https://telegram.org'),
  channel('slack', 'Slack', 'Send alerts to Slack channels with a bot.', 2, 'https://slack.com'),
  channel('discord', 'Discord', 'Send alerts to a Discord channel or forum with a webhook.', 3, 'https://discord.com'),
  channel('ntfy', 'ntfy', 'Send push notifications with ntfy, from ntfy.sh or your own server.', 4, 'https://ntfy.sh'),
  channel('gotify', 'Gotify', 'Send push notifications with your own Gotify server.', 5, 'https://gotify.net'),
  channel('email', 'Email', 'Send alerts by email through SMTP or Resend.', 6),
  { page: 'channels/webhook', title: 'Webhook', description: 'Send alerts as signed JSON to your own programs.', order: 7, parts: [{ file: 'sources', name: 'Webhook destination', whole: true }] },
  file('grouping', 'grouping', 'Grouping alerts', 'Combine alerts that arrive close together into one message.', 5),
  file('messages', 'templates', 'Message templates', 'Customize the content of the messages.', 6),
  file('page', 'web-interface', 'Web interface', 'What each page shows, how to act on an alert, and how to preview message templates.', 7),
  { page: 'hardening', title: 'Security', description: 'Protect the web interface and the Telegram webhook.', order: 1, parts: ['Securing the web interface', 'Securing the Telegram webhook'].map((name) => ({ file: 'deployment', name, heading: name })) },
  { page: 'watching', title: 'Monitoring Alertfold', description: 'Use the health endpoints to monitor Alertfold from outside.', order: 2, parts: [{ file: 'deployment', name: 'Monitoring Alertfold' }] },
];
/** On no page: what the landing or the pages written here already say. Each section by its name, also
    those inside of another, so that a new one stops this until somebody looks at it. */
for (const [file, name] of [['destinations', 'Destinations'], ['destinations', 'Webhook'], ['destinations', 'Removing or renaming a destination'], ['deployment', 'Deployment'],
  // In backups.md. If they change, change that page too.
  ...['Upgrading', 'From 0.0.3 or earlier', 'From 0.0.2 or earlier', 'The copy of the database', 'Going back'].map((name) => ['deployment', name])]) {
  const section = sections[file].find((section) => section.name === name);
  if (section) section.used = true;
}

const repository = 'https://github.com/AlertFold/alertfold';
const links = {
  'sources.md': '/docs/sources',
  ...Object.fromEntries([['alertmanager'], ['beszel'], ['crowdsec'], ['fail2ban'], ['gatus'], ['uptimekuma', 'uptime-kuma']].map(([kind, name = kind]) => [`#${name}-kind--${kind}`, `/docs/sources/${kind}`])),
  '#several-copies-of-a-tool': '/docs/sources/copies',
  '#what-alerts-are-about': '/docs/sources/about', 'sources.md#what-alerts-are-about': '/docs/sources/about',
  '#names-of-servers': '/docs/sources/about#names-of-servers', 'sources.md#names-of-servers': '/docs/sources/about#names-of-servers',
  'sources.md#related-alerts': '/docs/sources/about#related-alerts',
  'grouping.md#grouping-by-what-alerts-are-about': '/docs/grouping#grouping-by-what-alerts-are-about',
  'sources.md#reading-its-checks': '/docs/sources/gatus#reading-its-checks', 'web-interface.md#websites': '/docs/page#websites',
  'grouping.md': '/docs/grouping', 'templates.md': '/docs/messages',
  'sources.md#several-copies-of-a-tool': '/docs/sources/copies',
  'sources.md#health-metrics': '/docs/sources/crowdsec#health-metrics', 'sources.md#server-locations': '/docs/sources/crowdsec#server-locations',
  'grouping.md#reminders': '/docs/grouping#reminders', 'destinations.md#telegram': '/docs/channels/telegram',
  'deployment.md#securing-the-web-interface': '/docs/hardening#securing-the-web-interface',
  'deployment.md#securing-the-telegram-webhook': '/docs/hardening#securing-the-telegram-webhook',
};
/** Where the headings of a page are, as GitHub and Starlight name them. */
const anchors = (text) => [...text.matchAll(/^##+ (.+)$/gm)].map(([, name]) => `#${name.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-')}`);
/** The notes of GitHub, as those of Starlight. */
const notes = (text) => text.replace(/^> \[!(\w+)\]\n((?:>.*\n?)+)/gm, (_, kind, lines) =>
  `:::${kind === 'NOTE' || kind === 'TIP' ? kind.toLowerCase() : 'caution'}\n${lines.replace(/^> ?/gm, '').trimEnd()}\n:::\n`);
// Not in every version, and the one of another would stay in the menu.
for (const page of ['copies', 'tls', 'proxmox', 'pbs']) rmSync(`src/content/docs/docs/sources/${page}.md`, { force: true });
/** The pictures that the pages have, from docs/images/. */
const pictures = new Set();
const picture = (path) => bytes('show', `${ref}:docs/${path}`);
/** GitHub chooses by the system, and here people choose the theme. Only the one that is seen is downloaded. */
const themed = (page, text) => {
  const found = text.replace(/^<picture>\n +<source media="\(prefers-color-scheme: dark\)" srcset="(images\/[\w-]+\.png)">\n +<img src="(images\/[\w-]+\.png)" alt="([^"]+)" width="100%">\n<\/picture>$/gm, (_, dark, light, alt) =>
    [[light, 'dark:sl-hidden'], [dark, 'light:sl-hidden']].map(([path, hidden]) => {
      pictures.add(path);
      const file = picture(path);
      // They are in the header of any PNG. With them the text does not move when it arrives.
      const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
      return `<img class="${hidden}" src="/docs/${path}" alt="${alt}" width="${width}" height="${height}" loading="lazy">`;
    }).join('\n'));
  if (found.includes('<picture')) throw new Error(`${page}: a picture is not written as the others`);
  return found;
};
for (const { page, title, description, order, website, parts } of pages) {
  // The first one gets the link, so it cannot be a part of something else, like ntfy.sh.
  const [before, after] = description.split(title);
  if (website && (after === undefined || /\w$/.test(before) || /^\.?\w/.test(after))) throw new Error(`${page}: the description has no "${title}" on its own to link to ${website}`);
  // Nothing may ever answer at this address: people copy it with their tokens.
  let text = themed(page, notes(parts.map(take).join('\n\n'))).replaceAll('alerts.example.com', 'alerts.alertfold.com');
  const here = anchors(text);
  text = text.replace(/\]\((?!https?:|\/)([^)]+)\)/g, (_, link) => {
    if (link.startsWith('../')) return `](${repository}/tree/main/${link.slice(3)})`;
    if (/^images\/[\w-]+\.svg$/.test(link)) {
      pictures.add(link);
      return `](/docs/${link})`;
    }
    // To another section of the same page.
    if (here.includes(link)) return `](${link})`;
    if (!links[link]) throw new Error(`${page}: there is no page for the link ${link}`);
    return `](${links[link]})`;
  }).replace(/\[(`[^`]+`)\](?!\()/g, '$1');
  const label = page === 'sources/index' ? '  label: Overview\n' : '';
  const top = `---\ntitle: ${JSON.stringify(title)}\ndescription: ${JSON.stringify(description)}\n${website ? `website: ${JSON.stringify(website)}\n` : ''}sidebar:\n${label}  order: ${order}\n---\n\n<!-- From Alertfold ${commit}, by scripts/docs.mjs. Change it there. -->\n\n`;
  writeFileSync(`src/content/docs/docs/${page}.md`, `${top}${text}\n`);
}
// Only those that a page has now.
rmSync('public/docs/images', { recursive: true, force: true });
if (pictures.size) mkdirSync('public/docs/images', { recursive: true });
for (const path of pictures) writeFileSync(`public/docs/${path}`, picture(path));
// The guide for AI agents, as it is there: they look for it at /llms.txt.
writeFileSync('public/llms.txt', git('show', `${ref}:llms.txt`));
const left = Object.entries(sections).flatMap(([file, all]) => all.filter(({ used }) => !used).map(({ name }) => `${file}: ${name}`));
if (left.length) {
  console.error(`On no page. Add them to scripts/docs.mjs:\n  ${left.join('\n  ')}`);
  process.exit(1);
}
console.log(`${pages.length} pages from ${commit}`);

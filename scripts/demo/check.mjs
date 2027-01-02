// Asks the shim what the web interface asks a server, and stops the build if an answer is not
// what it expects. A new release can change that without anybody touching the demo.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const ORIGIN = 'https://demo.alertfold.com';
const DAY = 24 * 60 * 60 * 1000;

function must(condition, what) {
  if (!condition) throw new Error(`The demo is wrong: ${what}`);
}

/** The shim as the browser runs it. It only needs these two. */
async function start(data) {
  globalThis.location = new URL(ORIGIN);
  globalThis.window = { fetch: async () => new Response(data) };
  await import('./demo-shim.js');
  const ask = (address, body) =>
    globalThis.window.fetch(address, body && { method: 'POST', body: JSON.stringify(body) });
  const read = async (address, body) => {
    const response = await ask(address, body);
    must(response.ok, `${address} answered ${response.status}: ${response.ok ? '' : await response.text()}`);
    return response.json();
  };
  return { ask, read };
}

export async function check({ data, webDir }) {
  const { ask, read } = await start(data);
  const api = (address, body) => read(`/api/v1/${address}`, body);
  /** The name of each type in the web interface, and answers that have to be of it. */
  const answers = [];
  const typed = (type, value) => {
    answers.push([type, value]);
    return value;
  };

  const overview = typed('Overview', await api('overview'));
  typed('AlertTally[]', await api('alert-tallies'));
  const open = typed('AlertRow[]', await api('incidents?open=true&rows=true&general=true'));
  must(open.length > 0 && open[0].severity === 'critical', 'the worst open alert is not the first one');
  typed('Incident[]', await api('incidents?open=false&limit=20'));
  typed('History', await api('history?days=1&general=true'));
  const software = typed('Software', await api('software'));
  must(software.things.some(({ updates }) => updates.length > 0), 'no new version waits');
  for (const days of [1, 7, 30, 90]) {
    const { parts } = typed('WebsitesPage', await api(`websites?days=${days}`));
    must(Date.parse(parts.at(-1)) - Date.parse(parts[0]) === days * DAY, `the websites do not have ${days} days`);
  }
  const { websites } = typed('WebsitesPage', await api('websites?days=1'));
  for (const { id } of websites) typed('WebsitePage', await api(`websites/${id}?days=7`));
  typed('EngineHealth[]', await api('crowdsec/health'));

  for (const days of [1, 7, 30]) {
    const page = typed('AttacksPage', await api(`attacks?days=${days}&limit=10`));
    must(page.attacks.length > 0 && page.findings.length > 0, `there are no attacks in ${days} days`);
    for (const { id, address } of page.attacks) {
      const { incident } = typed('IncidentPage', await api(`incidents/${id}`));
      must(incident.labels.ip === address, `the attack ${id} opens another alert`);
    }
  }
  typed('AttackHours', await api('attacks/hours?days=1'));
  typed('AttackerList', await api('attacks/addresses?days=1&blocked=true&limit=50'));
  typed('AttackList', await api('attacks/list?days=30&limit=50&address=198.51.100.0/24'));

  const tallies = await api('alert-tallies');
  for (const app of ['shop', 'shop.example.com', 'postgres', 'acme/shop']) {
    const found = await Promise.all([true, false].map((isOpen) => api(`incidents?open=${isOpen}&selection=true&app=${app}`)));
    const counted = tallies.filter((tally) => tally.app.includes(app)).reduce((sum, { count }) => sum + count, 0);
    must(counted > 0 && found.flat().length === counted, `the filter does not find ${app}`);
  }
  for (const [first, second] of [[false, true], [true, false]]) {
    const handled = (await api(`incidents?open=true&sort=handled&descending=${first}`)).map((one) => Boolean(one.acknowledged_by ?? one.silenced));
    must(handled[0] === first && handled.at(-1) === second, 'the alerts are not in the order of who handles them');
  }

  // What visitors do.
  const [asleep] = await api('incidents?open=true&silenced=true');
  const silence = { action: 'silence', seconds: 60 };
  must((await api('incidents', { ids: [asleep.id, open[0].id], act: silence })) === 1, 'a silence is replaced by another');
  must((await api(`incidents/${asleep.id}`)).incident.silenced.until === asleep.silenced.until, 'a silence changed');
  const now = Date.now;
  Date.now = () => now() + 61_000;
  must((await api(`incidents/${open[0].id}`)).incident.silenced === null, 'a silence does not end');
  Date.now = now;
  const [{ id }] = open;
  const act = (body) => api(`incidents/${id}/actions`, body);
  must(typed('IncidentPage', await act({ action: 'acknowledge' })).incident.acknowledged_by, 'an alert is not acknowledged');
  must((await act({ action: 'silence', seconds: 3600 })).incident.silenced?.until, 'an alert is not silenced');
  must((await act({ action: 'unsilence' })).incident.silenced === null, 'an alert is still silenced');
  await act({ action: 'acknowledge' });
  const selected = await api('incidents?open=true&status=open&general=true&selection=true');
  const taken = (await api('incidents?open=true&acknowledged=true&general=true')).length;
  must((await api('incidents', { ids: selected, act: { action: 'release' } })) === taken, 'not all are released');
  const [ended] = await api('incidents?open=false&status=resolved&limit=1');
  const late = await ask(`/api/v1/incidents/${ended.id}/actions`, { action: 'acknowledge' });
  must(late.status === 409, 'an alert that ended can be acknowledged');

  // Messages.
  const attempt = { incident: null, nature: 'outage', severity: 'critical', template: null, subject: null, values: {} };
  const preview = (more) => read('/playground/preview', { ...attempt, destination: 'ops', status: 'open', ...more });
  for (const { name } of overview.destinations) {
    for (const [incident, status] of [[null, 'open'], [id, 'open'], [ended.id, 'resolved']]) {
      const { message, subject } = typed('Preview', await preview({ destination: name, incident, status }));
      must(!message.error && !subject?.error, `the template of ${name}: ${message.error ?? subject?.error}`);
      must(message.text && !/\{[{%]/.test(message.text), `the template of ${name} is not written whole`);
    }
  }
  const some = { template: "{% if count > 1 and severity == 'critical' %}{{ title|upper }}{% else %}no{% endif %}" };
  must((await preview(some)).message.text === 'SHOP IS FAILING', 'a condition of a template does not work');
  for (const template of ['{{ nothing }}', '{% if title %}', '<b>{{ title }}', '<img src="x">', '<a href="javascript:x">x</a>']) {
    must((await preview({ template })).message.error, `nothing is wrong with ${template}`);
  }
  const link = '<a href="https://example.com/?q={{ title|urlencode }}">search</a>';
  must((await preview({ template: link })).message.text?.includes('?q=Shop%20is%20failing"'), 'urlencode does not work');
  for (const template of ['<p style="a:url(x)" style="color:red">x</p>', '<a href="javascript:x" href="https://example.com">x</a>']) {
    must((await preview({ destination: 'mail', template })).message.error, `nothing is wrong with ${template}`);
  }
  // It takes no time, unless each part is worked out twice.
  const long = `{{ title${' or title'.repeat(40)} }}{{ service${' and service'.repeat(40)} }}`;
  must((await preview({ template: long })).message.text === 'Shop is failingshop', 'a long condition does not work');
  must(!(await ask('/playground/send', attempt)).ok, 'the demo says that it sends');

  // It is built once a day, and has to look as if it were now.
  const old = Date.now() - Date.parse(open.map((row) => row.last_seen).toSorted().at(-1));
  must(old >= 0 && old < DAY / 24, 'the alerts are old');
  checkTypes(answers, webDir);
}

/** With the types and the compiler of the web interface itself. */
function checkTypes(answers, webDir) {
  const compiler = path.join(webDir, 'node_modules', 'typescript', 'bin', 'tsc');
  if (!existsSync(compiler)) {
    console.warn('The answers are not checked with the types of the web interface: pass --rebuild to install what it needs');
    return;
  }
  const folder = mkdtempSync(path.join(tmpdir(), 'alertfold-demo-'));
  try {
    const types = JSON.stringify(path.join(webDir, 'src', 'lib', 'types.ts'));
    const lines = answers.map(([type, value], index) => `export const a${index}: T.${type} = ${JSON.stringify(value)}`);
    writeFileSync(path.join(folder, 'answers.ts'), [`import type * as T from ${types}`, ...lines].join('\n'));
    const options = ['--ignoreConfig', '--noEmit', '--strict', '--allowImportingTsExtensions', '--target', 'esnext', '--module', 'esnext', '--moduleResolution', 'bundler', '--types', ''];
    execFileSync(process.execPath, [compiler, ...options, path.join(folder, 'answers.ts')], { encoding: 'utf8', stdio: 'pipe' });
  } catch (error) {
    throw new Error(`The demo does not answer as the web interface expects:\n${String(error.stdout || error.message).slice(0, 4000)}`, { cause: error });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
  console.log(`Checked ${answers.length} answers with the types of the web interface`);
}

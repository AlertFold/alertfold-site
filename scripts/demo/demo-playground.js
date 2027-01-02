// What the page to try messages gets in the demo, without a server. It writes the templates as
// Alertfold does: the part of Jinja that messages use, the tags that each channel takes, and
// the same words for what is wrong.

const VARIABLES = [
  'about', 'acknowledged_by', 'color', 'continuation', 'count', 'duration', 'episode', 'first_seen', 'icon', 'id',
  'labels', 'last_seen', 'links', 'nature', 'quiet', 'recurrence', 'recurring_since', 'resolved_at', 'returned_as',
  'service', 'severity', 'silenced', 'source', 'state', 'status', 'still_open', 'summary', 'title',
];
const RANK = { info: 1, warning: 2, critical: 3 };
const ICONS = { critical: '🔴', warning: '🟠', info: '🔵' };
const COLORS = { critical: '#cf222e', warning: '#bc4c00', info: '#0969da' };
const MINUTE = 60_000;

const EXAMPLES = {
  outage: ['shop', 'Shop is failing', 'The page answered 502 three times'],
  degradation: ['api', 'API is slow', 'Half of the requests take over 2 s'],
  security: ['edge-1', 'Many failed sign-ins', '120 in 5 minutes from 198.51.100.23'],
  vulnerability: ['shop', 'CVE-2099-0001 in openssl', 'Fixed in 3.0.99'],
  update: ['postgres', 'postgres 99.1 is out', 'You have 99.0'],
  task: ['backup-1', 'Backup failed', 'The disk is full & nothing was <kept>'],
};

const escapeHtml = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const isMissing = (value) => value === null || value === undefined;
/** Only what the alert has: never what every object of JavaScript has. */
const member = (value, name) => (!isMissing(value) && Object.hasOwn(Object(value), name) ? value[name] : undefined);

function isTrue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (value && typeof value === 'object') return Object.keys(value).length > 0;
  return Boolean(value);
}

/** Lists and objects are written as Jinja does, with the quotes of Python. */
function inside(value) {
  if (isMissing(value)) return 'None';
  if (typeof value === 'string') return value.includes("'") ? JSON.stringify(value) : `'${value}'`;
  return asText(value);
}

function asText(value) {
  if (isMissing(value)) return '';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  if (Array.isArray(value)) return `[${value.map(inside).join(', ')}]`;
  if (typeof value === 'object') return `{${Object.entries(value).map(([key, one]) => `${inside(key)}: ${inside(one)}`).join(', ')}}`;
  return String(value);
}

/** What goes in an address. A slash stays, and an object is its keys and values. */
function urlencode(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).filter(([, one]) => !isMissing(one)).map((pair) => pair.map(urlencode).join('=')).join('&');
  }
  return encodeURIComponent(asText(value))
    .replace(/[!'()*~]/g, (one) => `%${one.codePointAt(0).toString(16).toUpperCase()}`)
    .replaceAll('%2F', '/');
}

/** "3d 4h", "2h 5m", "12m", "40s". */
function lasted(ms) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const [minutes, hours, days] = [60, 3600, 86_400].map((one) => Math.floor(seconds / one));
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${minutes}m`;
  if (seconds < 86_400) return `${hours}h ${minutes % 60}m`;
  return `${days}d ${hours % 24}h`;
}

function ordinal(number) {
  const teen = number % 100 >= 11 && number % 100 <= 13;
  return number + ((!teen && { 1: 'st', 2: 'nd', 3: 'rd' }[number % 10]) || 'th');
}

/** As `strftime`, in UTC. */
function time(value, format = '%b %-d, %H:%M UTC') {
  if (isMissing(value)) return '';
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) throw new Error(`${JSON.stringify(asText(value))} is not a time`);
  const two = (number) => String(number).padStart(2, '0');
  const named = (options) => at.toLocaleString('en-US', { ...options, timeZone: 'UTC' });
  const parts = {
    Y: at.getUTCFullYear(), m: two(at.getUTCMonth() + 1), d: two(at.getUTCDate()), '-d': at.getUTCDate(),
    H: two(at.getUTCHours()), M: two(at.getUTCMinutes()), S: two(at.getUTCSeconds()),
    b: named({ month: 'short' }), B: named({ month: 'long' }), a: named({ weekday: 'short' }), A: named({ weekday: 'long' }),
    '%': '%',
  };
  return format.replace(/%(-?.)/g, (whole, part) => {
    if (!Object.hasOwn(parts, part)) throw new Error(`the demo does not know ${whole} in a time`);
    return parts[part];
  });
}

const FILTERS = {
  time,
  default: (value, other = '') => (value === undefined ? other : value),
  upper: (value) => asText(value).toUpperCase(),
  lower: (value) => asText(value).toLowerCase(),
  urlencode,
  trim: (value) => asText(value).trim(),
  length: (value) => (value && typeof value === 'object' ? Object.keys(value).length : Array.from(asText(value)).length),
  first: (value) => value?.[0],
  last: (value) => value?.at?.(-1),
  join: (value, between = '') => (Array.isArray(value) ? value : []).map(asText).join(between),
  replace: (value, from, to) => asText(value).replaceAll(asText(from), asText(to)),
};
FILTERS.d = FILTERS.default;

/** Reads an expression and gives a function that says what it is worth. */
function expression(source) {
  const tokens = source.match(/"[^"]*"|'[^']*'|\d+(?:\.\d+)?|[A-Za-z_]\w*|==|!=|<=|>=|\S/g) ?? [];
  let at = 0;
  const wrong = () => new Error(`syntax error: unexpected ${tokens[at] ? `"${tokens[at]}"` : 'end of block'}`);
  const take = (...some) => (some.includes(tokens[at]) ? tokens[at++] : undefined);
  const need = (one) => {
    if (!take(one)) throw wrong();
  };
  const name = () => {
    if (!/^[A-Za-z_]/.test(tokens[at] ?? '')) throw wrong();
    return tokens[at++];
  };
  const list = (end) => {
    const all = [];
    while (!take(end)) {
      if (all.length) need(',');
      all.push(either());
    }
    return all;
  };

  function simple() {
    const token = tokens[at];
    if (take('(')) {
      const inside = either();
      need(')');
      return inside;
    }
    if (/^["']/.test(token ?? '') && token.length > 1) {
      at += 1;
      return () => token.slice(1, -1);
    }
    if (/^\d/.test(token ?? '')) {
      at += 1;
      return () => Number(token);
    }
    const called = name();
    const fixed = { true: true, True: true, false: false, False: false, none: null, None: null };
    if (Object.hasOwn(fixed, called)) return () => fixed[called];
    return (scope) => {
      if (Object.hasOwn(scope, called)) return scope[called];
      if (VARIABLES.includes(called)) return undefined;
      throw new Error(`there is no variable called ${JSON.stringify(called)}: there are ${VARIABLES.join(', ')}`);
    };
  }
  function whole() {
    let value = simple();
    for (;;) {
      const inside = value;
      if (take('.')) {
        const key = name();
        value = (scope) => member(inside(scope), key);
      } else if (take('[')) {
        const key = either();
        need(']');
        value = (scope) => member(inside(scope), key(scope));
      } else if (take('|')) {
        const called = name();
        if (!Object.hasOwn(FILTERS, called)) throw new Error(`the demo does not know the filter ${called}`);
        const given = take('(') ? list(')') : [];
        value = (scope) => FILTERS[called](inside(scope), ...given.map((one) => one(scope)));
      } else return value;
    }
  }
  function joined() {
    let value = whole();
    while (take('~')) {
      const [left, right] = [value, whole()];
      value = (scope) => asText(left(scope)) + asText(right(scope));
    }
    return value;
  }
  function compared() {
    const left = joined();
    const how = take('==', '!=', '<=', '>=', '<', '>', 'in');
    if (!how) return left;
    const right = joined();
    return (scope) => {
      const [a, b] = [left(scope) ?? null, right(scope) ?? null];
      switch (how) {
        case '==': return a === b;
        case '!=': return a !== b;
        case '<': return a < b;
        case '>': return a > b;
        case '<=': return a <= b;
        case '>=': return a >= b;
        default:
          if (typeof b === 'string') return b.includes(asText(a));
          return Array.isArray(b) ? b.includes(a) : Object.hasOwn(b ?? {}, a);
      }
    };
  }
  function opposite() {
    if (!take('not')) return compared();
    const inside = opposite();
    return (scope) => !isTrue(inside(scope));
  }
  function both() {
    let value = opposite();
    while (take('and')) {
      const [left, right] = [value, opposite()];
      value = (scope) => {
        const first = left(scope);
        return isTrue(first) ? right(scope) : first;
      };
    }
    return value;
  }
  function either() {
    let value = both();
    while (take('or')) {
      const [left, right] = [value, both()];
      value = (scope) => {
        const first = left(scope);
        return isTrue(first) ? first : right(scope);
      };
    }
    return value;
  }

  const value = either();
  if (at < tokens.length) throw wrong();
  return value;
}

const OPENS = /\{[{%#]/;
const BLOCK_NAMES = { '{': 'input, expected end of variable block', '%': 'input, expected end of block', '#': 'comment' };

/** Writes a template. `print` says how each value is written. */
export function render(source, values, print) {
  // What is between the blocks, and the blocks.
  const parts = [];
  let end = 0;
  let trims = false;
  const text = (written, before) => {
    let own = trims ? written.trimStart() : written;
    if (before) own = own.trimEnd();
    if (own) parts.push({ text: own });
  };
  for (let start = source.search(OPENS); start >= 0; start = source.slice(end).search(OPENS)) {
    start += end;
    const open = source[start + 1];
    const close = source.indexOf(`${open === '{' ? '}' : open}}`, start + 2);
    if (close < 0) throw new Error(`syntax error: unexpected end of ${BLOCK_NAMES[open]}`);
    const whole = source.slice(start + 2, close);
    const before = whole.startsWith('-');
    const after = whole.length > 1 && whole.endsWith('-');
    const written = whole.slice(before ? 1 : 0, after ? -1 : undefined);
    text(source.slice(end, start), before);
    if (open === '{') parts.push({ value: expression(written) });
    if (open === '%') parts.push({ tag: written.trim() });
    end = close + 2;
    trims = after;
  }
  const rest = source.slice(end);
  text(rest, false);

  let at = 0;
  /** Until one of these tags, which it leaves there. */
  function block(until) {
    const steps = [];
    while (at < parts.length) {
      const part = parts[at];
      const word = part.tag?.split(/\s/)[0];
      if (word && until.includes(word)) return steps;
      at += 1;
      if (part.text) steps.push(() => part.text);
      else if (part.value) steps.push((scope) => print(part.value(scope)));
      else if (word === 'if') steps.push(choice(part.tag.slice(2)));
      else if (word === 'for') steps.push(loop(part.tag.slice(3)));
      else throw new Error(`syntax error: the demo does not know {% ${part.tag} %} there`);
    }
    if (until.length) throw new Error(`syntax error: unexpected end of input, expected ${until.at(-1)}`);
    return steps;
  }
  const write = (steps, scope) => steps.map((step) => step(scope)).join('');
  function choice(first) {
    const options = [[expression(first), block(['elif', 'else', 'endif'])]];
    for (;;) {
      const { tag } = parts[at++];
      if (tag === 'endif') break;
      if (tag === 'else') options.push([() => true, block(['endif'])]);
      else options.push([expression(tag.slice(4)), block(['elif', 'else', 'endif'])]);
    }
    return (scope) => {
      const chosen = options.find(([condition]) => isTrue(condition(scope)));
      return chosen ? write(chosen[1], scope) : '';
    };
  }
  function loop(written) {
    const [name, word, ...others] = written.trim().split(/\s+/);
    const from = others.join(' ');
    if (!/^[A-Za-z_]\w*$/.test(name) || word !== 'in' || !from) throw new Error('syntax error: the demo only knows {% for name in list %}');
    const list = expression(from);
    const inside = block(['else', 'endfor']);
    const otherwise = parts[at++].tag === 'else' ? block(['endfor']) : undefined;
    if (otherwise) at += 1;
    return (scope) => {
      const found = list(scope);
      const all = Array.isArray(found) ? found : Object.keys(found ?? {});
      if (!all.length) return otherwise ? write(otherwise, scope) : '';
      return all.map((one, index) => {
        const where = { index: index + 1, index0: index, first: index === 0, last: index === all.length - 1, length: all.length };
        return write(inside, { ...scope, [name]: one, loop: where });
      }).join('');
    };
  }
  return write(block([]), values);
}

const SAME = { strong: 'b', em: 'i', ins: 'u', strike: 's', del: 's' };
const EMPTY = ['br', 'hr'];
const BLOCKS = ['blockquote', 'br', 'div', 'h1', 'h2', 'h3', 'hr', 'li', 'ol', 'p', 'pre', 'table', 'tr', 'ul'];
const OF_EMAIL = [...BLOCKS, 'a', 'b', 'code', 'del', 'em', 'i', 's', 'small', 'span', 'strong', 'tbody', 'td', 'th', 'thead', 'u'];
const CELLS = ['table', 'td', 'th', 'tr'];
const OF_CELLS = ['align', 'valign', 'width', 'colspan'];

const STYLES = ['rgb', 'rgba', 'hsl', 'hsla', 'calc'];
const ANY_ADDRESS = ['telegram'];
const SCRIPTS = /^(javascript|vbscript|data|file):/i;

/** The text of some HTML, as a browser reads what is written in an attribute. */
function decode(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, number, name) => {
    if (name) return named[name.toLowerCase()] ?? all;
    const code = hex ? Number.parseInt(hex, 16) : Number(number);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });
}

/** Only colors, sizes and the like: nothing that loads something. */
function isPlainStyle(given) {
  const style = decode(given).toLowerCase();
  const control = Array.from(style).some((one) => one < ' ' && one !== '\n');
  return !control && !/[\\@{}<>]|\/\*/.test(style)
    && style.split('(').slice(0, -1).every((before) => STYLES.includes(before.split(/[^\p{L}\p{N}-]/u).at(-1)));
}

/** The name of a tag and all its attributes, also those that are twice. */
function readTag(written) {
  const own = (written.endsWith('/') ? written.slice(0, -1) : written).trimEnd();
  const [tag] = own.split(/\s/, 1);
  const attributes = [];
  let rest = own.slice(tag.length).trimStart();
  while (rest) {
    const [name] = rest.split(/[="\s]/, 1);
    const after = rest.slice(name.length);
    if (!name) return null;
    if (after.startsWith('="')) {
      const end = after.indexOf('"', 2);
      if (end < 0 || /^\S/.test(after.slice(end + 1))) return null;
      attributes.push([name, after.slice(2, end)]);
      rest = after.slice(end + 1).trimStart();
    } else {
      if (after && !/^\s/.test(after)) return null;
      attributes.push([name, null]);
      rest = after.trimStart();
    }
  }
  return { tag, attributes };
}

function isTaken({ tag, attributes }, { tags, format }) {
  const isLink = attributes.length === 1 && attributes[0][0] === 'href' && attributes[0][1] !== null;
  if (tags.includes(SAME[tag] ?? tag) && (tag === 'a' ? isLink : !attributes.length)) return true;
  const fits = ([name, value]) => value !== null
    && ((name === 'style' && isPlainStyle(value))
      || (name === 'href' && tag === 'a')
      || (OF_CELLS.includes(name) && CELLS.includes(tag)));
  return format === 'email' && OF_EMAIL.includes(tag) && attributes.every(fits)
    && (tag !== 'a' || attributes.some(([name]) => name === 'href'));
}

function checkAddress(given, table) {
  const url = decode(given).trim();
  // Telegram only refuses those that run something.
  if (ANY_ADDRESS.includes(table)) {
    if (SCRIPTS.test(url.replace(/\s/g, ''))) throw new Error(`the address of a link cannot be ${JSON.stringify(url)}`);
    return;
  }
  const starts = ['https://', 'http://', ...(table === 'email' ? ['mailto:'] : [])];
  if (url && !starts.some((start) => url.toLowerCase().startsWith(start))) {
    throw new Error(`the address of a link has to start with ${starts.join(' or ')}, and there is ${JSON.stringify(url)}`);
  }
}

/** Refuses what the channel does not take, as the page shows the rest as HTML. */
export function check(html, channel) {
  const open = [];
  let rest = html;
  for (let start = rest.indexOf('<'); start >= 0; start = rest.indexOf('<')) {
    const end = rest.indexOf('>', start);
    if (end < 0) throw new Error('a < has no >: write it as &lt; if it is not a tag');
    const written = rest.slice(start + 1, end);
    rest = rest.slice(end + 1);
    if (written.startsWith('/')) {
      const last = open.pop();
      if (!last) throw new Error(`<${written}> closes nothing`);
      if (last !== written.slice(1)) throw new Error(`<${written}> comes before </${last}>`);
      continue;
    }
    const read = readTag(written);
    if (!read || !isTaken(read, channel)) throw new Error(`${channel.label} does not take <${written}>`);
    const { tag, attributes } = read;
    const address = attributes.find(([name]) => name === 'href');
    if (address) checkAddress(address[1], channel.table);
    if (tag === 'a' && open.includes('a')) throw new Error('a link cannot be inside another');
    if (!EMPTY.includes(tag)) open.push(tag);
  }
  if (open.length) throw new Error(`<${open.pop()}> is not closed`);
  return html;
}

/** As a string of TOML, in several lines if it can be. */
function quote(template) {
  const odd = [...template].some((one) => one < ' ' && one !== '\n' && one !== '\t');
  if (template.includes("'''") || template.endsWith("'") || odd) return JSON.stringify(template);
  return `'''\n${template}'''`;
}

function written(template, values, channel) {
  const answer = { template, config: quote(template), title: null, text: null, error: null };
  const isJson = channel.format === 'json';
  const print = isJson
    ? (value) => JSON.stringify(value ?? null)
    : (value) => escapeHtml(asText(value));
  try {
    let text = render(template, values, print).trim();
    if (isJson) {
      try {
        JSON.parse(text);
      } catch (error) {
        throw new Error(`it does not make valid JSON: ${error.message}`, { cause: error });
      }
      return { ...answer, text };
    }
    let title = null;
    if (channel.titled) {
      const [first, ...others] = text.split('\n');
      try {
        title = check(first.trim(), channel);
      } catch (error) {
        throw new Error(`in the first line, which is the title: ${error.message}`, { cause: error });
      }
      text = others.join('\n').trim();
    }
    check(text, channel);
    if (channel.format === 'email' && !BLOCKS.some((tag) => new RegExp(`<${tag}[\\s/>]`).test(text))) {
      text = text.replaceAll('\n', '<br>\n');
    }
    if (!text && !title) throw new Error('the message is empty');
    return { ...answer, title, text };
  } catch (error) {
    return { ...answer, error: error.message };
  }
}

/** What an alert is worth in a template, with what is worked out. */
function variables(incident) {
  const ms = (name) => Date.parse(incident[name]);
  const ended = incident.status === 'resolved';
  const back = ended ? incident.returned_as : null;
  const escalated = back && RANK[back] > RANK[incident.severity];
  const quiet = ended && !back && ms('resolved_at') > ms('last_seen') ? lasted(ms('resolved_at') - ms('last_seen')) : null;
  const duration = ended && !back && !quiet ? lasted(ms('resolved_at') - ms('first_seen')) : null;
  const continuation = back ? `${escalated ? 'Escalated' : 'Continued'}: it came back as ${back}` : null;
  const recurrence = incident.episode > 1
    ? `${ordinal(incident.episode)} time in ${lasted(ms('first_seen') - ms('recurring_since'))}`
    : null;

  let icon = ICONS[incident.severity];
  let state = `${icon} ${incident.severity[0].toUpperCase()}${incident.severity.slice(1)}`;
  let color = COLORS[incident.severity];
  if (ended) {
    [icon, state] = ['✅', `✅ Resolved after ${duration}`];
    if (quiet) [icon, state] = ['⚪', `⚪ Closed: no news of it for ${quiet}`];
    if (back) {
      icon = escalated ? '⏫' : '🔁';
      state = `${icon} ${continuation}`;
    }
    color = quiet || back ? '#57606a' : '#1a7f37';
  }
  if (recurrence) state += ` · 🔁 ${recurrence}`;
  return { ...incident, icon, state, color, duration, quiet, recurrence, still_open: null, continuation };
}

/** An alert with what somebody wrote over it. Empty is as if it did not have it. */
function overwritten(incident, given) {
  const { silenced_by: by, silenced_until: until, ...rest } = given;
  const made = { ...incident };
  for (const [key, value] of Object.entries(rest)) {
    made[key] = ['service', 'acknowledged_by'].includes(key) && !value.trim() ? null : value;
  }
  if (incident.status !== 'resolved') made.resolved_at = null;
  else made.resolved_at ??= made.last_seen;
  if (by !== undefined) made.silenced = by.trim() ? { by, until: made.silenced?.until ?? null } : null;
  if (until !== undefined && made.silenced) made.silenced = { ...made.silenced, until: until.trim() || null };
  for (const [name, value] of [
    ...['recurring_since', 'first_seen', 'last_seen', 'resolved_at'].map((key) => [key, made[key]]),
    ['silenced.until', made.silenced?.until],
  ]) {
    if (!isMissing(value) && Number.isNaN(Date.parse(value))) throw new Error(`${name} is not a time such as 2030-01-31T08:30:00Z`);
  }
  return made;
}

function example(nature, severity, now) {
  const [service, title, summary] = EXAMPLES[nature];
  const first = new Date(now - 12 * MINUTE).toISOString();
  return {
    id: 0, source: 'example', status: 'open', nature, severity, title, summary, service,
    labels: { team: 'platform' }, links: [], about: [{ kind: 'server', value: 'app-1' }],
    count: 3, episode: 1, recurring_since: first, first_seen: first, last_seen: new Date(now).toISOString(),
    resolved_at: null, returned_as: null, acknowledged_by: null, silenced: null,
  };
}

/** Throws what has to be said if nothing can be made. `real` is the alert, if one is chosen. */
export function preview(channel, real, asked, { page, now }) {
  const before = real ?? example(asked.nature, asked.severity, now);
  const incident = overwritten(
    {
      ...before,
      status: asked.status,
      returned_as: asked.status === 'resolved' ? before.returned_as : null,
      links: [...before.links, { title: 'Alertfold', url: `${page}/alerts/${before.id}` }],
    },
    asked.values ?? {},
  );
  const values = variables(incident);
  const { table, format, titled, tags, subject } = channel;
  const ofSubject = { label: 'a subject', tags: [], format: 'message', titled: false };
  return {
    message: written(asked.template ?? channel.template, values, channel),
    subject: subject === null ? null : written(asked.subject ?? subject, values, ofSubject),
    table,
    format,
    titled,
    tags,
    nature: incident.nature,
    values,
  };
}

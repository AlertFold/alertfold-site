// Generates static demo data matching Alertfold's web API types (web/src/lib/types.ts).
// Uses an invented "Acme" topology showcasing all 16 source kinds, shifted relative to
// the current time with seeded variation so deploys and scheduled refreshes stay fresh.
//
// Usage:
//   node scripts/demo/generate.mjs [--out dist-demo/demo-data.json] [--now ISO] [--seed VALUE]
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const RETENTION_DAYS = 90;
const HISTORY_DAYS = 88;
const ATTACK_DAYS = 30;

/** Hash a string to a 32-bit unsigned seed. */
function hashSeed(input) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Small fast deterministic PRNG (Mulberry32). */
function makeRng(seedText) {
  let state = hashSeed(String(seedText)) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
    jitter: (base, ratio) => Math.round(base * (1 + (next() * 2 - 1) * ratio)),
  };
}

const PEOPLE = ['Mira', 'Teo', 'Clara', 'Jonas'];

/** All 16 Alertfold source kinds (17 configured sources: two Gatus regions). */
const SOURCES = [
  { name: 'prometheus', kind: 'alertmanager' },
  { name: 'gatus', kind: 'gatus' },
  { name: 'gatus-singapore', kind: 'gatus' },
  { name: 'uptimekuma', kind: 'uptimekuma' },
  { name: 'beszel', kind: 'beszel' },
  { name: 'healthchecks', kind: 'healthchecks' },
  { name: 'cron', kind: 'jobs' },
  { name: 'github', kind: 'github' },
  { name: 'trivy', kind: 'trivy' },
  { name: 'diun', kind: 'diun' },
  { name: 'watchtower', kind: 'watchtower' },
  { name: 'crowdsec', kind: 'crowdsec' },
  { name: 'fail2ban', kind: 'fail2ban' },
  { name: 'logins', kind: 'events' },
  { name: 'tls', kind: 'tls' },
  { name: 'proxmox', kind: 'proxmox' },
  { name: 'pbs', kind: 'pbs' },
];

const DESTINATIONS = [
  {
    name: 'ops',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.telegram',
    format: 'message',
    titled: true,
    tags: ['b', 'i', 'code', 'pre', 'a'],
    template:
      '{{ icon }} <b>{{ title }}</b>\n{{ state }}{% if service %} · {{ service }}{% endif %}\n{% if summary %}{{ summary }}\n{% endif %}{% if links %}{% for link in links %}{% if not loop.first %} · {% endif %}<a href="{{ link.url }}">{{ link.title }}</a>{% endfor %}{% endif %}',
    subject: null,
  },
  {
    name: 'team',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.slack',
    format: 'message',
    titled: true,
    tags: ['b', 'i', 'code', 'pre', 'a'],
    template:
      '{{ icon }} <b>{{ title }}</b>\n{{ state }}{% if service %} · {{ service }}{% endif %}\n{{ summary }}',
    subject: null,
  },
  {
    name: 'community',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.discord',
    format: 'message',
    titled: true,
    tags: ['b', 'i', 'code', 'pre', 'a'],
    template: '{{ icon }} <b>{{ title }}</b>\n{{ state }}\n{{ summary }}',
    subject: null,
  },
  {
    name: 'phone',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.ntfy',
    format: 'message',
    titled: true,
    tags: [],
    template: '{{ state }}{% if service %} ({{ service }}){% endif %}\n{{ summary }}',
    subject: '{{ icon }} {{ title }}',
  },
  {
    name: 'mail',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.email',
    format: 'email',
    titled: true,
    tags: ['b', 'i', 'code', 'pre', 'a'],
    template:
      '<b>{{ title }}</b>\n{{ state }}\n\n{{ summary }}\n\nSource: {{ source }}\nOccurrences: {{ count }}',
    subject: '[{{ severity }}] {{ title }}',
  },
  {
    name: 'archive',
    waiting: 0,
    error: null,
    links: null,
    table: 'destinations.webhook',
    format: 'json',
    titled: false,
    tags: [],
    template:
      '{\n  "id": {{ id }},\n  "source": "{{ source }}",\n  "status": "{{ status }}",\n  "nature": "{{ nature }}",\n  "severity": "{{ severity }}",\n  "title": "{{ title }}"\n}',
    subject: null,
  },
];

const PLACES = [
  { name: 'Lisbon', latitude: 38.72, longitude: -9.14, servers: ['edge-1', 'app-1', 'app-2'] },
  { name: 'Frankfurt', latitude: 50.11, longitude: 8.68, servers: ['db-1', 'backup-1', 'pve-1', 'pbs-1'] },
  { name: 'Singapore', latitude: 1.35, longitude: 103.82, servers: ['edge-2', 'app-3', 'pve-2'] },
];

const WATCHERS = [
  { source: 'gatus', place: 'Lisbon', open: 'https://status.example.com', copies: 2 },
  { source: 'gatus-singapore', place: 'Singapore', open: 'https://status.example.com', copies: 1 },
];

const WEBSITES = [
  { id: 'shop', name: 'shop', group: 'shop', takes: [142, 388], certDays: 71 },
  { id: 'api', name: 'api', group: 'shop', takes: [61, 294], certDays: 71 },
  { id: 'media', name: 'media', group: 'shop', takes: [38, 47], certDays: 64 },
  { id: 'wiki', name: 'wiki', group: 'internal', takes: [210, 455], certDays: 9 },
  { id: 'status', name: 'status', group: 'internal', takes: [55, 241], certDays: 58 },
  { id: 'mail', name: 'mail', group: 'internal', takes: [18, 199], certDays: 83 },
];

const RULES = [
  'crowdsecurity/ssh-bf',
  'crowdsecurity/http-probing',
  'crowdsecurity/http-cve',
  'crowdsecurity/http-crawl-non_statics',
  'crowdsecurity/http-bad-user-agent',
  'crowdsecurity/http-admin-interface-probing',
  'crowdsecurity/nginx-req-limit-exceeded',
];
const SIMULATED_RULE = 'crowdsecurity/http-crawl-non_statics';
const TARGETS = ['shop.example.com', 'api.example.com', 'alerts.example.com', 'wiki.example.com'];

const NETWORKS = [
  { code: 'NL', name: 'Example Hosting B.V.', cities: [[52.4, 4.9], [51.9, 4.5], [52.1, 5.1]] },
  { code: 'US', name: 'Example Servers Inc.', cities: [[39.0, -77.5], [37.4, -122.1], [41.9, -87.6]] },
  { code: 'CN', name: 'Example Networks', cities: [[39.9, 116.4], [31.2, 121.5], [23.1, 113.3]] },
  { code: 'DE', name: 'Example VPS GmbH', cities: [[50.1, 8.7], [52.5, 13.4], [49.5, 11.1]] },
  { code: 'BR', name: 'Example Telecom', cities: [[-23.5, -46.6], [-22.9, -43.2], [-3.7, -38.5]] },
  { code: 'SG', name: 'Example Servers Inc.', cities: [[1.4, 103.8], [1.4, 103.8], [1.4, 103.8]] },
  { code: 'VN', name: 'Example Broadband', cities: [[21.0, 105.8], [10.8, 106.6], [16.1, 108.2]] },
  { code: 'IN', name: 'Example Broadband', cities: [[19.1, 72.9], [28.6, 77.2], [13.0, 77.6]] },
  { code: 'FR', name: 'Example Serveurs', cities: [[48.9, 2.4], [50.7, 3.2], [43.3, 5.4]] },
  { code: 'RU', name: 'Example Networks', cities: [[55.8, 37.6], [59.9, 30.3], [55.0, 82.9]] },
];

/** Recurring habits covering every non-attack operational source. */
const HABITS = [
  {
    source: 'gatus',
    service: 'shop',
    nature: 'degradation',
    severity: 'warning',
    title: 'The shop is slow',
    summary: 'It takes 3.4 seconds to answer, and the limit is 2 seconds',
    about: [{ kind: 'site', value: 'shop.example.com' }, { kind: 'server', value: 'app-1' }],
    labels: { endpoint: 'shop', region: 'eu-west' },
    links: [{ title: 'Status page', url: 'https://status.example.com/shop' }],
    times: 26,
    minutes: 14,
  },
  {
    source: 'gatus',
    service: 'api',
    nature: 'outage',
    severity: 'critical',
    title: 'The API is down',
    summary: 'api.example.com answered 502 to the last 5 checks',
    about: [{ kind: 'site', value: 'api.example.com' }, { kind: 'server', value: 'app-1' }],
    labels: { endpoint: 'api', status: '502' },
    links: [{ title: 'Status page', url: 'https://status.example.com/api' }],
    times: 14,
    minutes: 11,
  },
  {
    source: 'gatus-singapore',
    service: 'shop',
    nature: 'degradation',
    severity: 'warning',
    title: 'shop is slow from Singapore',
    summary: 'Latency from Singapore edge reached 2.8 seconds (limit 2s)',
    about: [{ kind: 'site', value: 'shop.example.com' }, { kind: 'server', value: 'edge-2' }],
    labels: { endpoint: 'shop', region: 'ap-southeast' },
    links: [{ title: 'Singapore checks', url: 'https://status.example.com/ap/shop' }],
    times: 12,
    minutes: 18,
  },
  {
    source: 'uptimekuma',
    service: 'mail',
    nature: 'outage',
    severity: 'critical',
    title: 'mail.example.com IMAP monitor is down',
    summary: 'Connection timed out on port 993 after 3 retries',
    about: [{ kind: 'site', value: 'mail.example.com' }, { kind: 'server', value: 'edge-1' }],
    labels: { monitor: 'IMAP mail', port: '993' },
    links: [{ title: 'Uptime Kuma', url: 'https://uptime.example.com/dashboard/14' }],
    times: 10,
    minutes: 9,
  },
  {
    source: 'uptimekuma',
    service: 'wiki',
    nature: 'degradation',
    severity: 'warning',
    title: 'wiki.example.com response time spiked',
    summary: 'Average ping rose to 1,920 ms over the last 5 checks',
    about: [{ kind: 'site', value: 'wiki.example.com' }, { kind: 'server', value: 'app-2' }],
    labels: { monitor: 'Wiki HTTPS' },
    links: [{ title: 'Uptime Kuma', url: 'https://uptime.example.com/dashboard/9' }],
    times: 11,
    minutes: 16,
  },
  {
    source: 'prometheus',
    service: 'db-1',
    nature: 'degradation',
    severity: 'warning',
    title: 'The replica of db-1 is behind',
    summary: 'It is 48 seconds late, and the limit is 30',
    about: [{ kind: 'server', value: 'db-1' }],
    labels: { instance: 'db-1:9187', role: 'replica' },
    links: [{ title: 'Metrics', url: 'https://metrics.example.com/d/postgres' }],
    times: 22,
    minutes: 10,
  },
  {
    source: 'prometheus',
    service: 'app-3',
    nature: 'degradation',
    severity: 'warning',
    title: 'app-3 uses 93% of its memory',
    summary: '7.4 of 8 GB. What uses the most is image-resizer',
    about: [{ kind: 'server', value: 'app-3' }],
    labels: { instance: 'app-3:9100', container: 'image-resizer' },
    links: [{ title: 'Node dashboard', url: 'https://metrics.example.com/d/node' }],
    times: 18,
    minutes: 45,
  },
  {
    source: 'prometheus',
    service: 'queue',
    nature: 'degradation',
    severity: 'info',
    title: 'The queue of emails is long',
    summary: '1,840 emails wait to be sent',
    about: [{ kind: 'server', value: 'app-1' }],
    labels: { queue: 'mailer' },
    links: [],
    times: 20,
    minutes: 28,
  },
  {
    source: 'prometheus',
    service: 'edge-2',
    nature: 'outage',
    severity: 'critical',
    title: 'edge-2 does not answer',
    summary: 'Prometheus has not reached it for 3 minutes',
    about: [{ kind: 'server', value: 'edge-2' }],
    labels: { instance: 'edge-2:9100', region: 'sg' },
    links: [{ title: 'Alertmanager', url: 'https://alerts.example.com/am' }],
    times: 6,
    minutes: 17,
  },
  {
    source: 'beszel',
    service: 'app-2',
    nature: 'outage',
    severity: 'warning',
    title: 'The connection to app-2 is down',
    summary: 'The agent of Beszel does not answer',
    about: [{ kind: 'server', value: 'app-2' }],
    labels: { host: 'app-2' },
    links: [{ title: 'Beszel', url: 'https://beszel.example.com/system/app-2' }],
    times: 19,
    minutes: 7,
  },
  {
    source: 'beszel',
    service: 'app-1',
    nature: 'degradation',
    severity: 'warning',
    title: 'The CPU of app-1 is above 90%',
    summary: 'An average of 94% in 10 minutes',
    about: [{ kind: 'server', value: 'app-1' }],
    labels: { host: 'app-1' },
    links: [{ title: 'Beszel', url: 'https://beszel.example.com/system/app-1' }],
    times: 18,
    minutes: 21,
  },
  {
    source: 'healthchecks',
    service: 'search-index',
    nature: 'task',
    severity: 'warning',
    title: 'The search index is late',
    summary: 'It runs every hour, and the last ping was 2 hours ago',
    about: [{ kind: 'server', value: 'app-2' }],
    labels: { check: 'search-index' },
    links: [{ title: 'Healthchecks', url: 'https://hc.example.com/checks/search-index' }],
    times: 15,
    minutes: 42,
  },
  {
    source: 'cron',
    service: 'sync-invoices',
    nature: 'task',
    severity: 'warning',
    title: 'sync-invoices failed',
    summary: 'The other side answered 429: too many requests',
    about: [{ kind: 'server', value: 'app-1' }],
    labels: { job: 'sync-invoices' },
    links: [],
    times: 17,
    minutes: 55,
  },
  {
    source: 'cron',
    service: 'backup-db-1',
    nature: 'task',
    severity: 'critical',
    title: 'backup-db-1 failed',
    summary: 'Exit code 1: timeout flushing WAL archive to backup-1',
    about: [{ kind: 'server', value: 'db-1' }, { kind: 'server', value: 'backup-1' }],
    labels: { job: 'backup-db-1' },
    links: [],
    times: 6,
    minutes: 120,
  },
  {
    source: 'logins',
    service: 'edge-1',
    nature: 'security',
    severity: 'warning',
    title: 'Many failed logins in edge-1',
    summary: '212 in 10 minutes, from 9 addresses',
    about: [{ kind: 'server', value: 'edge-1' }],
    labels: { unit: 'sshd', user: 'root' },
    links: [],
    times: 14,
    minutes: 34,
  },
  {
    source: 'github',
    service: 'acme/shop',
    nature: 'task',
    severity: 'warning',
    title: 'The tests of acme/shop fail in main',
    summary: 'checkout.spec.ts: expected 200, received 500',
    about: [{ kind: 'repository', value: 'acme/shop' }],
    labels: { workflow: 'ci', branch: 'main' },
    links: [{ title: 'Workflow run', url: 'https://github.example.com/acme/shop/actions' }],
    times: 16,
    minutes: 38,
  },
  {
    source: 'proxmox',
    service: 'pve-1',
    nature: 'task',
    severity: 'warning',
    title: 'Backup job vzdump-daily failed on pve-1',
    summary: 'Snapshot of VM 104 (billing) failed: guest agent did not freeze filesystem',
    about: [{ kind: 'server', value: 'pve-1' }],
    labels: { node: 'pve-1', job: 'vzdump-daily', vmid: '104' },
    links: [{ title: 'Proxmox VE', url: 'https://pve.example.com/#v1:0:=node%2Fpve-1' }],
    times: 11,
    minutes: 95,
  },
  {
    source: 'proxmox',
    service: 'pve-2',
    nature: 'degradation',
    severity: 'warning',
    title: 'Replication lag on pve-2 for CT 208',
    summary: 'ZFS replication took 14m, exceeding the 10m schedule window',
    about: [{ kind: 'server', value: 'pve-2' }, { kind: 'server', value: 'pve-1' }],
    labels: { node: 'pve-2', vmid: '208' },
    links: [{ title: 'Replication', url: 'https://pve.example.com/#v1:0:=node%2Fpve-2' }],
    times: 9,
    minutes: 25,
  },
  {
    source: 'pbs',
    service: 'pbs-1',
    nature: 'task',
    severity: 'warning',
    title: 'PBS verify job datastore-fra failed',
    summary: '1 chunk checksum mismatch on backup/vm/102/latest',
    about: [{ kind: 'server', value: 'pbs-1' }, { kind: 'server', value: 'backup-1' }],
    labels: { datastore: 'datastore-fra', job: 'verify-nightly' },
    links: [{ title: 'Proxmox Backup Server', url: 'https://pbs.example.com/#pbsVerifyJobs' }],
    times: 8,
    minutes: 110,
  },
  {
    source: 'pbs',
    service: 'pbs-1',
    nature: 'degradation',
    severity: 'info',
    title: 'PBS sync job to offsite was slow',
    summary: 'Synchronized 184 GiB in 47 minutes',
    about: [{ kind: 'server', value: 'pbs-1' }],
    labels: { datastore: 'offsite', job: 'sync-eu' },
    links: [{ title: 'Sync tasks', url: 'https://pbs.example.com/#pbsSyncJobs' }],
    times: 10,
    minutes: 47,
  },
  {
    source: 'tls',
    service: 'api',
    nature: 'task',
    severity: 'warning',
    title: 'Certificate renewal retried for api.example.com',
    summary: 'ACME HTTP-01 challenge answered 503 on first attempt, succeeded on retry',
    about: [{ kind: 'site', value: 'api.example.com' }, { kind: 'server', value: 'edge-1' }],
    labels: { domain: 'api.example.com', issuer: 'Let\'s Encrypt' },
    links: [{ title: 'Certificate', url: 'https://tls.example.com/certs/api.example.com' }],
    times: 7,
    minutes: 30,
  },
];

function makeIncident(id, fields) {
  return {
    id,
    source: fields.source,
    status: fields.status,
    nature: fields.nature,
    severity: fields.severity,
    title: fields.title,
    summary: fields.summary,
    service: fields.service ?? null,
    labels: fields.labels ?? {},
    links: fields.links ?? [],
    about: fields.about ?? [],
    count: fields.count ?? 1,
    episode: fields.episode ?? 1,
    recurring_since: fields.recurring_since ?? fields.first_seen,
    first_seen: fields.first_seen,
    last_seen: fields.last_seen,
    resolved_at: fields.resolved_at ?? null,
    returned_as: fields.returned_as ?? null,
    acknowledged_by: fields.acknowledged_by ?? null,
    silenced: fields.silenced ?? null,
  };
}

function iso(ms) {
  return new Date(ms).toISOString();
}

function buildDataset({ nowMs, seed }) {
  const rng = makeRng(seed);
  const incidents = [];
  const changesById = {};
  const copiesById = {};
  let nextId = 1;

  const pushIncident = (fields, changes, copies = []) => {
    const id = nextId++;
    const inc = makeIncident(id, fields);
    incidents.push(inc);
    changesById[id] = changes;
    if (copies.length > 0) copiesById[id] = copies;
    return inc;
  };

  // --- 1. Historical recurring incidents across the last 88 days ---
  for (const habit of HABITS) {
    const totalTimes = Math.max(3, rng.jitter(habit.times, 0.18));
    let previousEnd = null;
    let episode = 0;
    let recurringSince = null;
    const step = (HISTORY_DAYS * DAY) / totalTimes;

    for (let i = 0; i < totalTimes; i += 1) {
      const startMs = Math.min(
        nowMs - 2 * HOUR - rng.int(10, 90) * MINUTE,
        nowMs - HISTORY_DAYS * DAY + Math.round(i * step + rng.next() * step * 0.72),
      );
      const durMs = Math.max(3 * MINUTE, rng.jitter(habit.minutes, 0.45) * MINUTE);
      const endMs = Math.min(nowMs - 40 * MINUTE, startMs + durMs);
      if (endMs <= startMs) continue;

      const repeats = rng.int(1, Math.max(2, Math.round(durMs / (4 * MINUTE))));
      const returnedSoon = previousEnd !== null && startMs - previousEnd < 24 * HOUR;
      if (returnedSoon) {
        episode += 1;
      } else {
        episode = 1;
        recurringSince = startMs;
      }
      const escalated = rng.chance(0.14) && habit.severity === 'warning';
      const finalSeverity = escalated ? 'critical' : habit.severity;
      const acked = rng.chance(0.32) || finalSeverity === 'critical';
      const ackBy = acked ? rng.pick(PEOPLE) : null;
      const quietClose = !acked && rng.chance(0.1);
      const lastSeenMs = startMs + Math.round((endMs - startMs) * (repeats > 1 ? 0.85 : 0.1));

      const changes = [
        { kind: 'opened', at: iso(startMs), last_at: iso(startMs), count: 1, severity: habit.severity, author: null },
      ];
      if (repeats > 1) {
        changes.push({
          kind: 'repeated',
          at: iso(startMs + Math.round((endMs - startMs) * 0.2)),
          last_at: iso(lastSeenMs),
          count: repeats - 1,
          severity: habit.severity,
          author: null,
        });
      }
      if (escalated) {
        changes.push({
          kind: 'severity',
          at: iso(startMs + Math.round((endMs - startMs) * 0.45)),
          last_at: iso(startMs + Math.round((endMs - startMs) * 0.45)),
          count: 1,
          severity: 'critical',
          author: null,
        });
      }
      if (ackBy) {
        const ackAt = startMs + Math.round((endMs - startMs) * 0.55);
        changes.push({
          kind: 'acknowledged',
          at: iso(ackAt),
          last_at: iso(ackAt),
          count: 1,
          severity: finalSeverity,
          author: ackBy,
        });
      }
      changes.push({
        kind: quietClose ? 'quiet' : 'resolved',
        at: iso(endMs),
        last_at: iso(endMs),
        count: 1,
        severity: finalSeverity,
        author: null,
      });

      pushIncident(
        {
          source: habit.source,
          status: 'resolved',
          nature: habit.nature,
          severity: finalSeverity,
          title: habit.title,
          summary: habit.summary,
          service: habit.service,
          labels: habit.labels,
          links: habit.links,
          about: habit.about,
          count: repeats,
          episode,
          recurring_since: iso(recurringSince),
          first_seen: iso(startMs),
          last_seen: iso(lastSeenMs),
          resolved_at: iso(endMs),
          returned_as: returnedSoon ? habit.severity : null,
          acknowledged_by: ackBy,
        },
        changes,
      );
      previousEnd = endMs;
    }
  }

  // --- 2. Notices across updates, backups, renewals, Watchtower, PBS, Proxmox ---
  const noticeTemplates = [
    {
      source: 'watchtower',
      service: 'app-1',
      nature: 'update',
      severity: 'info',
      title: 'Updated traefik on edge-1',
      summary: 'traefik 3.9.0 -> 3.9.1',
      about: [{ kind: 'image', value: 'traefik' }, { kind: 'server', value: 'edge-1' }],
      labels: { image: 'traefik', from: '3.9.0', to: '3.9.1' },
      links: [],
    },
    {
      source: 'watchtower',
      service: 'app-2',
      nature: 'update',
      severity: 'info',
      title: 'Updated grafana on app-2',
      summary: 'grafana 13.1.3 -> 13.1.4',
      about: [{ kind: 'image', value: 'grafana' }, { kind: 'server', value: 'app-2' }],
      labels: { image: 'grafana', from: '13.1.3', to: '13.1.4' },
      links: [],
    },
    {
      source: 'watchtower',
      service: 'app-3',
      nature: 'update',
      severity: 'info',
      title: 'Updated caddy on app-3',
      summary: 'caddy 2.11.0 -> 2.11.2',
      about: [{ kind: 'image', value: 'caddy' }, { kind: 'server', value: 'app-3' }],
      labels: { image: 'caddy', from: '2.11.0', to: '2.11.2' },
      links: [],
    },
    {
      source: 'watchtower',
      service: 'app-1',
      nature: 'update',
      severity: 'info',
      title: 'Updated acme/shop on app-1',
      summary: 'acme/shop 4.17.1 -> 4.17.2',
      about: [{ kind: 'image', value: 'acme/shop' }, { kind: 'repository', value: 'acme/shop' }, { kind: 'server', value: 'app-1' }],
      labels: { image: 'acme/shop', from: '4.17.1', to: '4.17.2' },
      links: [],
    },
    {
      source: 'cron',
      service: 'backup-media',
      nature: 'task',
      severity: 'info',
      title: 'backup-media is done',
      summary: '318 GB checked, 2.1 GB uploaded',
      about: [{ kind: 'server', value: 'backup-1' }],
      labels: { job: 'backup-media' },
      links: [],
    },
    {
      source: 'healthchecks',
      service: 'backup-1',
      nature: 'task',
      severity: 'info',
      title: 'The backup of db-1 can be restored',
      summary: 'Restore drill completed on backup-1: 42 GB in 12 minutes',
      about: [{ kind: 'server', value: 'db-1' }, { kind: 'server', value: 'backup-1' }],
      labels: { check: 'restore-drill' },
      links: [],
    },
    {
      source: 'pbs',
      service: 'pbs-1',
      nature: 'task',
      severity: 'info',
      title: 'PBS garbage collection finished',
      summary: 'datastore-fra: freed 41.6 GiB in 6 minutes',
      about: [{ kind: 'server', value: 'pbs-1' }],
      labels: { datastore: 'datastore-fra', job: 'gc' },
      links: [{ title: 'Proxmox Backup Server', url: 'https://pbs.example.com/#pbsGC' }],
    },
    {
      source: 'proxmox',
      service: 'pve-1',
      nature: 'update',
      severity: 'info',
      title: 'Package updates available on pve-1',
      summary: '7 packages waiting, including pve-qemu-kvm 10.1.4',
      about: [{ kind: 'server', value: 'pve-1' }],
      labels: { node: 'pve-1', updates: '7' },
      links: [{ title: 'Updates', url: 'https://pve.example.com/#v1:0:=node%2Fpve-1:4:=apt' }],
    },
    {
      source: 'tls',
      service: 'shop',
      nature: 'task',
      severity: 'info',
      title: 'Certificate renewed for shop.example.com',
      summary: 'Renewed automatically 29 days before expiry (valid for 90 days)',
      about: [{ kind: 'site', value: 'shop.example.com' }, { kind: 'server', value: 'edge-1' }],
      labels: { domain: 'shop.example.com', issuer: 'Let\'s Encrypt' },
      links: [{ title: 'Certificate', url: 'https://tls.example.com/certs/shop.example.com' }],
    },
    {
      source: 'diun',
      service: 'db-1',
      nature: 'update',
      severity: 'info',
      title: 'postgres 18.3 was scanned',
      summary: 'Running latest patch on db-1',
      about: [{ kind: 'image', value: 'postgres' }, { kind: 'server', value: 'db-1' }],
      labels: { image: 'postgres' },
      links: [],
    },
    {
      source: 'github',
      service: 'acme/shop',
      nature: 'task',
      severity: 'info',
      title: 'Release v4.17.2 deployed',
      summary: 'Production workflow passed in 4m 18s',
      about: [{ kind: 'repository', value: 'acme/shop' }, { kind: 'image', value: 'acme/shop' }],
      labels: { workflow: 'release', tag: 'v4.17.2' },
      links: [{ title: 'Release', url: 'https://github.example.com/acme/shop/releases/tag/v4.17.2' }],
    },
  ];

  for (let i = 0; i < 46; i += 1) {
    const tpl = noticeTemplates[i % noticeTemplates.length];
    const atMs = nowMs - Math.round(((i + rng.next() * 0.8) / 46) * 40 * DAY) - rng.int(15, 90) * MINUTE;
    pushIncident(
      {
        ...tpl,
        status: 'notice',
        count: 1,
        first_seen: iso(atMs),
        last_seen: iso(atMs),
      },
      [{ kind: 'opened', at: iso(atMs), last_at: iso(atMs), count: 1, severity: tpl.severity, author: null }],
    );
  }

  // --- 3. Open alerts right now (10 rich alerts covering key workflows & all newer sources) ---
  const openSpecs = [
    {
      source: 'gatus',
      service: 'shop',
      nature: 'outage',
      severity: 'critical',
      title: 'The checkout is down',
      summary: 'shop.example.com/checkout answered 503 to the last 4 checks from Lisbon and Singapore',
      about: [{ kind: 'site', value: 'shop.example.com' }, { kind: 'server', value: 'app-1' }],
      labels: { endpoint: 'checkout', status: '503', team: 'payments' },
      links: [{ title: 'Status page', url: 'https://status.example.com/shop' }],
      agoMin: 18 + rng.int(0, 12),
      count: 6 + rng.int(0, 5),
      episode: 2,
      copies: [
        { name: 'lisbon', failing: true, at: iso(nowMs - 2 * MINUTE) },
        { name: 'singapore', failing: true, at: iso(nowMs - 1 * MINUTE) },
      ],
    },
    {
      source: 'trivy',
      service: 'acme/shop',
      nature: 'vulnerability',
      severity: 'critical',
      title: 'acme/shop 4.17.2 has CVE-2026-31337',
      summary: 'Critical vulnerability in openssl (fixed in 3.0.99). Found on app-1 and app-3.',
      about: [
        { kind: 'image', value: 'acme/shop' },
        { kind: 'repository', value: 'acme/shop' },
        { kind: 'advisory', value: 'CVE-2026-31337' },
        { kind: 'server', value: 'app-1' },
      ],
      labels: { image: 'acme/shop:4.17.2', cve: 'CVE-2026-31337', fixed_in: '3.0.99' },
      links: [{ title: 'Advisory', url: 'https://advisories.example.com/CVE-2026-31337' }],
      agoMin: 6 * 60 + rng.int(0, 90),
      count: 2,
    },
    {
      source: 'tls',
      service: 'wiki',
      nature: 'task',
      severity: 'warning',
      title: 'Certificate for wiki.example.com expires in 9 days',
      summary: 'Last automatic renewal failed: DNS-01 TXT record not visible within 120 seconds',
      about: [{ kind: 'site', value: 'wiki.example.com' }, { kind: 'server', value: 'edge-1' }],
      labels: { domain: 'wiki.example.com', days_left: '9', issuer: 'Let\'s Encrypt' },
      links: [{ title: 'Certificate details', url: 'https://tls.example.com/certs/wiki.example.com' }],
      agoMin: 9 * 60 + rng.int(0, 120),
      count: 3,
      ackBy: 'Mira',
    },
    {
      source: 'prometheus',
      service: 'db-1',
      nature: 'degradation',
      severity: 'warning',
      title: 'Disk space is low on db-1',
      summary: '/var/lib/postgresql is at 89% (14.2 GB free). WAL segments grew after the nightly load.',
      about: [{ kind: 'server', value: 'db-1' }],
      labels: { instance: 'db-1:9100', mount: '/var/lib/postgresql' },
      links: [{ title: 'Disk metrics', url: 'https://metrics.example.com/d/disk-db-1' }],
      agoMin: 145 + rng.int(0, 45),
      count: 9,
    },
    {
      source: 'proxmox',
      service: 'pve-1',
      nature: 'task',
      severity: 'warning',
      title: 'Replication failed for VM 104 on pve-1',
      summary: 'Target pve-2 unreachable during snapshot send (3 consecutive failures)',
      about: [{ kind: 'server', value: 'pve-1' }, { kind: 'server', value: 'pve-2' }],
      labels: { node: 'pve-1', vmid: '104', target: 'pve-2' },
      links: [{ title: 'Proxmox VE', url: 'https://pve.example.com/#v1:0:=node%2Fpve-1' }],
      agoMin: 92 + rng.int(0, 35),
      count: 3,
    },
    {
      source: 'pbs',
      service: 'pbs-1',
      nature: 'task',
      severity: 'warning',
      title: 'PBS verify job datastore-fra has 1 corrupt snapshot',
      summary: `vm/102/${iso(nowMs - 2 * DAY).slice(0, 10)}T02:00:00Z failed chunk integrity check`,
      about: [{ kind: 'server', value: 'pbs-1' }, { kind: 'server', value: 'backup-1' }],
      labels: { datastore: 'datastore-fra', job: 'verify-nightly' },
      links: [{ title: 'Proxmox Backup Server', url: 'https://pbs.example.com/#pbsVerifyJobs' }],
      agoMin: 5 * 60 + rng.int(0, 60),
      count: 1,
      silenced: { by: 'Teo', until: iso(nowMs + 4 * HOUR) },
    },
    {
      source: 'uptimekuma',
      service: 'api',
      nature: 'degradation',
      severity: 'warning',
      title: 'api.example.com latency elevated',
      summary: 'P95 response time averaged 1,420 ms across the last 5 checks',
      about: [{ kind: 'site', value: 'api.example.com' }, { kind: 'server', value: 'app-1' }],
      labels: { monitor: 'API health' },
      links: [{ title: 'Uptime Kuma', url: 'https://uptime.example.com/dashboard/3' }],
      agoMin: 36 + rng.int(0, 20),
      count: 4,
    },
    {
      source: 'trivy',
      service: 'acme/images',
      nature: 'vulnerability',
      severity: 'warning',
      title: 'acme/images 2.3.0 has CVE-2026-31337',
      summary: 'Shared openssl flaw also affects acme/images. Fixed in openssl 3.0.99.',
      about: [
        { kind: 'image', value: 'acme/images' },
        { kind: 'advisory', value: 'CVE-2026-31337' },
        { kind: 'server', value: 'app-3' },
      ],
      labels: { image: 'acme/images:2.3.0', cve: 'CVE-2026-31337', fixed_in: '3.0.99' },
      links: [{ title: 'Advisory', url: 'https://advisories.example.com/CVE-2026-31337' }],
      agoMin: 18 * 60,
      count: 1,
    },
    {
      source: 'trivy',
      service: 'nginx',
      nature: 'vulnerability',
      severity: 'warning',
      title: 'nginx 1.31 has CVE-2026-0420',
      summary: 'Medium/warning flaw in HTTP/3 parsing. No upstream fix available yet.',
      about: [{ kind: 'image', value: 'nginx' }, { kind: 'advisory', value: 'CVE-2026-0420' }, { kind: 'server', value: 'edge-1' }],
      labels: { image: 'nginx:1.31', cve: 'CVE-2026-0420' },
      links: [{ title: 'Advisory', url: 'https://advisories.example.com/CVE-2026-0420' }],
      agoMin: 3 * 24 * 60,
      count: 1,
    },
    {
      source: 'github',
      service: 'acme/shop',
      nature: 'vulnerability',
      severity: 'warning',
      title: 'Dependabot: image-tools below 5.2.1 in acme/shop',
      summary: 'High memory consumption on crafted WebP files (CVE-2026-2210). Fixed in 5.2.1.',
      about: [{ kind: 'repository', value: 'acme/shop' }, { kind: 'advisory', value: 'CVE-2026-2210' }],
      labels: { package: 'image-tools', fixed_in: '5.2.1' },
      links: [{ title: 'Dependabot alert', url: 'https://github.example.com/acme/shop/security/dependabot/42' }],
      agoMin: 26 * 60,
      count: 1,
    },
    {
      source: 'diun',
      service: 'app-1',
      nature: 'update',
      severity: 'info',
      title: 'acme/shop 4.18.0 is available',
      summary: 'app-1 currently runs 4.17.2',
      about: [{ kind: 'image', value: 'acme/shop' }, { kind: 'repository', value: 'acme/shop' }, { kind: 'server', value: 'app-1' }],
      labels: { image: 'acme/shop', current: '4.17.2', latest: '4.18.0' },
      links: [{ title: 'Release notes', url: 'https://github.example.com/acme/shop/releases/tag/v4.18.0' }],
      agoMin: 12 * 60,
      count: 1,
    },
    {
      source: 'diun',
      service: 'db-1',
      nature: 'update',
      severity: 'info',
      title: 'postgres 18.4 is available',
      summary: 'db-1 currently runs 18.3',
      about: [{ kind: 'image', value: 'postgres' }, { kind: 'server', value: 'db-1' }],
      labels: { image: 'postgres', current: '18.3', latest: '18.4' },
      links: [{ title: 'Release notes', url: 'https://postgresql.example.com/docs/18.4' }],
      agoMin: 2 * 24 * 60,
      count: 1,
    },
    {
      source: 'diun',
      service: 'app-3',
      nature: 'update',
      severity: 'info',
      title: 'valkey 9.1.0 is available',
      summary: 'app-3 currently runs 9.0.3',
      about: [{ kind: 'image', value: 'valkey' }, { kind: 'server', value: 'app-3' }],
      labels: { image: 'valkey', current: '9.0.3', latest: '9.1.0' },
      links: [],
      agoMin: 4 * 24 * 60,
      count: 1,
    },
  ];

  for (const spec of openSpecs) {
    const firstMs = nowMs - spec.agoMin * MINUTE;
    const lastMs = spec.count > 1 ? nowMs - Math.min(spec.agoMin - 1, 3 + rng.int(0, 8)) * MINUTE : firstMs;
    const changes = [
      { kind: 'opened', at: iso(firstMs), last_at: iso(firstMs), count: 1, severity: spec.severity, author: null },
    ];
    if (spec.count > 1) {
      changes.push({
        kind: 'repeated',
        at: iso(firstMs + Math.round((lastMs - firstMs) * 0.25)),
        last_at: iso(lastMs),
        count: spec.count - 1,
        severity: spec.severity,
        author: null,
      });
    }
    if (spec.ackBy) {
      const at = firstMs + Math.round((lastMs - firstMs) * 0.6);
      changes.push({ kind: 'acknowledged', at: iso(at), last_at: iso(at), count: 1, severity: spec.severity, author: spec.ackBy });
    }
    if (spec.silenced) {
      const at = firstMs + Math.round((lastMs - firstMs) * 0.7);
      changes.push({ kind: 'silenced', at: iso(at), last_at: iso(at), count: 1, severity: spec.severity, author: spec.silenced.by });
    }
    pushIncident(
      {
        source: spec.source,
        status: 'open',
        nature: spec.nature,
        severity: spec.severity,
        title: spec.title,
        summary: spec.summary,
        service: spec.service,
        labels: spec.labels,
        links: spec.links,
        about: spec.about,
        count: spec.count,
        episode: spec.episode ?? 1,
        recurring_since: iso(spec.episode && spec.episode > 1 ? firstMs - 3 * HOUR : firstMs),
        first_seen: iso(firstMs),
        last_seen: iso(lastMs),
        acknowledged_by: spec.ackBy ?? null,
        silenced: spec.silenced ?? null,
      },
      changes,
      spec.copies ?? [],
    );
  }

  // --- 4. Attacks from CrowdSec and fail2ban (30 days, RFC 5737 documentation IPs) ---
  const attacks = [];
  const docPrefixes = ['192.0.2', '198.51.100', '203.0.113'];
  const regularPool = Array.from({ length: 14 }, (_, i) => {
    const net = NETWORKS[i % NETWORKS.length];
    const city = net.cities[i % net.cities.length];
    const prefix = docPrefixes[i % docPrefixes.length];
    return {
      address: `${prefix}.${20 + i * 3}`,
      country: net.code,
      network: net.name,
      at: city,
      bothTools: i < 4,
      severalServers: i >= 2 && i < 6,
      regular: true,
    };
  });
  // Neighbor cluster inside 198.51.100.0/24 so the "neighbors" finding always fires.
  const clusterNet = NETWORKS[0];
  const clusterPool = Array.from({ length: 9 }, (_, i) => ({
    address: `198.51.100.${180 + i}`,
    country: clusterNet.code,
    network: clusterNet.name,
    at: clusterNet.cities[0],
    bothTools: false,
    severalServers: false,
    cluster: true,
  }));

  const attackCount = 560 + rng.int(0, 90);
  const blockState = new Map();
  let nextAttackId = 1;
  for (let i = 0; i < attackCount; i += 1) {
    // Bias more attacks toward recent days so 24h view looks active.
    const u = rng.next();
    const ageMs = Math.round(Math.pow(u, 1.85) * ATTACK_DAYS * DAY);
    const atMs = nowMs - ageMs - rng.int(0, 5) * MINUTE;

    let actor;
    const roll = rng.next();
    if (roll < 0.34) actor = rng.pick(regularPool);
    else if (roll < 0.50) actor = rng.pick(clusterPool);
    else {
      const net = rng.pick(NETWORKS);
      const city = rng.pick(net.cities);
      const prefix = rng.pick(docPrefixes);
      actor = {
        address: `${prefix}.${rng.int(1, 175)}`,
        country: net.code,
        network: net.name,
        at: city,
        bothTools: false,
        severalServers: false,
      };
    }

    const tool = actor.bothTools
      ? (rng.chance(0.55) ? 'crowdsec' : 'fail2ban')
      : (rng.chance(0.76) ? 'crowdsec' : 'fail2ban');
    const rule = tool === 'fail2ban'
      ? (rng.chance(0.65) ? 'sshd' : 'traefik-auth')
      : rng.pick(RULES);
    const outcome = rule === SIMULATED_RULE
      ? 'simulated'
      : (rng.chance(0.08) ? 'allowed' : 'blocked');
    const target = rng.pick(TARGETS);
    const events = rng.int(3, 68);
    const server = actor.severalServers ? rng.pick(['edge-1', 'edge-2', 'app-1']) : 'edge-1';
    const blockedHours = outcome === 'blocked' ? (rng.chance(0.18) ? 72 : 24) : 0;

    attacks.push({
      id: nextAttackId++,
      at: iso(atMs),
      atMs,
      title: `${rule} from ${actor.address}`,
      tool,
      address: actor.address,
      country: actor.country,
      network: actor.network,
      coord: actor.at,
      rule,
      target,
      outcome,
      events,
      server,
    });

    if (outcome === 'blocked') {
      const untilMs = atMs + blockedHours * HOUR;
      const prev = blockState.get(actor.address);
      const servers = prev ? [...new Set([...prev.servers, server])] : [server];
      if (!prev || untilMs > prev.untilMs) {
        blockState.set(actor.address, {
          untilMs,
          servers,
          partial: prev ? prev.partial : tool === 'fail2ban',
          forGood: Boolean(actor.regular && rng.chance(0.12)),
        });
      } else {
        prev.servers = servers;
      }
    }
  }
  attacks.sort((a, b) => b.atMs - a.atMs);

  // Also add a few CrowdSec/fail2ban incidents so Overview tallies show every single source kind!
  const latestCrowdsec = attacks.find((a) => a.tool === 'crowdsec');
  const latestFail2ban = attacks.find((a) => a.tool === 'fail2ban');
  if (latestCrowdsec) {
    pushIncident(
      {
        source: 'crowdsec',
        status: 'notice',
        nature: 'security',
        severity: 'warning',
        title: `Blocked ${latestCrowdsec.address} (${latestCrowdsec.rule})`,
        summary: `CrowdSec blocked ${latestCrowdsec.address} on ${latestCrowdsec.target} for 24h.`,
        service: latestCrowdsec.target,
        labels: { ip: latestCrowdsec.address, rule: latestCrowdsec.rule, country: latestCrowdsec.country },
        links: [],
        about: [{ kind: 'address', value: latestCrowdsec.address }, { kind: 'site', value: latestCrowdsec.target }],
        count: latestCrowdsec.events,
        first_seen: latestCrowdsec.at,
        last_seen: latestCrowdsec.at,
      },
      [{ kind: 'opened', at: latestCrowdsec.at, last_at: latestCrowdsec.at, count: 1, severity: 'warning', author: null }],
    );
  }
  if (latestFail2ban) {
    pushIncident(
      {
        source: 'fail2ban',
        status: 'notice',
        nature: 'security',
        severity: 'info',
        title: `Banned ${latestFail2ban.address} (${latestFail2ban.rule})`,
        summary: `fail2ban banned ${latestFail2ban.address} after ${latestFail2ban.events} failed attempts.`,
        service: latestFail2ban.server,
        labels: { ip: latestFail2ban.address, jail: latestFail2ban.rule, country: latestFail2ban.country },
        links: [],
        about: [{ kind: 'address', value: latestFail2ban.address }, { kind: 'server', value: latestFail2ban.server }],
        count: latestFail2ban.events,
        first_seen: latestFail2ban.at,
        last_seen: latestFail2ban.at,
      },
      [{ kind: 'opened', at: latestFail2ban.at, last_at: latestFail2ban.at, count: 1, severity: 'info', author: null }],
    );
  }

  // --- 5. Websites uptime series synced with actual website incidents ---
  const buildWebsiteRange = (days) => {
    const numParts = days === 1 ? 24 : days === 7 ? 28 : 30;
    const stepMs = (days * DAY) / numParts;
    const fromMs = nowMs - days * DAY;
    const parts = Array.from({ length: numParts + 1 }, (_, i) => iso(fromMs + Math.round(i * stepMs)));

    const sites = WEBSITES.map((site) => {
      const siteIncidents = incidents.filter(
        (inc) =>
          (inc.source === 'gatus' || inc.source === 'gatus-singapore' || inc.source === 'uptimekuma') &&
          inc.service === site.name,
      );
      const openOutage = siteIncidents.find((inc) => inc.status === 'open' && inc.nature === 'outage');
      const openSlow = siteIncidents.find((inc) => inc.status === 'open' && inc.nature === 'degradation');

      const lines = WATCHERS.map((watcher, wIdx) => {
        const watcherParts = Array.from({ length: numParts }, (_, idx) => {
          const pStart = fromMs + Math.round(idx * stepMs);
          const pEnd = fromMs + Math.round((idx + 1) * stepMs);
          const partMins = Math.max(1, Math.round((pEnd - pStart) / MINUTE));
          const checks = Math.max(12, Math.round(partMins / (days === 1 ? 1 : days === 7 ? 6 : 15)));
          let downMins = 0;
          let failedChecks = 0;
          for (const inc of siteIncidents) {
            if (inc.nature !== 'outage' && inc.nature !== 'degradation') continue;
            // Global outages hit both watchers; region-specific alerts match their own watcher.
            const matchesWatcher =
              inc.source === watcher.source ||
              (inc.source === 'gatus' && inc.nature === 'outage') ||
              (inc.source === 'uptimekuma' && wIdx === 0);
            if (!matchesWatcher) continue;
            const iStart = Date.parse(inc.first_seen);
            const iEnd = inc.resolved_at ? Date.parse(inc.resolved_at) : nowMs;
            const overlap = Math.min(pEnd, iEnd) - Math.max(pStart, iStart);
            if (overlap <= 0) continue;
            const overlapMins = Math.max(1, Math.round(overlap / MINUTE));
            if (inc.nature === 'outage') {
              downMins = Math.min(partMins, downMins + overlapMins);
              failedChecks += Math.max(1, Math.round((overlapMins / partMins) * checks));
            } else {
              failedChecks += Math.max(1, Math.round((overlapMins / partMins) * checks * 0.25));
            }
          }
          const base = site.takes[wIdx];
          const ok = Math.max(0, checks - Math.min(checks, failedChecks));
          const average = ok > 0 ? rng.jitter(base, 0.14) : null;
          const slowest = average !== null ? Math.round(average * (1.8 + rng.next() * 1.1)) : null;
          return { known: partMins, up: Math.max(0, partMins - downMins), checks, ok, average, slowest };
        });
        return { source: watcher.source, parts: watcherParts };
      });

      const mergedParts = Array.from({ length: numParts }, (_, idx) => {
        const a = lines[0].parts[idx];
        const b = lines[1].parts[idx];
        const checks = a.checks + b.checks;
        const ok = a.ok + b.ok;
        const known = Math.max(a.known, b.known);
        const up = Math.min(known, Math.max(a.up, b.up));
        const avgs = [a.average, b.average].filter((v) => v !== null);
        const slows = [a.slowest, b.slowest].filter((v) => v !== null);
        return {
          known,
          up,
          checks,
          ok,
          average: avgs.length ? Math.round(avgs.reduce((s, v) => s + v, 0) / avgs.length) : null,
          slowest: slows.length ? Math.max(...slows) : null,
        };
      });

      const total = mergedParts.reduce(
        (acc, p) => {
          acc.known += p.known;
          acc.up += p.up;
          acc.checks += p.checks;
          acc.ok += p.ok;
          if (p.average !== null && p.ok > 0) {
            acc._weightedSum += p.average * p.ok;
            acc._weight += p.ok;
          }
          if (p.slowest !== null) acc.slowest = Math.max(acc.slowest ?? 0, p.slowest);
          return acc;
        },
        { known: 0, up: 0, checks: 0, ok: 0, average: null, slowest: null, _weightedSum: 0, _weight: 0 },
      );
      total.average = total._weight ? Math.round(total._weightedSum / total._weight) : null;
      delete total._weightedSum;
      delete total._weight;

      const views = WATCHERS.map((watcher, wIdx) => {
        const down = Boolean(openOutage);
        const slow = Boolean(openSlow);
        return {
          source: watcher.source,
          up: !down,
          checked_at: iso(nowMs - (wIdx + 1) * 35_000),
          since: openOutage ? openOutage.first_seen : iso(nowMs - 4 * DAY - wIdx * 5 * HOUR),
          took: down ? null : rng.jitter(site.takes[wIdx] + (slow ? 850 : 0), 0.12),
          why: down ? 'HTTP 503 Service Unavailable' : '',
          conditions: down
            ? [
                { text: '[CONNECTED] == true', ok: true },
                { text: '[STATUS] (503) == 200', ok: false },
                { text: '[RESPONSE_TIME] < 2000', ok: false },
              ]
            : [
                { text: '[CONNECTED] == true', ok: true },
                { text: '[STATUS] == 200', ok: true },
                { text: '[RESPONSE_TIME] < 2000', ok: !slow },
              ],
        };
      });

      const siteAlerts = siteIncidents
        .filter((inc) => inc.status !== 'notice')
        .sort((a, b) => Date.parse(b.first_seen) - Date.parse(a.first_seen))
        .slice(0, 20)
        .map((inc) => ({
          id: inc.id,
          source: inc.source,
          title: inc.title,
          severity: inc.severity,
          status: inc.status,
          from: inc.first_seen,
          to: inc.resolved_at,
        }));

      const failures = siteAlerts
        .filter((a) => Date.parse(a.from) >= fromMs)
        .slice(0, 12)
        .map((a) => ({
          at: a.from,
          source: a.source,
          copy: a.source === 'gatus-singapore' ? 'sg-1' : 'eu-1',
          why: a.severity === 'critical' ? 'Status 503 (expected 200)' : 'Response time > 2000ms',
        }));

      return {
        website: {
          id: site.id,
          name: site.name,
          group: site.group,
          state: openOutage ? 'down' : 'up',
          since: openOutage ? openOutage.first_seen : null,
          views,
          parts: mergedParts,
          total,
          certificate_until: iso(nowMs + site.certDays * DAY),
          certificate_soon: site.certDays <= 14,
          alert: openOutage
            ? { id: openOutage.id, severity: openOutage.severity, title: openOutage.title }
            : openSlow
              ? { id: openSlow.id, severity: openSlow.severity, title: openSlow.title }
              : null,
          untold: false,
        },
        lines,
        alerts: siteAlerts,
        failures,
      };
    });

    sites.sort((a, b) => {
      const rank = { down: 0, partial: 1, unknown: 2, up: 3 };
      return (
        rank[a.website.state] - rank[b.website.state] ||
        a.website.group.localeCompare(b.website.group) ||
        a.website.name.localeCompare(b.website.name)
      );
    });

    return {
      parts,
      watchers: WATCHERS.map((w, idx) => ({ ...w, read_at: iso(nowMs - (idx + 1) * 35_000), problems: [] })),
      sites,
    };
  };

  // --- 6. CrowdSec Engine Health (24h of 10m points) ---
  const startedAt = nowMs - 9 * DAY;
  const history = [];
  let totalRead = 1_842_113;
  for (let i = 144; i >= 0; i -= 1) {
    const atMs = nowMs - i * 10 * MINUTE;
    const dayPos = ((atMs % DAY) + DAY) % DAY / DAY;
    const busy = 1 - Math.cos(dayPos * Math.PI * 2);
    const read = Math.round((60 + 70 * busy + rng.next() * 45) * 10);
    const understood = Math.round(read * (0.93 + rng.next() * 0.04));
    totalRead += read;
    history.push({ at: iso(atMs), read, understood });
  }
  const crowdsecHealth = [
    {
      source: 'crowdsec',
      checked_at: iso(nowMs - 45_000),
      problems: [
        { kind: 'silent_server', name: 'app-2', since: iso(nowMs - 5 * HOUR) },
        { kind: 'untold', rule: SIMULATED_RULE, alerts: 18 },
      ],
      reading: {
        version: 'v1.8.3-demo',
        started_at: iso(startedAt),
        logs: [
          { name: 'traefik', read: Math.round(totalRead * 0.71), understood: Math.round(totalRead * 0.71 * 0.99) },
          { name: 'syslog', read: Math.round(totalRead * 0.24), understood: Math.round(totalRead * 0.24 * 0.83) },
          { name: 'nginx', read: Math.round(totalRead * 0.05), understood: Math.round(totalRead * 0.05 * 0.97) },
        ],
        ignored: Math.round(totalRead / 580),
        rules: RULES.map((name, idx) => ({
          name,
          watching: Math.max(0, 9 - idx),
          alerts: 240 >> idx,
          told: name === SIMULATED_RULE ? 0 : Math.max(1, Math.round((240 >> idx) * 0.9)),
        })),
        blocks: [
          { origin: 'CAPI', count: 14_893 + rng.int(-300, 400) },
          { origin: 'crowdsec', count: 61 + rng.int(-8, 12) },
          { origin: 'cscli', count: 2 },
        ],
      },
      servers: [
        { name: 'edge-1', known_since: iso(startedAt), asked_at: iso(nowMs - 18_000), silent: false },
        { name: 'edge-2', known_since: iso(startedAt), asked_at: iso(nowMs - 22_000), silent: false },
        { name: 'app-1', known_since: iso(startedAt), asked_at: iso(nowMs - 31_000), silent: false },
        { name: 'app-3', known_since: iso(startedAt), asked_at: iso(nowMs - 25_000), silent: false },
        { name: 'app-2', known_since: iso(startedAt), asked_at: iso(nowMs - 5 * HOUR), silent: true },
      ],
      history,
    },
  ];

  // Ensure every single source has a fresh last_event_at derived from its incidents (or recent heartbeat).
  const sources = SOURCES.map((s) => {
    const latest = incidents
      .filter((inc) => inc.source === s.name)
      .reduce((max, inc) => Math.max(max, Date.parse(inc.last_seen)), 0);
    return {
      name: s.name,
      kind: s.kind,
      last_event_at: latest ? iso(latest) : iso(nowMs - rng.int(10, 45) * MINUTE),
    };
  });

  // Sort incidents newest-first for consistent defaults.
  incidents.sort((a, b) => Date.parse(b.last_seen) - Date.parse(a.last_seen));

  return {
    generated_at: iso(nowMs),
    seed: String(seed),
    retention_days: RETENTION_DAYS,
    sources,
    destinations: DESTINATIONS,
    places: PLACES,
    incidents,
    changesById,
    copiesById,
    attacks: attacks.map(({ atMs: _atMs, ...rest }) => rest),
    blocks: Object.fromEntries(
      [...blockState.entries()].map(([address, info]) => [
        address,
        { until: iso(info.untilMs), servers: info.servers, partial: info.partial, forGood: info.forGood },
      ]),
    ),
    websitesByDays: {
      1: buildWebsiteRange(1),
      7: buildWebsiteRange(7),
      30: buildWebsiteRange(30),
    },
    crowdsecHealth,
  };
}

function parseArgs(argv) {
  let out = 'dist-demo/demo-data.json';
  let now = new Date().toISOString();
  let seed = process.env.DEMO_SEED || now.slice(0, 13);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--out' && argv[i + 1]) out = argv[++i];
    else if (arg === '--now' && argv[i + 1]) now = argv[++i];
    else if (arg === '--seed' && argv[i + 1]) seed = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  const nowMs = Date.parse(now);
  if (Number.isNaN(nowMs)) throw new Error(`Invalid --now timestamp: ${now}`);
  return { out, nowMs, seed };
}

function main() {
  const { out, nowMs, seed } = parseArgs(process.argv.slice(2));
  const dataset = buildDataset({ nowMs, seed });
  mkdirSync(path.dirname(out), { recursive: true });
  const json = JSON.stringify(dataset);
  writeFileSync(out, json);
  const openCount = dataset.incidents.filter((i) => i.status === 'open').length;
  const resolvedCount = dataset.incidents.filter((i) => i.status === 'resolved').length;
  const noticeCount = dataset.incidents.filter((i) => i.status === 'notice').length;
  const kb = (Buffer.byteLength(json, 'utf8') / 1024).toFixed(1);
  console.log(
    `Generated ${out} (${kb} KB): ${dataset.sources.length} sources, ${openCount} open, ${resolvedCount} resolved, ${noticeCount} notices, ${dataset.attacks.length} attacks (seed=${seed})`,
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main();
}

export { buildDataset, SOURCES };

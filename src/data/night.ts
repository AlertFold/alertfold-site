export type Nature = 'outage' | 'degradation' | 'security' | 'vulnerability' | 'update' | 'task';
export const names: Record<Nature, string> = {
  outage: 'Outages',
  degradation: 'Degradation',
  security: 'Security',
  vulnerability: 'Vulnerabilities',
  update: 'Updates',
  task: 'Tasks',
};

/** What each tool said, again and again. */
const said: Record<Nature, string[]> = {
  outage: [
    '[CRITICAL] Health check for shop has failed 3 times in a row: [STATUS] (503) == 200',
    '[CRITICAL] Health check for shop is still failing: [STATUS] (503) == 200, [CONNECTED] == true',
  ],
  degradation: [
    '[FIRING:1] DiskSpaceLow (db-2:9100 node-exporter /dev/sda1 ext4 warning) 9% available',
    '[FIRING:1] DiskSpaceLow (db-2:9100 node-exporter /dev/sda1 ext4 warning) 8% available',
  ],
  security: ['[FIRING:1] ManyFailedLogins (gateway sshd root critical) 64 failures in the last 10 minutes'],
  vulnerability: ['nginx:1.30.8 (debian 13.2) Total: 2 (HIGH: 0, CRITICAL: 2) CVE-2026-1183, CVE-2026-1190'],
  update: ['New tag found: docker.io/grafana/grafana:13.0.15 (linux/amd64) provider: docker'],
  task: ['Cron <root@db-1> /usr/local/bin/backup.sh: upload failed, exit code 1'],
};

/** What is left of them. */
export const messages: { nature: Nature; icon: string; title: string; detail: string }[] = [
  { nature: 'outage', icon: '🔴', title: 'shop is failing', detail: 'Status 503' },
  { nature: 'degradation', icon: '🟠', title: 'Disk space is low on db-2', detail: '8% left, 14 GB' },
  { nature: 'security', icon: '🔴', title: 'Many failed logins on gateway', detail: 'As root, over SSH' },
  { nature: 'vulnerability', icon: '🔴', title: 'nginx 1.30.8: 1.30.9 fixes 2 critical', detail: 'CVE-2026-1183, CVE-2026-1190' },
  { nature: 'update', icon: '🔵', title: 'grafana 13.0.15 is available', detail: 'You run 13.0.14' },
  { nature: 'task', icon: '🟠', title: 'Backup of db-1 failed', detail: 'Exit code 1' },
];

const letters: Record<string, Nature> = { o: 'outage', d: 'degradation', s: 'security', v: 'vulnerability', u: 'update', t: 'task' };
/** The repeats between one message and the next. */
const between = ['ooodoodo', 'dodosd', 'ssodsvos', 'vvosdv', 'udutoudt'];

const seen: Partial<Record<Nature, number>> = {};
let minute = 2 * 60 + 14;
function line(nature: Nature) {
  const n = (seen[nature] = (seen[nature] ?? 0) + 1);
  const time = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  minute += [3, 8, 5, 9, 4, 10, 6][(n + minute) % 7]!;
  return { time, text: said[nature][(n - 1) % said[nature].length]! };
}
export type Line = ReturnType<typeof line>;

const parts = messages.map((message, i) => ({
  message,
  line: line(message.nature),
  repeats: [...(between[i] ?? '')].map((letter) => line(letters[letter]!)),
}));
export const sheet = parts.map((part) => ({ ...part, count: seen[part.message.nature]! }));
export const total = sheet.reduce((sum, part) => sum + part.count, 0);
if (total !== 42 || sheet.reduce((sum, p) => sum + 1 + p.repeats.length, 0) !== 42) {
  throw new Error(`the headline says 42 alerts and the sheet has ${total}`);
}

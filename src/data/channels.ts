import type { Nature } from './night';

export const channels = [
  { id: 'telegram', name: 'Telegram', about: 'A topic for each kind, in your own chat or in a group. Each problem is one message that changes, with buttons to take it or to silence it.' },
  { id: 'slack', name: 'Slack', about: 'For the team that already works there. Each problem is one message that changes, and you can send some kinds to another channel.' },
  { id: 'discord', name: 'Discord', about: 'For your homelab or your community. Each problem is one message that changes, and in a forum each kind has a post of its own.' },
  { id: 'ntfy', name: 'ntfy', about: 'Straight to your phone, by ntfy.sh or by your own server. Critical alerts get the highest priority, and changes come without a sound. An iPhone shows each change as a new notification.' },
  { id: 'gotify', name: 'Gotify', about: 'Straight to your phone, by your own server. Critical alerts get a high priority, and you can give some kinds an application of their own. Each change is a new message.' },
  { id: 'email', name: 'Email', about: 'By any mail server, or by Resend. You get one when a problem starts and one when it ends, with other recipients for some kinds if you want.' },
  { id: 'webhook', name: 'Webhook', about: 'Every alert as signed JSON, for your own programs or for a tool that Alertfold does not know yet.' },
] as const;
export type Channel = (typeof channels)[number]['id'];

/** What the page starts with. */
export const start: Record<Channel, Nature[]> = {
  telegram: ['outage', 'degradation', 'security', 'vulnerability', 'update', 'task'],
  slack: ['outage', 'degradation'],
  discord: ['update'],
  ntfy: ['outage', 'degradation'],
  gotify: [],
  email: ['security', 'vulnerability'],
  webhook: [],
};

/** The configuration of Alertfold for a choice. Channels that get the same share a route. */
export function routes(choice: Record<string, string[]>, all: number) {
  const same = new Map<string, { natures: string[]; to: string[] }>();
  for (const [channel, natures] of Object.entries(choice)) {
    if (natures.length === 0) continue;
    const route = same.get(natures.join());
    if (route) route.to.push(channel);
    else same.set(natures.join(), { natures, to: [channel] });
  }
  if (same.size === 0) return '# Nothing leaves the server:\n# you see the alerts only on the page.';
  return [...same.values()]
    .map(({ natures, to }) => `[[routes]]\n${natures.length === all ? '' : `natures = ${list(natures)}\n`}destinations = ${list(to)}`)
    .join('\n\n');
}

/** Two on each line, to fit a phone. */
const list = (names: string[]) => `[${names.map((n, i) => (i > 0 && i % 2 === 0 ? '\n  ' : i ? ' ' : '') + `"${n}"`).join(',')}]`;

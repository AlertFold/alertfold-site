import type { Nature } from './night';

interface About { id: string; name: string; about: string; soon?: boolean }

/** Take `soon` away from a channel on the day a release has it. */
export const channels = [
  { id: 'telegram', name: 'Telegram', about: 'A topic for each kind, in your own chat or in a group. Each problem is one message that changes, with buttons to take it or to silence it.' },
  { id: 'slack', name: 'Slack', soon: true, about: 'For the team that already works there. Outages can go to the channel of the people on call, and new versions to a quieter one.' },
  { id: 'discord', name: 'Discord', soon: true, about: 'For your homelab or your community. Give each kind a channel on your server, and people follow only the ones they care about.' },
  { id: 'ntfy', name: 'ntfy', about: 'Straight to your phone, by ntfy.sh or by your own server. Critical alerts get the highest priority, and changes come without a sound. An iPhone shows each change as a new notification.' },
  { id: 'email', name: 'Email', about: 'By any mail server, or by Resend. You get one when a problem starts and one when it ends, with other recipients for some kinds if you want.' },
  { id: 'webhook', name: 'Webhook', about: 'Every alert as signed JSON, for your own programs or for a tool that Alertfold does not know yet.' },
] as const satisfies readonly About[];
export type Channel = (typeof channels)[number]['id'];
export const isSoon = (channel: About) => channel.soon === true;

/** What the page starts with. */
export const start: Record<Channel, Nature[]> = {
  telegram: ['outage', 'degradation', 'security', 'vulnerability', 'update', 'task'],
  slack: ['outage', 'degradation'],
  discord: ['update'],
  ntfy: ['outage', 'degradation'],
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

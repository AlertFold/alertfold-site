import type { Nature } from './night';

export const channels = [
  { id: 'telegram', name: 'Telegram', about: 'A topic for each kind, in your own chat or in a group. Each problem is one message that changes, with buttons to take it or to silence it.' },
  { id: 'email', name: 'Email', about: 'By any mail server, or by Resend. You get one when a problem starts and one when it ends, with other recipients for some kinds if you want.' },
  { id: 'webhook', name: 'Webhook', about: 'Every alert as signed JSON, for your own programs or for a tool that Alertfold does not know yet.' },
] as const;
export type Channel = (typeof channels)[number]['id'];

/** What the page starts with. */
export const start: Record<Channel, Nature[]> = {
  telegram: ['outage', 'degradation', 'security', 'task'],
  email: ['security', 'vulnerability', 'update'],
  webhook: ['outage'],
};

/** The configuration of Alertfold for a choice. */
export function routes(choice: Record<string, string[]>, all: number) {
  const used = Object.entries(choice).filter(([, natures]) => natures.length > 0);
  if (used.length === 0) return '# Nothing leaves the server:\n# you see the alerts only on the page.';
  return used
    .map(([channel, natures]) => {
      const only = natures.length === all ? '' : `natures = [${natures.map((n, i) => (i > 0 && i % 2 === 0 ? '\n  ' : i ? ' ' : '') + `"${n}"`).join(',')}]\n`;
      return `[[routes]]\n${only}destinations = ["${channel}"]`;
    })
    .join('\n\n');
}

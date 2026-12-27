/**
 * One switch for the whole page. While the code is not public there is nothing
 * to download, so the page offers an email when it is out. Set the address of
 * the repository on the day it opens.
 */
export const repository: string | null = null;
export const email = 'hello@alertfold.com';
export const tagline = 'Every alert, folded into the right place.';
export const description =
  'Alertfold takes the alerts of all your tools, folds the repeats into one message and sorts them by what they are. Open source, on your own server.';

const subject = encodeURIComponent('Tell me when Alertfold is out');
export const action = repository
  ? { href: repository, text: 'Get it on GitHub' }
  : { href: `mailto:${email}?subject=${subject}`, text: 'Email me when it is out' };

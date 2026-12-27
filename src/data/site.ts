/**
 * One switch for the whole page. While the code is not public there is nothing
 * to download, so the page has a form to get an email when it is out. Set the address of
 * the repository on the day it opens.
 */
export const repository: string | null = null;
export const email = 'hello@alertfold.com';
export const tagline = 'Every alert, folded into the right place.';
export const description =
  'Alertfold takes the alerts of all your tools, folds the repeats into one message and sorts them by what they are. Open source, on your own server.';

/**
 * Who answers for the site and for the emails of the form: a person or a
 * company. The address is optional. `pnpm run deploy` stops while this is empty.
 */
export const owner: { name: string; address?: string } | null = null;
/** Any address at alertfold.com arrives at the same place. */
export const securityEmail = 'security@alertfold.com';

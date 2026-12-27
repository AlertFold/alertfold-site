# alertfold.com

The website of Alertfold: static pages made with [Astro](https://astro.build),
served by Cloudflare as Workers static assets. A small Worker keeps the emails of
the form.

```sh
pnpm install
pnpm dev       # only the pages, http://localhost:4321
pnpm serve     # everything, http://localhost:4391
pnpm build     # checks types and writes dist/
pnpm run deploy # publishes it
```

- **When the code is public:** set `repository` in `src/data/site.ts`. The
  buttons and the closing text change by themselves.
- **The sheet:** `--f` in `global.css` goes from 0 (flat) to 1 (folded), and
  everything else is computed from it. The build fails if there are not 42 alerts.
- **Security:** `public/_headers` only allows files of our own, so there can be no
  inline scripts, `style` attributes or anything from other sites.
- **Colours:** each kind of alert has a colour and an icon, so that nobody depends
  on the colour alone.
- **The form:** `worker/index.ts` keeps the addresses in D1, table `waiting`. It is
  tested with `pnpm test` while `pnpm serve` runs. After the email of the first
  version, delete them: `/privacy` promises it.
- **Policies:** `/privacy`, `/terms` and `/security`. Set `owner` in
  `src/data/site.ts`, or it does not deploy. Renew `security.txt` before it expires.
- **Claims:** say only what Alertfold does today. No invented numbers, logos or
  quotes.

# alertfold.com

The website of Alertfold: static pages made with [Astro](https://astro.build),
served by Cloudflare as Workers static assets.

```sh
pnpm install
pnpm dev       # http://localhost:4321
pnpm build     # checks types and writes dist/
pnpm deploy    # publishes it
```

- **When the code is public:** set `repository` in `src/data/site.ts`. The
  buttons and the closing text change by themselves.
- **The sheet:** `--f` in `global.css` goes from 0 (flat) to 1 (folded), and
  everything else is computed from it. The build fails if there are not 42 alerts.
- **Security:** `public/_headers` only allows files of our own, so there can be no
  inline scripts, `style` attributes or anything from other sites.
- **Colours:** each kind of alert has a colour and a pattern (`public/tint`), so
  that nobody depends on the colour alone.
- **Claims:** say only what Alertfold does today. No invented numbers, logos or
  quotes.

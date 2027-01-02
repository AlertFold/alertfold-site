# alertfold.com

[![Publish](https://github.com/AlertFold/alertfold-site/actions/workflows/publish.yml/badge.svg?branch=main)](https://github.com/AlertFold/alertfold-site/actions/workflows/publish.yml)
[![CodeQL](https://github.com/AlertFold/alertfold-site/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/AlertFold/alertfold-site/actions/workflows/codeql.yml)
[![Audit](https://github.com/AlertFold/alertfold-site/actions/workflows/audit.yml/badge.svg?branch=main)](https://github.com/AlertFold/alertfold-site/actions/workflows/audit.yml)
[![Website](https://img.shields.io/badge/website-alertfold.com-17268c)](https://alertfold.com)
[![License](https://img.shields.io/badge/license-Apache--2.0%20%7C%20CC%20BY%204.0-17268c)](#license)

The website of Alertfold: static pages made with [Astro](https://astro.build),
served by Cloudflare as Workers static assets.

```sh
pnpm install
pnpm dev       # http://localhost:4321
pnpm serve     # as Cloudflare serves it, http://localhost:4391
pnpm build     # checks types, builds dist/, writes CSP hashes and verifies output
pnpm check     # checks dist/ links, assets, CSP and security headers
pnpm run deploy # publishes it by hand
```

- **Publishing:** what is merged to `main` is published by
  `.github/workflows/publish.yml`. Pull requests are built and checked only.
  `.github/workflows/codeql.yml` scans workflows and JavaScript/TypeScript, and
  `.github/workflows/audit.yml` runs an advisory `pnpm audit`.
- **The demo:** `demo.alertfold.com` is the real web interface of the last release of
  [Alertfold](https://github.com/AlertFold/alertfold) (AGPL-3.0), with invented data and
  `scripts/demo/demo-shim.js` in place of the server. `pnpm demo:build` makes it from
  `../alertfold` and checks its answers, and `pnpm demo:serve` shows it at
  http://localhost:4392. `.github/workflows/demo.yml` publishes it every day.
- **The sheet:** `--f` in `global.css` goes from 0 (flat) to 1 (folded), and
  everything else is computed from it. The build fails if there are not 42 alerts.
- **Security:** `public/_headers` only allows files of our own, so there can be no
  inline scripts, `style` attributes or anything from other sites.
- **Colours:** each kind of alert has a colour and an icon, so that nobody depends
  on the colour alone.
- **Policies:** `/privacy`, `/terms` and `/security`. The site collects nothing: if
  that changes, say who is responsible and what for in `/privacy` first. Renew
  `security.txt` before it expires.
- **Claims:** say only what Alertfold does today. No invented numbers, logos or
  quotes.

## License

Copyright 2026 Leon Alvarez. See [NOTICE](NOTICE).

- **Code:** [Apache-2.0](LICENSE).
- **Documentation**, in `src/content/docs`: [CC BY 4.0](src/content/docs/LICENSE).
  Credit "Alertfold" with a link to <https://alertfold.com/docs>.
- **Not included:** the name Alertfold, the logo and the images of the brand
  (`Logo.astro`, `favicon.svg` and `og.png`). You can use them to talk
  about Alertfold, but not as the brand of something else.

The fonts and the other packages keep their own licenses.

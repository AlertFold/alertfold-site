import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// No inline scripts or styles: public/_headers only allows files of our own.
// /docs has some of Starlight, that scripts/headers.mjs allows one by one.
export default defineConfig({
  site: 'https://alertfold.com',
  trailingSlash: 'never',
  build: { inlineStylesheets: 'never' },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
  integrations: [
    starlight({
      title: 'Alertfold',
      disable404Route: true,
      credits: false,
      customCss: ['@fontsource-variable/special-gothic/wdth.css', '@fontsource/special-gothic-expanded-one/latin-400.css', './src/styles/docs.css'],
      components: { SiteTitle: './src/components/DocsTitle.astro' },
      expressiveCode: { styleOverrides: { borderRadius: '0', frames: { shadowColor: 'transparent' } } },
      sidebar: [
        { label: 'Start', items: ['docs', 'docs/concepts'] },
        { label: 'Where alerts come from', items: [{ autogenerate: { directory: 'docs/sources' } }] },
        { label: 'Where they go', items: [{ autogenerate: { directory: 'docs/channels' } }, 'docs/routes', 'docs/grouping', 'docs/messages'] },
        { label: 'Use it', items: ['docs/page', 'docs/settings'] },
        { label: 'Look after it', items: ['docs/hardening', 'docs/watching', 'docs/backups', 'docs/problems'] },
      ],
    }),
  ],
});

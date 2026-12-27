import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { repository } from './src/data/site.ts';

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
      social: [{ icon: 'github', label: 'GitHub', href: repository }],
      title: 'Alertfold',
      disable404Route: true,
      credits: false,
      customCss: ['@fontsource-variable/special-gothic/wdth.css', '@fontsource/special-gothic-expanded-one/latin-400.css', './src/styles/docs.css'],
      components: {
        SiteTitle: './src/components/docs/SiteTitle.astro',
        PageTitle: './src/components/docs/PageTitle.astro',
        Footer: './src/components/docs/Footer.astro',
      },
      expressiveCode: {
        useStarlightUiThemeColors: false,
        // The name of a file stays. A command does not need a drawing of a window.
        defaultProps: { overridesByLang: { 'sh,http': { frame: 'none' } } },
        styleOverrides: {
          borderRadius: '0',
          borderWidth: '0',
          codeBackground: 'var(--sheet)',
          codeFontSize: '.9rem',
          codePaddingInline: '1.5rem',
          codePaddingBlock: '1.25rem',
          frames: {
            frameBoxShadowCssValue: 'none',
            editorBackground: 'var(--sheet)',
            editorTabBarBackground: 'transparent',
            editorTabBarBorderBottomColor: 'transparent',
            editorActiveTabBackground: 'var(--tab)',
            editorActiveTabForeground: '#fff',
            editorActiveTabIndicatorTopColor: 'transparent',
          },
        },
      },
      sidebar: [
        { label: 'Introduction', items: ['docs', 'docs/concepts'] },
        { label: 'Sources', items: [{ autogenerate: { directory: 'docs/sources' } }] },
        { label: 'Destinations', items: [{ autogenerate: { directory: 'docs/channels' } }] },
        { label: 'Configuration', items: ['docs/routes', 'docs/grouping', 'docs/messages', 'docs/settings'] },
        { label: 'Operations', items: ['docs/page', 'docs/hardening', 'docs/watching', 'docs/backups', 'docs/problems'] },
      ],
    }),
  ],
});

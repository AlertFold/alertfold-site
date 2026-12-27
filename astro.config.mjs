import { defineConfig } from 'astro/config';

// No inline scripts or styles: public/_headers only allows files of our own.
export default defineConfig({
  site: 'https://alertfold.com',
  build: { inlineStylesheets: 'never', format: 'file' },
  vite: { build: { assetsInlineLimit: 0 } },
  devToolbar: { enabled: false },
});

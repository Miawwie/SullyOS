// Memakai config asli, lalu menempelkan penerjemah ke index.html saat build.
import { defineConfig, mergeConfig, type Plugin } from 'vite';
import base from '../vite.config';

const translator: Plugin = {
  name: 'my-i18n',
  transformIndexHtml: {
    order: 'pre',
    handler: (_html, ctx) =>
      /(^|\/)index\.html$/.test(ctx.path)
        ? [
            // Harus dimuat sebelum aplikasi, supaya fetch sudah terbungkus.
            { tag: 'script', attrs: { type: 'module', src: '/my-i18n/aiLanguage.ts' }, injectTo: 'head-prepend' },
            { tag: 'script', attrs: { type: 'module', src: '/my-i18n/translator.ts' }, injectTo: 'body' },
          ]
        : [],
  },
};

export default defineConfig(async (env) => {
  const cfg = typeof base === 'function' ? await (base as any)(env) : await base;
  return mergeConfig(cfg, { plugins: [translator] });
});

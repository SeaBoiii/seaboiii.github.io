import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://seaboiii.github.io',
  base: '/',
  output: 'static',
  trailingSlash: 'always',
  vite: { build: { sourcemap: false } },
});

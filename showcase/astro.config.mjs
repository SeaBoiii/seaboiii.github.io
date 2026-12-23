import { defineConfig } from 'astro/config';

// Pages that left the showcase. Their old addresses lead to the selection.
const retired = ['classility', 'potionality', 'chip-challenge', 'silicon-self', 'age-of-war', 'nizam', 'tetris'];

export default defineConfig({
  site: 'https://seaboiii.github.io',
  base: '/',
  output: 'static',
  trailingSlash: 'always',
  redirects: Object.fromEntries(retired.map(slug => [`/work/${slug}`, '/#work'])),
  vite: { build: { sourcemap: false } },
});

import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';

export default defineConfig({
  site: 'https://zipinsk.ru',
  base: '/',
  integrations: [tailwind()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
});

import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig, type ProxyOptions } from 'vite';

/** A running `leo serve`, on its usual port. */
const LEO = 'http://127.0.0.1:5360';

/** Leo takes requests from its own page only. Here that is the dev server's page, and no other. */
const asLeosPage: ProxyOptions['configure'] = (proxy) => {
  proxy.on('proxyReq', (proxied, { headers }) => {
    if (headers.origin === `http://${headers.host}`) proxied.setHeader('origin', LEO);
  });
};

export default defineConfig({
  plugins: [react(), vanillaExtractPlugin()],
  // Resolves `@/…` from the importing file's own package, so the web can consume package sources.
  resolve: { tsconfigPaths: true },
  // The same host as Leo, so the browser sends the cookie it got from Leo's link.
  server: { host: '127.0.0.1', proxy: { '/api': { target: LEO, configure: asLeosPage } } },
});

import tailwindcss from '@tailwindcss/vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
import react from '@vitejs/plugin-react';
import qrcode from 'qrcode-terminal';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const serverPort = Number(process.env.PORT ?? 8787);

/** Prints a QR code for the LAN URL so a phone can open the dev server without typing. */
function lanQr(): Plugin {
  return {
    name: 'peripheral:lan-qr',
    apply: 'serve',
    configureServer(server) {
      const printUrls = server.printUrls.bind(server);
      server.printUrls = () => {
        printUrls();
        const url = server.resolvedUrls?.network[0];
        if (!url || process.env.CI) return;
        qrcode.generate(url, { small: true }, (code) => {
          server.config.logger.info(
            `\n  Scan to open on your phone (same Wi-Fi):\n\n${code.replace(/^/gm, '  ')}`,
          );
        });
      };
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Phones only expose the camera on a secure origin, so dev is HTTPS with a self-signed cert.
    basicSsl(),
    lanQr(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // The inference runtime is large; fetch it on first use instead of at install.
        globIgnores: ['**/*.wasm', '**/models/**'],
        runtimeCaching: [
          {
            urlPattern: /\.wasm$/,
            handler: 'CacheFirst',
            options: { cacheName: 'peripheral-runtime', expiration: { maxEntries: 4 } },
          },
        ],
      },
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Peripheral',
        short_name: 'Peripheral',
        description: 'A calm perception overlay for your phone camera.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#000000',
        theme_color: '#000000',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
    }),
  ],
  worker: { format: 'es' },
  server: {
    host: true, // listen on the LAN so a phone can reach it
    port: 5173,
    // The phone talks to one origin; the API key stays on the server behind this proxy.
    proxy: { '/api': `http://localhost:${serverPort}` },
  },
  preview: { host: true, port: 4173, proxy: { '/api': `http://localhost:${serverPort}` } },
});

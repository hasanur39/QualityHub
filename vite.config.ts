import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { resolveAppVersionInfo } from './scripts/app-version.mjs';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ command }) => {
  const isServe = command === 'serve';
  const versionInfo = resolveAppVersionInfo(ROOT_DIR);
  const appVersion = versionInfo.version;

  const runtimeCaching: Array<Record<string, unknown>> = [
    {
      urlPattern: ({ url }: { url: URL }) =>
        url.pathname.endsWith('/version.json') ||
        url.pathname.includes('/api/') ||
        url.pathname.includes('/download/') ||
        url.pathname === '/_aistudio-iframe.js',
      handler: 'NetworkOnly',
    },
    {
      urlPattern: /^https:\/\/script\.google(?:usercontent)?\.com\//i,
      handler: 'NetworkOnly',
    },
    {
      urlPattern: /^https:\/\/api\.open-meteo\.com\//i,
      handler: 'NetworkFirst',
      options: {
        cacheName: 'weather-cache',
        networkTimeoutSeconds: 4,
        expiration: {
          maxEntries: 5,
          maxAgeSeconds: 60 * 60 * 24,
        },
      },
    },
  ];

  if (isServe) {
    runtimeCaching.push({
      urlPattern: ({ url, sameOrigin }: { url: URL; sameOrigin: boolean }) =>
        sameOrigin &&
        url.pathname !== '/sw.js' &&
        url.pathname !== '/version.json' &&
        url.pathname !== '/_aistudio-iframe.js' &&
        !url.pathname.startsWith('/api/') &&
        !url.pathname.startsWith('/download/'),
      handler: 'NetworkFirst',
      options: {
        cacheName: 'qh-dev-shell-v1',
        networkTimeoutSeconds: 1.5,
        matchOptions: {
          ignoreVary: true,
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    });
  } else {
    runtimeCaching.push({
      urlPattern: ({ url, sameOrigin, request }: { url: URL; sameOrigin: boolean; request: Request }) =>
        sameOrigin &&
        (request.destination === 'image' ||
          url.pathname.endsWith('/manifest.webmanifest') ||
          url.pathname.endsWith('.jpg') ||
          url.pathname.endsWith('.png') ||
          url.pathname.endsWith('.svg')),
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'qh-static-assets-v1',
        matchOptions: {
          ignoreVary: true,
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    });
  }

  return {
    base: isServe ? '/' : './',
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __STANDALONE_HTML__: 'false',
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: null,
        filename: 'sw.js',
        includeManifestIcons: false,
        manifest: {
          id: './',
          name: 'QualityHub',
          short_name: 'QualityHub',
          description:
            'Finishing Quality leave tracking, line layout, night-duty roster, daily quiz, and live weather for Standard Stitches Ltd.',
          theme_color: '#131A3E',
          background_color: '#131A3E',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone'],
          orientation: 'any',
          scope: './',
          start_url: './',
          categories: ['business', 'productivity'],
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: 'icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,jpg,woff,woff2}'],
          globIgnores: ['**/assets/aistudio/**', '**/version.json'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
          navigateFallback: isServe ? '/index.html' : 'index.html',
          navigateFallbackDenylist: [
            /(?:^|\/)(?:api|download)\//,
            /(?:^|\/)(?:version\.json|sw\.js|manifest\.webmanifest)$/,
            /\/_aistudio-iframe\.js$/,
          ],
          runtimeCaching: runtimeCaching as never,
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [/^\/$/, /^\/index\.html$/],
          suppressWarnings: true,
        },
      }),
      // Ensures dist/version.json always matches package.json
      {
        name: 'sync-dist-version',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(
              path.join(distDir, 'version.json'),
              JSON.stringify(
                {
                  version: versionInfo.version,
                  build: versionInfo.build,
                  updatedAt: versionInfo.updatedAt,
                },
                null,
                2,
              ) + '\n',
              'utf8',
            );
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

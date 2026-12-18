import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  process.env.NODE_ENV = 'production';
  const pkgPath = path.resolve(ROOT_DIR, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { version?: string };
  const appVersion = pkg.version || '1.0.0';

  const hdWallpaperPath = path.resolve(ROOT_DIR, 'public/clock-wallpaper-hd.jpg');
  const fallbackWallpaperPath = path.resolve(
    ROOT_DIR,
    'public/assets/aistudio/300284cbc946309ccd379db19a96f7e0_d0886ce1.jpg',
  );
  const wallpaperPath = fs.existsSync(hdWallpaperPath) ? hdWallpaperPath : fallbackWallpaperPath;
  const wallpaperDataUrl = fs.existsSync(wallpaperPath)
    ? `data:image/jpeg;base64,${fs.readFileSync(wallpaperPath).toString('base64')}`
    : '';

  return {
    mode: 'production',
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __STANDALONE_HTML__: 'true',
      __WALLPAPER_DATA_URL__: JSON.stringify(wallpaperDataUrl),
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
        'virtual:pwa-register': path.resolve(ROOT_DIR, 'src/utils/pwaRegisterStub.ts'),
      },
    },
    build: {
      outDir: path.resolve(ROOT_DIR, 'dist-standalone'),
      emptyOutDir: false,
      copyPublicDir: false,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      minify: 'esbuild' as const,
      rollupOptions: {
        input: path.resolve(ROOT_DIR, 'src/main.tsx'),
        output: {
          format: 'iife' as const,
          name: 'QualityHubApp',
          inlineDynamicImports: true,
          entryFileNames: 'app.js',
          assetFileNames: 'style[extname]',
        },
      },
    },
  };
});

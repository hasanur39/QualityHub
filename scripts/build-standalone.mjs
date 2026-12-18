import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.resolve(ROOT_DIR, 'dist-standalone');
const JS_PATH = path.join(OUT_DIR, 'app.js');
const CSS_PATH = path.join(OUT_DIR, 'style.css');
const ICON_PATH = path.resolve(ROOT_DIR, 'public/icon.svg');
const FINAL_HTML_PATH = path.join(OUT_DIR, 'index.html');
const ARTIFACT_DIR = path.resolve(
  ROOT_DIR,
  '.aistudio/artifacts/brain/e79222cc-bd97-4113-8994-bef634ac44e4',
);

if (!fs.existsSync(JS_PATH)) {
  throw new Error(`Missing standalone JS bundle at ${JS_PATH}`);
}

const jsCode = fs.readFileSync(JS_PATH, 'utf8').replace(/<\/script/gi, '<\\/script');
const cssCode = fs.existsSync(CSS_PATH)
  ? fs.readFileSync(CSS_PATH, 'utf8').replace(/<\/style/gi, '<\\/style')
  : '';
const svgDataUri = fs.existsSync(ICON_PATH)
  ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
      fs.readFileSync(ICON_PATH, 'utf8').replace(/\s+/g, ' ').trim(),
    )}`
  : '';

const html = [
  '<!doctype html>',
  '<html lang="en">',
  '  <head>',
  '    <meta charset="UTF-8" />',
  '    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />',
  '    <meta name="theme-color" content="#0b1428" />',
  '    <meta name="mobile-web-app-capable" content="yes" />',
  '    <meta name="apple-mobile-web-app-capable" content="yes" />',
  '    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
  '    <meta name="apple-mobile-web-app-title" content="QualityHub" />',
  '    <title>QualityHub</title>',
  '    <meta name="description" content="QualityHub — Finishing Quality leave tracking, line layout, night-duty roster, daily quiz, and live weather for Standard Stitches Ltd." />',
  svgDataUri ? `    <link rel="icon" type="image/svg+xml" href="${svgDataUri}" />` : '',
  cssCode ? `    <style>${cssCode}</style>` : '',
  '  </head>',
  '  <body>',
  '    <div id="root"></div>',
  `    <script>${jsCode}</script>`,
  '  </body>',
  '</html>',
  '',
]
  .filter(Boolean)
  .join('\n');

fs.writeFileSync(FINAL_HTML_PATH, html, 'utf8');

const STALE_DIST_DOWNLOAD = path.resolve(ROOT_DIR, 'dist', 'download');
if (fs.existsSync(STALE_DIST_DOWNLOAD)) {
  fs.rmSync(STALE_DIST_DOWNLOAD, { recursive: true, force: true });
}

if (fs.existsSync(JS_PATH)) fs.unlinkSync(JS_PATH);
if (fs.existsSync(CSS_PATH)) fs.unlinkSync(CSS_PATH);

fs.mkdirSync(ARTIFACT_DIR, { recursive: true });
fs.writeFileSync(path.join(ARTIFACT_DIR, 'index.html'), html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`Built standalone index.html (${kb} KB) -> ${FINAL_HTML_PATH}`);

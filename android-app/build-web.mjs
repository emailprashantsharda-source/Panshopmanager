// Builds www/ from the live web app without changing it. Every edit must match exactly once
// (or the stated number of times), so a web change that breaks the app fails the build.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { buildSync } from 'esbuild';

rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of ['staff360', 'legal', 'gst-invoice.js', 'gst-invoice.css', 'paytm-qr.png', 'icon-192.png', 'icon-512.png',
  'icon-192-maskable.png', 'icon-512-maskable.png', 'apple-touch-icon.png', 'manifest.webmanifest']) {
  cpSync('../' + f, 'www/' + f, { recursive: true });
}
buildSync({ entryPoints: ['src/native.js'], bundle: true, minify: true, format: 'iife', outfile: 'www/native.js' });

let html = readFileSync('../index.html', 'utf8');
function edit(name, pattern, replacement, times = 1) {
  const found = (html.match(pattern) || []).length;
  if (found !== times) throw new Error(`${name}: expected ${times} match(es), found ${found}`);
  html = html.replace(pattern, replacement);
}
edit('load native bridge first', /<head>/, '<head><script src="./native.js"></script>');
edit('firebase preloads', /<link rel="modulepreload" href="https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+">\s*/g, '', 4);
edit('firebase imports', /import\{([^}]+)\}from"https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-([a-z-]+)\.js";/g,
  (m, names, mod) => `const{${names.replace(/ as /g, ':')}}=window.HNNative.fb["${mod}"];`, 6);
// The app is served from https://localhost, which the web code treats as staging.
edit('use production', /const IS_STAGING=[^;]+;/g, 'const IS_STAGING=false;');
edit('no service worker', /<script>\(function\(\)\{if\(!\("serviceWorker"in navigator\)\)return;var SW_TAG=(?:(?!<\/script>)[\s\S])*<\/script>/g, '');
edit('pass yearly/monthly to Play', /data:Object\.assign\(\{sku:productId\},/g, 'data:Object.assign({sku:productId,basePlanId},');
const dynamic = /import\("https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-([a-z-]+)\.js"\)/g;
html = html.replace(dynamic, (m, mod) => `Promise.resolve(window.HNNative.fb["${mod}"])`);
if (html.includes('gstatic.com/firebasejs')) throw new Error('a Firebase CDN import is left: it would start a second Firebase');
// Messages shared from the app should point to Google Play, not the website.
html = html.replaceAll('https://app.hisaabnow.com/install.html', 'https://play.google.com/store/apps/details?id=com.hisaabnow.pos');
const staff = 'www/staff360/staff360.js';
writeFileSync(staff, readFileSync(staff, 'utf8').replaceAll('https://app.hisaabnow.com/?go=staff', 'https://play.google.com/store/apps/details?id=com.hisaabnow.pos'));
// A long message wraps to several lines and was only partly slid off screen when dismissed.
edit('hide dismissed messages', /<\/head>/, '<style>.toast{width:max-content;max-width:92vw}.toast:not(.show){opacity:0!important;visibility:hidden!important;pointer-events:none}</style></head>');
writeFileSync('www/index.html', html);
console.log('www built');

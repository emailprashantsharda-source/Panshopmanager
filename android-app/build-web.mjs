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
// Free plan = 20 bills, no time limit (app only for now).
edit('free until bills are used', /if\(state\.trialStartMs\)\{var elapsedDays=\(now-state\.trialStartMs\)\/\(1e3\*60\*60\*24\);if\(elapsedDays<TRIAL_DAYS\)\{state\.tier="trial"\}else\{state\.tier="trial-expired"\}_save\(\);return\}state\.tier="trial"\}/g,
  'state.tier=window.App&&App._freeBillsUsed&&App._freeBillsUsed()>=App._FREE_BILLS?"trial-expired":"trial";_save()}');
// 99 = "no end date", so day-based warnings and locks never trigger on the free plan.
edit('no trial days left count', /if\(state\.trialStartMs&&state\.tier==="trial"\)\{var elapsed=\(now-state\.trialStartMs\)\/\(1e3\*60\*60\*24\);var remaining=Math\.ceil\(TRIAL_DAYS-elapsed\);return Math\.max\(0,Math\.min\(TRIAL_DAYS,remaining\)\)\}/g,
  'if(state.tier==="trial"){return 99}');
edit('More screen shows bills', /status=days<=0\?T\("more\.trialEndsToday","Trial ends today"\):T\("more\.trialWord","Trial"\)\+" · "\+days\+" "\+dW\+" "\+T\("more\.left","left"\);/g,
  'status=T("more.freeTrial","Free trial")+" · "+this._freeBillsLeft()+" "+T("more.bills","bills")+" "+T("more.left","left");cls=this._freeBillsLeft()<=3?"warn":"";');
edit('no day countdown in the side menu', /if\(!strip\)return;var daysLeft=7;/g, 'return;var daysLeft=7;');
edit('no trial countdown banner', /function getTrialEndMs\(\)\{/g, 'function getTrialEndMs(){return 0;');
edit('say why a purchase was refused', /err\("verifyPlayPurchase returned failure:",data\);/g,
  'err("verifyPlayPurchase returned failure:",data);if(data&&data.reason==="already_used")setTimeout(function(){try{App.toast(data.message)}catch(e){}},800);');
// The app has its own "bill saved" screen, with print and WhatsApp, in place of opening WhatsApp by itself.
edit('bill saved screen', /if\(custLink\.cph\)\{const cleanPhone=custLink\.cph\.replace\(\/\\D\/g,""\)\.slice\(-10\);if\(cleanPhone\.length===10\)\{if\(window\.HNRoyalBill&&HNRoyalBill\.offerSend\)\{HNRoyalBill\.offerSend\(savedBill\)\}else\{window\.open\(this\.waUrlForBill\(savedBill\),"_blank"\)\}\}\}/g,
  'if(window.HNAppUI)window.HNAppUI.billSaved(savedBill);');
edit('no false WhatsApp note', /const toastMsg=custLink\.cph\?/g, 'const toastMsg=!window.HNAppUI&&custLink.cph?');
// Camera scanning and printer screens, after everything they build on.
buildSync({ entryPoints: ['src/app-ui.js'], bundle: true, minify: true, format: 'iife', outfile: 'www/app-ui.js' });
cpSync('node_modules/zxing-wasm/dist/reader/zxing_reader.wasm', 'www/zxing_reader.wasm');
const end = html.lastIndexOf('</body>');
if (end < 0) throw new Error('no </body>');
html = html.slice(0, end) + '<script src="./app-ui.js"></script>' + html.slice(end);
writeFileSync('www/index.html', html);
console.log('www built');

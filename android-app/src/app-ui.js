// Screens that exist only in the Android app: camera barcode billing, the "bill saved" screen and printer setup.
// Loaded after the web app, so App, Store and SERVICES are the app's own.
/* global App, Store, SERVICES */
import { registerPlugin } from '@capacitor/core';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { billModel, drawReceipt, escpos, toBase64 } from './receipt.js';

const HN = registerPlugin('HNDevice');
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rupees = (n) => '₹' + (Math.round((+n || 0) * 100) / 100).toLocaleString('en-IN');
const toast = (m) => { try { App.toast(m); } catch (e) {} };

const css = document.createElement('style');
css.textContent = `
.hna{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;background:#F6F6F6;color:#000;font-family:'Inter','Noto Sans Devanagari',sans-serif;overflow:hidden}
.hna *{box-sizing:border-box}.hna h1{margin:0;font-size:20px;line-height:1.3}
.hna button{font-family:inherit;cursor:pointer}.hna button:disabled{opacity:.5}
.hna-pad{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:20px}
.hna-pad>*{flex-shrink:0}.hna-pad>.hna-gap{flex:1 0 0}
.hna-btn{min-height:52px;border:0;border-radius:12px;background:#000;color:#fff;font-size:16px;font-weight:700;padding:0 16px}
.hna-btn2{min-height:48px;border:1px solid #E2E2E2;border-radius:12px;background:#fff;color:#000;font-size:15px;font-weight:600;padding:0 16px}
.hna-link{min-height:44px;border:0;background:transparent;color:#545454;font-size:14px;font-weight:600}
.hna-card{background:#fff;border:1px solid #E2E2E2;border-radius:12px}
.hna-row{display:flex;justify-content:space-between;align-items:center;gap:12px}
.hna-muted{color:#545454;font-size:14px}
.hna-scan{background:#000;color:#fff}
.hna-top{padding:14px 20px}.hna-x{width:44px;height:44px;border-radius:22px;border:0;background:#262626;color:#fff;font-size:22px}
.hna-cam{position:relative;height:36vh;min-height:200px;flex-shrink:0;background:#141414;overflow:hidden}
.hna-cam video{width:100%;height:100%;object-fit:cover}
.hna-frame{position:absolute;left:50%;top:46%;width:280px;max-width:80%;height:150px;transform:translate(-50%,-50%);border:3px solid #06C167;border-radius:16px;box-shadow:0 0 0 999px rgba(0,0,0,.35)}
.hna-hint{position:absolute;left:0;right:0;bottom:10px;text-align:center;font-size:14px;color:#fff;padding:0 16px;text-shadow:0 1px 3px #000}
.hna-sheet{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:16px 20px;background:#fff;color:#000;border-radius:24px 24px 0 0;margin-top:12px}
.hna-added{background:#E7F8EF;border-radius:12px;padding:12px;font-size:14px;font-weight:600;color:#046B39}
.hna-lines{flex:1;min-height:0;overflow:auto}.hna-line{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid #E2E2E2}
.hna-dim{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;background:rgba(0,0,0,.7);color:#000}
.hna-new{display:flex;flex-direction:column;gap:14px;max-height:100%;overflow:auto;padding:24px 20px;background:#fff;border-radius:24px 24px 0 0}
.hna-new label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
.hna-new input{height:48px;flex-shrink:0;border:1px solid #E2E2E2;border-radius:12px;padding:0 12px;font-size:16px;font-family:inherit;color:#000;background:#fff;width:100%}
.hna-receipt{padding:14px;max-height:44vh;overflow:auto}.hna-receipt canvas{display:block;width:100%;max-width:300px;height:auto;margin:0 auto}
.hna-err{color:#B3261E;font-size:13px;font-weight:600}
body>.toast,#toast{z-index:9600!important}
#hn-scan-btn{background:#000;color:#fff}
`;
document.head.appendChild(css);

// ---- One full screen at a time, closed by the phone's back button too ----
const stack = [];
function screen(cls, html, onClose) {
  const el = document.createElement('div');
  el.className = 'hna ' + cls;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.innerHTML = html;
  document.body.appendChild(el);
  const entry = { el, onClose };
  // The app's own back-button handler calls this, so back closes the top screen only.
  entry.release = window.BackHandler
    ? window.BackHandler.registerModalClose(() => { if (stack.includes(entry)) drop(); })
    : () => {};
  stack.push(entry);
  return el;
}
const drop = () => {
  const s = stack.pop();
  if (!s) return;
  s.release();
  if (s.onClose) s.onClose();
  s.el.remove();
};
const close = drop;
/** Closes every screen, then runs fn. */
function closeAll(fn) {
  while (stack.length) drop();
  if (fn) fn();
}
const on = (el, sel, fn) => el.querySelectorAll(sel).forEach((n) => n.addEventListener('click', () => fn(n)));

// ---- Barcode billing ----
prepareZXingModule({ overrides: { locateFile: (p) => (p.endsWith('.wasm') ? './zxing_reader.wasm' : p) } });
const FORMATS = ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'ITF'];
let audio;
function beep() {
  try {
    audio = audio || new AudioContext();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.frequency.value = 1400; g.gain.value = 0.15;
    o.connect(g); g.connect(audio.destination);
    o.start(); o.stop(audio.currentTime + 0.09);
  } catch (e) {}
}

function findProduct(code) {
  const find = window.hnFindByBarcode;
  if (!find) return null;
  return find(code) || (code.length === 13 && code[0] === '0' ? find(code.slice(1)) : null);
}

function openScanner() {
  let stream = null, live = true, paused = false, lastCode = '', lastSeen = 0;
  const el = screen('hna-scan', `
    <div class="hna-row hna-top"><h1>Scan items</h1><button class="hna-x" data-close aria-label="Close scanner">×</button></div>
    <div class="hna-cam"><video autoplay muted playsinline></video><div class="hna-frame"></div><div class="hna-hint">Point the camera at a barcode</div></div>
    <div class="hna-sheet">
      <div class="hna-added" hidden></div>
      <div class="hna-lines"></div>
      <div class="hna-row" style="font-size:18px;font-weight:700"><span data-count></span><span data-total></span></div>
      <button class="hna-btn" data-done>Done, go to bill</button>
    </div>`, () => { live = false; if (stream) stream.getTracks().forEach((t) => t.stop()); });
  const video = el.querySelector('video');
  const hint = el.querySelector('.hna-hint');
  const added = el.querySelector('.hna-added');

  function renderLines() {
    const rows = Object.entries(App.cart || {}).map(([key, q]) => {
      const p = App._cartKeyToProd(key);
      if (!p) return null;
      const size = App._cartKeyParts(key).size;
      const qty = App._isWeighed(p) ? App._qtyBadge(p, q) : q;
      return [`${p.name}${size ? ' · ' + size : ''} × ${qty}`, App._cartKeyPrice(key) * q];
    }).filter(Boolean).concat((App.customLines || []).map((l) => [l.name || 'Item', +l.total || 0]));
    el.querySelector('.hna-lines').innerHTML = rows.length
      ? rows.reverse().map(([n, t]) => `<div class="hna-line"><span>${esc(n)}</span><b>${rupees(t)}</b></div>`).join('')
      : '<div class="hna-muted" style="padding:10px 0">Scanned items appear here.</div>';
    const { total, count } = App.cartTotal();
    const items = Math.round(count * 1000) / 1000;
    el.querySelector('[data-count]').textContent = `${items} ${items === 1 ? 'item' : 'items'}`;
    el.querySelector('[data-total]').textContent = rupees(total);
    el.querySelector('[data-done]').disabled = !rows.length;
  }

  function add(p) {
    const id = p.id || p.name;
    // Size, weight and subscription pop-ups belong to the billing screen, so hand over to it.
    const needsChoice = (p.hasSizes && Array.isArray(p.sizes) && p.sizes.length >= 2) || (App._isWeighed(p) && App._weightPickerOn());
    if (App._shouldGateBilling() || needsChoice) return closeAll(() => App.addToCart(id));
    App.addToCart(id);
    beep();
    added.hidden = false;
    added.textContent = 'Added: ' + p.name;
    renderLines();
  }

  function unknown(code) {
    paused = true;
    const staff = !!(window.AppRole && AppRole.isCashier && AppRole.isCashier());
    const box = document.createElement('div');
    box.className = 'hna-dim';
    box.innerHTML = `<form class="hna-new" novalidate>
      <h1>New barcode</h1>
      <div class="hna-muted"><b>${esc(code)}</b> is not in your products yet.${staff ? ' Ask the owner or manager to add it.' : ' Add it once and it scans next time.'}</div>
      ${staff ? '' : `<label>Product name<input name="pname" autocomplete="off" placeholder="e.g. Colgate 100 g"></label>
      <label>Selling price (₹)<input name="price" inputmode="decimal" autocomplete="off" placeholder="0"></label>
      <div class="hna-err" hidden></div>
      <button class="hna-btn" type="submit">Save and add to bill</button>
      <button class="hna-btn2" type="button" data-link>Link to an existing product</button>`}
      <button class="hna-link" type="button" data-skip>Skip this item</button>
    </form>`;
    el.appendChild(box);
    const done = () => { box.remove(); paused = false; lastCode = code; lastSeen = Date.now(); };
    const refresh = () => { window.__hnProdsVer++; window.__hnBcIdx = null; SERVICES = Store.list('prods'); }; // eslint-disable-line no-global-assign
    on(box, '[data-skip]', done);
    box.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (staff) return;
      const name = box.querySelector('[name=pname]').value.trim();
      const price = Number(box.querySelector('[name=price]').value.replace(/,/g, ''));
      const err = box.querySelector('.hna-err');
      if (!name || !(price > 0)) { err.hidden = false; err.textContent = !name ? 'Enter the product name.' : 'Enter a price above 0.'; return; }
      const p = Store.add('prods', { name, sp: price, price, cp: null, stock: 0, unit: 'pc', min: 0, emoji: '📦', cat: '', barcode: window.hnBarcodeNorm(code), tracksStock: false, value: 0, active: true, status: 'ok' });
      refresh(); done(); add(p);
    });
    on(box, '[data-link]', () => {
      const form = box.querySelector('form');
      form.innerHTML = `<h1>Link barcode</h1><div class="hna-muted">Choose the product that has <b>${esc(code)}</b>.</div>
        <input name="q" placeholder="Search products" autocomplete="off" aria-label="Search products"><div data-list></div>
        <button class="hna-link" type="button" data-skip>Cancel</button>`;
      const list = form.querySelector('[data-list]');
      const show = (q) => {
        const found = (Store.list('prods') || []).filter((p) => p && !p._deleted && !p.deletedAt && p.active !== false && String(p.name || '').toLowerCase().includes(q.toLowerCase())).slice(0, 30);
        list.innerHTML = found.map((p, i) => `<button class="hna-btn2 hna-row" type="button" data-i="${i}" style="width:100%;margin-bottom:8px"><span style="text-align:left">${esc(p.name)}${p.barcode ? '<br><small class="hna-muted">Replaces its old barcode</small>' : ''}</span><b>${rupees(p.sp || p.price)}</b></button>`).join('') || '<div class="hna-muted">No product found.</div>';
        on(list, '[data-i]', (n) => {
          const p = found[+n.dataset.i];
          Store.update('prods', p.id, { barcode: window.hnBarcodeNorm(code) });
          refresh(); done(); add(Store.get('prods', p.id));
        });
      };
      form.querySelector('[name=q]').addEventListener('input', (e) => show(e.target.value));
      on(form, '[data-skip]', done);
      show('');
    });
  }

  function seen(raw) {
    const code = window.hnBarcodeNorm(raw);
    if (code.length < 6) return;
    const now = Date.now();
    // Holding one pack in front of the camera must not add it again and again.
    const same = code === lastCode && now - lastSeen < 1500;
    lastCode = code; lastSeen = now;
    if (same) return;
    const p = findProduct(code);
    if (p) add(p); else unknown(code);
  }

  const frame = document.createElement('canvas');
  async function loop() {
    if (!live) return;
    if (!paused && !document.hidden && video.videoWidth) {
      const w = video.videoWidth, h = video.videoHeight;
      const scale = Math.min(1, 960 / Math.max(w, h));
      frame.width = Math.round(w * scale); frame.height = Math.round(h * scale);
      const c = frame.getContext('2d', { willReadFrequently: true });
      c.drawImage(video, 0, 0, frame.width, frame.height);
      try {
        const found = await readBarcodes(c.getImageData(0, 0, frame.width, frame.height), { formats: FORMATS, maxNumberOfSymbols: 1 });
        if (live && !paused && found[0] && found[0].isValid) seen(found[0].text);
      } catch (e) {
        console.warn('[app] barcode reader', e);
        hint.textContent = 'The barcode reader could not start. Close and try again.';
      }
    }
    setTimeout(loop, 120);
  }

  on(el, '[data-close]', () => close());
  on(el, '[data-done]', () => closeAll(() => App.checkout()));
  renderLines();
  navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } })
    .then((s) => {
      if (!live) return s.getTracks().forEach((t) => t.stop());
      stream = s; video.srcObject = s; loop();
    })
    .catch((e) => {
      console.warn('[app] camera', e);
      hint.textContent = /NotAllowed|Permission/i.test(e.name + e.message)
        ? 'Camera is blocked. Allow it in phone Settings › Apps › HisaabNow › Permissions.'
        : 'The camera could not start. Close other camera apps and try again.';
    });
}

// ---- Printer ----
const KEY = 'hn_app_printer';
const prefs = () => { try { return Object.assign({ paper: 58, auto: false }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { paper: 58, auto: false }; } };
const savePrefs = (p) => localStorage.setItem(KEY, JSON.stringify(Object.assign(prefs(), p)));
const why = (e) => {
  const m = String((e && e.message) || e);
  if (/bt_off/.test(m)) return 'Bluetooth is off. Switch it on and try again.';
  if (/bt_permission/.test(m)) return 'Allow "Nearby devices" for HisaabNow in phone Settings, then try again.';
  if (/bt_none/.test(m)) return 'This device has no Bluetooth.';
  return 'Could not reach the printer. Check that it is switched on and close by.';
};

const loadImage = (src) => new Promise((resolve) => {
  if (!src) return resolve(null);
  const i = new Image();
  i.onload = () => resolve(i);
  i.onerror = () => resolve(null);
  i.src = src;
});
async function receiptCanvas(bill, paper) {
  const S = window.S || {};
  const m = billModel(bill, S);
  let logo = '';
  try { logo = (S.profileMeta && S.profileMeta.logoDataUrl) || localStorage.getItem('hn_shop_logo') || ''; } catch (e) {}
  let qr = '';
  try {
    const upi = String(S.upiId || localStorage.getItem('kupi') || '').trim();
    if (upi.indexOf('@') > 0 && window.qrcode && (!App._receiptBillQrOn || App._receiptBillQrOn())) {
      const code = window.qrcode(0, 'M');
      code.addData(`upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(m.shop)}&cu=INR&am=${m.total}&tn=${encodeURIComponent('Bill ' + m.number)}`);
      code.make();
      qr = code.createDataURL(6, 0);
    }
  } catch (e) { console.warn('[app] receipt QR', e); }
  return drawReceipt(m, paper, { logo: await loadImage(logo), qr: await loadImage(qr) });
}

let printing = false;
async function printBill(bill) {
  const p = prefs();
  if (!p.address) return openPrinter();
  if (printing) return;
  printing = true;
  try {
    await HN.btPrint({ address: p.address, data: toBase64(escpos(await receiptCanvas(bill, p.paper))) });
    toast('✓ Sent to printer');
  } catch (e) { toast(why(e)); } finally { printing = false; }
}

const TEST_BILL = () => ({ billNumber: 'TEST', t: Date.now(), mode: 'cash', total: 99.5, items: [{ name: 'Test item / जाँच', qty: 1, price: 99.5 }] });

function openPrinter(onChange) {
  let devices = null, error = '', connected = '', busy = '';
  const el = screen('', '<div class="hna-pad"></div>', () => { document.removeEventListener('visibilitychange', back); if (onChange) setTimeout(onChange, 0); });
  const pad = el.firstElementChild;
  const back = () => { if (!document.hidden) search(); }; // returning from Bluetooth settings

  function render() {
    const p = prefs();
    const list = (devices || []).slice().sort((a, b) => (b.address === p.address) - (a.address === p.address) || b.printer - a.printer || a.name.localeCompare(b.name));
    pad.innerHTML = `<div class="hna-row"><h1>Bill printer</h1><button class="hna-link" data-close>Close</button></div>
      <div class="hna-muted">Switch the printer on and keep Bluetooth on.</div>
      ${error ? `<div class="hna-err">${esc(error)}</div>` : ''}
      ${devices === null && !error ? '<div class="hna-muted">Looking for printers…</div>' : ''}
      ${list.map((d) => `<div class="hna-card hna-row" style="padding:12px 16px;${d.address === p.address ? 'border:2px solid #000' : ''}">
          <div><div style="font-weight:700">${esc(d.name)}</div>${d.address === p.address ? `<div style="font-size:13px;color:${connected === d.address ? '#046B39' : '#545454'}">${connected === d.address ? 'Connected' : 'Selected'}</div>` : ''}</div>
          ${connected === d.address && d.address === p.address ? '<b>✓</b>' : `<button class="hna-btn2" data-connect="${esc(d.address)}" ${busy ? 'disabled' : ''}>${busy === d.address ? 'Connecting…' : 'Connect'}</button>`}
        </div>`).join('')}
      ${devices ? `<div class="hna-muted">${list.length ? 'Printer not listed?' : 'No paired device found.'} Pair it once in your phone's Bluetooth settings (PIN is often 0000 or 1234).</div>
        <button class="hna-btn2" data-settings>Open Bluetooth settings</button>` : ''}
      <div style="font-size:13px;font-weight:700;margin-top:8px">Paper size</div>
      <div style="display:flex;gap:8px">${[58, 80].map((w) => `<button class="${p.paper === w ? 'hna-btn' : 'hna-btn2'}" style="flex:1" aria-pressed="${p.paper === w}" data-paper="${w}">${w} mm</button>`).join('')}</div>
      <label class="hna-card hna-row" style="min-height:52px;padding:0 16px;font-size:15px">Print automatically after each bill<input type="checkbox" data-auto ${p.auto ? 'checked' : ''} style="width:22px;height:22px;flex-shrink:0;accent-color:#000"></label>
      <div class="hna-gap"></div>
      <button class="hna-btn" data-test ${p.address && !busy ? '' : 'disabled'}>Print test slip</button>
      <button class="hna-btn2" data-search>Search again</button>`;
    on(pad, '[data-close]', () => close());
    on(pad, '[data-search]', () => search());
    on(pad, '[data-settings]', () => HN.btSettings().catch(() => {}));
    on(pad, '[data-paper]', (n) => { savePrefs({ paper: +n.dataset.paper }); render(); });
    on(pad, '[data-connect]', (n) => connect(n.dataset.connect));
    on(pad, '[data-test]', () => printBill(TEST_BILL()));
    pad.querySelector('[data-auto]').addEventListener('change', (e) => savePrefs({ auto: e.target.checked }));
  }
  async function connect(address) {
    busy = address; error = ''; render();
    try {
      await HN.btPrint({ address, data: '' });
      savePrefs({ address, name: (devices.find((d) => d.address === address) || {}).name });
      connected = address;
    } catch (e) { error = why(e); }
    busy = ''; render();
  }
  async function search() {
    devices = null; error = ''; render();
    try { devices = (await HN.btList()).devices || []; } catch (e) { error = why(e); }
    render();
  }
  document.addEventListener('visibilitychange', back);
  search();
}

// ---- Bill saved ----
function billSaved(bill) {
  const el = screen('', `<div class="hna-pad">
      <h1>Bill saved · ${rupees(bill.total)}</h1>
      <div class="hna-card hna-receipt"></div>
      <div class="hna-card hna-row" style="padding:4px 14px;font-size:13px"><span data-status></span><button class="hna-link" data-printer style="color:#000;text-decoration:underline"></button></div>
      <div class="hna-gap"></div>
      <button class="hna-btn" data-print>Print bill</button>
      <button class="hna-btn2" data-wa>Send on WhatsApp</button>
      <button class="hna-link" data-new>New bill</button>
    </div>`);
  const preview = async () => {
    const p = prefs();
    el.querySelector('[data-status]').innerHTML = p.address ? `<b style="color:#046B39">●</b> ${esc(p.name || 'Printer')} · ${p.paper} mm` : 'No printer set up';
    el.querySelector('[data-printer]').textContent = p.address ? 'Change' : 'Set up';
    el.querySelector('.hna-receipt').replaceChildren(await receiptCanvas(bill, p.paper));
  };
  on(el, '[data-printer]', () => openPrinter(preview));
  on(el, '[data-print]', () => printBill(bill));
  on(el, '[data-wa]', () => {
    if (window.HNRoyalBill && window.HNRoyalBill.offerSend) closeAll(() => window.HNRoyalBill.offerSend(bill));
    else window.open(App.waUrlForBill(bill), '_blank');
  });
  on(el, '[data-new]', () => closeAll(() => App.nav('addsale')));
  preview().then(() => {
    // Tablets use the desktop layout, which may already be printing this bill on its own.
    const desktopAuto = document.documentElement.getAttribute('data-shell') === 'desktop' && App._receiptAutoPrintOn && App._receiptAutoPrintOn();
    if (prefs().auto && prefs().address && !desktopAuto) printBill(bill);
  });
}

// Bills printed from the app's other screens go to the chosen Bluetooth printer too.
const systemPrint = App.printReceipt80;
if (systemPrint) {
  App.printReceipt80 = function (bill) {
    if (bill && prefs().address) return printBill(bill);
    return systemPrint.apply(this, arguments);
  };
}

// ---- Scan buttons on the billing screens ----
const ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10.500 8v8M14 8v8M17 8v8"/></svg>';
function placeButtons() {
  const salon = !!(window.hnIsSalon && window.hnIsSalon());
  const spots = [
    ['hn-scan-btn', document.getElementById('addsale-mic-btn'), 'icon-btn'],
    ['hn-scan-btn-wide', document.querySelector('#hnd-pos-search-input') && document.querySelector('#hnd-pos-search-input').parentElement, 'hna-btn2'],
  ];
  for (const [id, next, cls] of spots) {
    let b = document.getElementById(id);
    if (!b && next) {
      b = document.createElement('button');
      b.id = id; b.type = 'button'; b.className = cls; b.innerHTML = ICON;
      b.setAttribute('aria-label', 'Scan barcode with camera');
      b.addEventListener('click', openScanner);
      next.parentElement.insertBefore(b, next);
    }
    if (b) b.style.display = salon ? 'none' : '';
  }
}
placeButtons();
setInterval(placeButtons, 1000);

window.HNAppUI = { billSaved, openScanner, openPrinter };

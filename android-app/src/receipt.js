// Draws a bill as a black-and-white picture and turns it into printer (ESC/POS) bytes.
// A picture prints ₹, Hindi, the shop logo and the UPI QR on any printer, which text mode cannot.
export const DOTS = { 58: 384, 80: 576 };

const money = (x) => {
  const n = Math.round((+x || 0) * 100) / 100;
  return n.toLocaleString('en-IN', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
};

export function billModel(bill, S = {}) {
  const items = (bill.items || []).map((it) => {
    const qty = +it.qty || 1;
    const price = +(it.price != null ? it.price : it.sp) || 0;
    return { name: it.name || it.n || 'Item', qty, price, total: it.total != null ? +it.total : price * qty };
  });
  const sum = items.reduce((a, i) => a + i.total, 0);
  let mode = String(bill.mode || bill.pt || 'cash').toUpperCase();
  if (mode === 'CREDIT') mode = 'UDHAAR';
  return {
    shop: S.store || S.shopName || 'My Shop',
    address: String(S.shopAddress || '').trim(),
    phone: String(S.shopPhone || S.phone || S.mobile || '').trim(),
    gstin: S.gstEnabled ? String(S.gstin || '').trim() : '',
    number: bill.billNumber || bill.billNo || 'B-' + String(bill.id || '').slice(-4),
    when: new Date(bill.t || Date.now()).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }),
    customer: bill.cn && bill.cn !== 'Walk-in' ? bill.cn : '',
    items,
    subtotal: bill.subtotal != null ? +bill.subtotal : sum,
    discount: +bill.discount || 0,
    gst: +bill.gstAmt || 0,
    gstRate: +bill.gstRate || 0,
    total: +bill.total || +bill.amt || sum,
    mode,
  };
}

/** Lays the receipt out on a canvas exactly as wide as the print head. `extras` may hold logo and qr images. */
export function drawReceipt(m, paper, extras = {}) {
  const W = DOTS[paper] || DOTS[58];
  const ops = [];
  let y = 8;
  const ctx = document.createElement('canvas').getContext('2d');
  const font = (size, bold) => `${bold ? 700 : 500} ${size}px 'Noto Sans', 'Noto Sans Devanagari', Roboto, sans-serif`;
  function wrap(text, f, width) {
    ctx.font = f;
    const lines = [];
    let line = '';
    for (const word of String(text).split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= width) { line = next; continue; }
      if (line) lines.push(line);
      line = '';
      for (const ch of word) { // a single word longer than the paper
        if (ctx.measureText(line + ch).width > width) { lines.push(line); line = ''; }
        line += ch;
      }
    }
    if (line) lines.push(line);
    return lines;
  }
  const put = (text, x, f, align, atY) => ops.push((c) => { c.font = f; c.textAlign = align; c.fillText(text, x, atY); });
  const center = (text, size = 22, bold = false) => {
    for (const line of wrap(text, font(size, bold), W)) { put(line, W / 2, font(size, bold), 'center', y); y += Math.round(size * 1.35); }
  };
  const row = (left, right, size = 22, bold = false) => {
    const f = font(size, bold);
    ctx.font = f;
    const room = W - ctx.measureText(right).width - 16;
    put(right, W, f, 'right', y);
    for (const line of wrap(left, f, room)) { put(line, 0, f, 'left', y); y += Math.round(size * 1.35); }
  };
  const rule = (solid) => {
    const at = y + 6;
    ops.push((c) => { for (let x = 0; x < W; x += solid ? W : 14) c.fillRect(x, at, solid ? W : 8, 2); });
    y += 16;
  };
  const image = (img, width) => {
    const h = Math.round((img.height * width) / img.width);
    const at = y;
    ops.push((c) => c.drawImage(img, Math.round((W - width) / 2), at, width, h));
    y += h + 8;
  };

  if (extras.logo && extras.logo.width) image(extras.logo, Math.min(200, Math.round((extras.logo.width * 110) / extras.logo.height)));
  center(m.shop.toUpperCase(), 30, true);
  if (m.address) center(m.address, 20);
  if (m.phone) center('Ph: ' + m.phone, 20);
  if (m.gstin) center('GSTIN: ' + m.gstin, 20, true);
  rule();
  row('Bill ' + m.number, '', 22, true);
  row(m.when, '', 20);
  if (m.customer) row('Customer: ' + m.customer, '', 20);
  rule();
  for (const i of m.items) {
    row(i.name, money(i.total), 23, true);
    row(`${Math.round(i.qty * 1000) / 1000} x ${money(i.price)}`, '', 19);
  }
  rule();
  if (m.discount > 0 || m.gst > 0) row('Subtotal', money(m.subtotal));
  if (m.discount > 0) row('Discount', '-' + money(m.discount));
  if (m.gst > 0) row(`GST ${Math.round(m.gstRate * 100) / 100}%`, money(m.gst));
  row('TOTAL', '₹' + money(m.total), 30, true);
  rule(true);
  center('PAID VIA ' + m.mode, 20, true);
  if (extras.qr && extras.qr.width) {
    y += 10;
    image(extras.qr, 240);
    center('Scan & Pay ₹' + money(m.total), 20, true);
  }
  y += 8;
  center('Thank you! Visit again', 22, true);
  center('Powered by HisaabNow', 18);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = y + 8;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#000';
  c.textBaseline = 'top';
  ops.forEach((op) => op(c));
  return canvas;
}

/** ESC/POS: reset, the picture in narrow strips (small printer buffers), feed, cut. */
export function escpos(canvas) {
  const { width, height } = canvas;
  const px = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const bytesPerRow = Math.ceil(width / 8);
  const out = [0x1b, 0x40];
  for (let top = 0; top < height; top += 128) {
    const rows = Math.min(128, height - top);
    out.push(0x1d, 0x76, 0x30, 0x00, bytesPerRow & 255, bytesPerRow >> 8, rows & 255, rows >> 8);
    for (let y = top; y < top + rows; y++) {
      for (let b = 0; b < bytesPerRow; b++) {
        let v = 0;
        for (let bit = 0; bit < 8; bit++) {
          const x = b * 8 + bit;
          if (x >= width) break;
          const i = (y * width + x) * 4;
          if (px[i + 3] > 127 && px[i] * 0.299 + px[i + 1] * 0.587 + px[i + 2] * 0.114 < 160) v |= 0x80 >> bit;
        }
        out.push(v);
      }
    }
  }
  out.push(0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00);
  return Uint8Array.from(out);
}

export function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

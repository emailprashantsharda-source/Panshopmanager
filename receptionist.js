/* HisaabNow WhatsApp AI Receptionist — Phase 1 shell.
 * Hidden unless preview is on: open the app with ?rx=1 (?rx=0 turns it off).
 * Reads existing shop data only. Writes nothing and calls no server yet. */
(function () {
  'use strict';
  if (window.HNReceptionist) return;
  var KEY = 'hn_rx_preview';
  var on = false;
  try {
    var q = new URLSearchParams(location.search).get('rx');
    if (q === '1') localStorage.setItem(KEY, '1');
    if (q === '0') localStorage.removeItem(KEY);
    on = localStorage.getItem(KEY) === '1';
  } catch (e) {}

  /* Provisional prices: to be decided. Change them here only. */
  var PLANS = [
    { name: 'Starter', price: 499, features: 'Basic AI receptionist · FAQ replies · Lead capture' },
    { name: 'Growth', price: 999, features: 'Appointment booking · CRM · Reminders · Analytics' },
    { name: 'Business Pro', price: 1999, features: 'Advanced automation and analytics · Multi-staff · Multi-branch' }
  ];
  var TABS = ['Overview', 'Chats', 'Bookings', 'Knowledge', 'Automations', 'Analytics', 'Settings'];
  var tab = 'Overview';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function list(coll) {
    try { return ((window.Store && Store.list(coll)) || []).filter(function (r) { return r && !r._deleted; }); }
    catch (e) { return []; }
  }
  function card(html) { return '<div class="rx-card">' + html + '</div>'; }
  function empty(title, text) { return card('<b>' + title + '</b><p>' + text + '</p>'); }
  function waBookings() {
    return list('appts').filter(function (a) { return a.source === 'whatsapp' && a.status !== 'cancelled'; });
  }
  function services() {
    return list('prods').filter(function (p) { return p.active !== false && String(p.cat || p.category || '') !== 'Retail'; });
  }

  var VIEWS = {
    Overview: function () {
      return card('<b>' + waBookings().length + '</b><p>Appointments booked on WhatsApp</p>') +
        empty('No conversations yet', 'Figures appear after your WhatsApp number is connected.');
    },
    Chats: function () { return empty('No chats yet', 'Customer messages will show here once WhatsApp is connected.'); },
    Bookings: function () {
      var b = waBookings();
      if (!b.length) return empty('No WhatsApp bookings yet', 'Bookings made by the AI will also appear in Appointments.');
      return b.map(function (a) {
        return card('<b>' + esc(a.svc) + '</b><p>' + esc(a.date) + ' · ' + esc(a.time) + ' · ' + esc(a.name) + '</p>');
      }).join('');
    },
    Knowledge: function () {
      var s = services();
      if (!s.length) return empty('No services found', 'Add services in HisaabNow and they will show here.');
      return '<p class="rx-note">From your HisaabNow shop. Edit them in Services.</p>' + s.map(function (p) {
        var price = Number(p.price);
        return card('<div class="rx-row"><b>' + esc(p.name) + '</b><b>' + (price > 0 ? '₹' + price.toLocaleString('en-IN') : 'No price') + '</b></div>');
      }).join('');
    },
    Automations: function () { return empty('Reminders and follow-ups', 'Not available yet.'); },
    Analytics: function () { return empty('No data yet', 'Analytics use real conversations and bookings only.'); },
    Settings: function () {
      return card('<div class="rx-row"><b>WhatsApp</b><span class="rx-pill">Not connected</span></div><p>Connecting a number is being built next.</p>') +
        PLANS.map(function (p) {
          return card('<div class="rx-row"><b>' + p.name + '</b><b>₹' + p.price.toLocaleString('en-IN') + ' / month</b></div><p>' + p.features + '</p>');
        }).join('') +
        '<p class="rx-note">Provisional prices. Meta message charges are extra.</p>';
    }
  };

  function render() {
    var el = document.getElementById('rx-ov');
    if (!el) return;
    el.querySelector('.rx-tabs').innerHTML = TABS.map(function (t) {
      return '<button type="button" data-tab="' + t + '"' + (t === tab ? ' class="on"' : '') + '>' + t + '</button>';
    }).join('');
    el.querySelector('.rx-body').innerHTML = VIEWS[tab]();
  }
  function close() { var el = document.getElementById('rx-ov'); if (el) el.remove(); }
  function open() {
    close();
    if (!ready()) return;
    tab = 'Overview';
    var el = document.createElement('div');
    el.id = 'rx-ov';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'WhatsApp AI Receptionist');
    el.innerHTML = '<div class="rx-wrap"><div class="rx-row"><h1>AI Receptionist</h1><button type="button" data-close>Close</button></div><div class="rx-tabs"></div><div class="rx-body"></div></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return close();
      if (b.dataset.tab) { tab = b.dataset.tab; render(); }
    });
    document.body.appendChild(el);
    render();
  }

  function mount() {
    var css = document.createElement('style');
    css.textContent =
      '#rx-open{position:fixed;right:14px;bottom:96px;z-index:9000;background:#D4A72C;color:#111;border:0;border-radius:24px;padding:12px 16px;font:700 14px system-ui,sans-serif;cursor:pointer}' +
      '#rx-ov{position:fixed;inset:0;z-index:9001;overflow:auto;background:#FBF7EE;color:#111;font:14px/1.45 system-ui,sans-serif}' +
      '#rx-ov .rx-wrap{max-width:720px;margin:0 auto;padding:16px;display:flex;flex-direction:column;gap:10px}' +
      '#rx-ov h1{font-size:20px;margin:0}#rx-ov p{margin:4px 0 0;color:#5c5648}' +
      '#rx-ov button{font:700 13px system-ui,sans-serif;border:0;background:transparent;color:#111;padding:10px 12px;border-radius:10px;cursor:pointer}' +
      '#rx-ov .rx-tabs{display:flex;gap:4px;overflow-x:auto}#rx-ov .rx-tabs button.on{background:#111;color:#fff}' +
      '#rx-ov .rx-body{display:flex;flex-direction:column;gap:10px}' +
      '#rx-ov .rx-card{background:#fff;border:1px solid #e8dfc8;border-radius:14px;padding:12px}' +
      '#rx-ov .rx-row{display:flex;justify-content:space-between;align-items:center;gap:10px}' +
      '#rx-ov .rx-pill{background:#eeeae0;border-radius:20px;padding:4px 10px;font-weight:700;font-size:12px}';
    document.head.appendChild(css);
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'rx-open';
    b.textContent = 'AI Receptionist';
    b.addEventListener('click', open);
    document.body.appendChild(b);
    var sync = function () { b.style.display = ready() ? '' : 'none'; };
    sync();
    setInterval(sync, 1000);
  }

  /* Only for a shop that has finished signing in and setup. */
  function ready() {
    if (!window.hnIsSalon || !window.hnIsSalon()) return false; // salon shops only
    var shop = null;
    try { shop = window.MShop && MShop.getActive && MShop.getActive(); } catch (e) {}
    return !!shop && !['login-screen', 'pg-onboarding', 'hnd-onb'].some(function (id) {
      var el = document.getElementById(id);
      return !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    });
  }

  window.HNReceptionist = { open: open, close: close, plans: PLANS };
  if (on) mount();
})();

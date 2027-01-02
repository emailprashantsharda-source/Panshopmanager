/* HisaabNow WhatsApp AI Receptionist — Phase 1 shell.
 * Hidden unless preview is on: open the app with ?rx=1 (?rx=0 turns it off).
 * Settings connects the salon's WhatsApp number through the rxWhatsApp server function. */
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

  /* ── Connect WhatsApp ─────────────────────────────────────────────── */
  var wa = { state: 'idle', signup: null, connection: null, step: '', existing: true, error: '', busy: false };

  function shopRec() {
    try { return (window.MShop && MShop.getActive && MShop.getActive()) || null; } catch (e) { return null; }
  }
  function call(action, extra) {
    if (!window.kfCallable || !window.kfFunctions) return Promise.reject(new Error('The app is still loading. Please try again.'));
    var data = { action: action, shopId: (shopRec() || {}).shopId };
    for (var k in extra || {}) data[k] = extra[k];
    return window.kfCallable(window.kfFunctions, 'rxWhatsApp')(data).then(function (r) { return r.data; });
  }
  function apply(r) { wa.signup = r.signup; wa.connection = r.connection; wa.state = 'ready'; }
  function load() {
    var id = (shopRec() || {}).shopId;
    wa = { state: 'loading', shopId: id, signup: null, connection: null, step: '', existing: true, error: '', busy: false };
    call('status').then(function (r) { if (wa.shopId !== id) return; apply(r); render(); },
      function () { if (wa.shopId !== id) return; wa.state = 'unavailable'; render(); });
  }
  function run(action, extra) {
    if (wa.busy) return;
    wa.busy = true; wa.error = ''; render();
    call(action, extra).then(function (r) { wa.busy = false; wa.step = ''; apply(r); render(); },
      function (e) {
        wa.busy = false; wa.error = e.message || 'Please try again.';
        if (action === 'connect') wa.step = 'failed';
        render();
      });
  }

  function loadSdk() {
    if (window.FB) return;
    window.fbAsyncInit = function () {
      window.FB.init({ appId: wa.signup.appId, autoLogAppEvents: true, xfbml: false, version: wa.signup.graphVersion });
      render();
    };
    if (document.getElementById('rx-fbsdk')) return;
    var sc = document.createElement('script');
    sc.id = 'rx-fbsdk'; sc.async = true; sc.defer = true; sc.crossOrigin = 'anonymous';
    sc.src = 'https://connect.facebook.net/en_US/sdk.js';
    sc.onerror = function () { sc.remove(); wa.error = 'Could not load Facebook. Check your internet and try again.'; wa.step = 'failed'; render(); };
    document.body.appendChild(sc);
  }

  /* Must run straight from the tap, or phones block the popup. */
  function facebook() {
    if (!window.FB || wa.busy) return;
    var ids = {}, code = null, done = false;
    function finish() {
      if (done || !code) return;
      done = true;
      window.removeEventListener('message', onMsg);
      wa.busy = false;
      run('connect', { code: code, wabaId: ids.waba, phoneNumberId: ids.phone, coex: wa.existing, pageUrl: location.href.split('#')[0] });
    }
    function stop(message) {
      done = true; window.removeEventListener('message', onMsg);
      wa.busy = false; wa.error = message; wa.step = 'failed'; render();
    }
    function onMsg(e) {
      var host = '';
      try { host = new URL(e.origin).hostname; } catch (x) {}
      if (!/(^|\.)facebook\.com$/.test(host)) return;
      var d;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d || d.type !== 'WA_EMBEDDED_SIGNUP' || done) return;
      if (d.event === 'CANCEL') return stop('Setup was closed before it finished.');
      if (d.event === 'ERROR') return stop((d.data && d.data.error_message) || 'Meta reported an error during setup.');
      if (d.data && d.data.waba_id) ids = { waba: String(d.data.waba_id), phone: d.data.phone_number_id ? String(d.data.phone_number_id) : undefined };
    }
    window.addEventListener('message', onMsg);
    wa.busy = true; wa.error = ''; render();
    var extras = { version: 'v3', setup: {}, sessionInfoVersion: '3' };
    if (wa.existing) extras.featureType = 'whatsapp_business_app_onboarding';
    window.FB.login(function (res) {
      code = (res && res.authResponse && res.authResponse.code) || null;
      if (!code) { if (!done) stop('Facebook login was cancelled.'); return; }
      setTimeout(finish, 800); // the account ids can arrive just after the code
    }, { config_id: wa.signup.configId, response_type: 'code', override_default_response_type: true, extras: extras });
  }

  function err() { return wa.error ? '<p class="rx-err">' + esc(wa.error) + '</p>' : ''; }
  function gold(act, label, off) {
    return '<button type="button" class="rx-gold" data-act="' + act + '"' + (off || wa.busy ? ' disabled' : '') + '>' + label + '</button>';
  }
  function link(act, label) { return '<button type="button" class="rx-link" data-act="' + act + '">' + label + '</button>'; }
  function check(label, ok, add) { return '<div class="rx-row"><p>' + label + '</p>' + (ok ? '<b>Ready</b>' : add ? link(add, 'Add') : '<b>Add</b>') + '</div>'; }

  function whatsapp() {
    if (wa.state === 'loading' || wa.state === 'idle') return card('<p>Checking your WhatsApp connection…</p>');
    if (wa.state === 'unavailable') return card('<b>Could not check WhatsApp</b><p>Only the shop owner can manage it. Check your internet and try again.</p>' + link('reload', 'Try again'));
    var c = wa.connection;
    if (c) {
      return card('<span class="rx-pill">' + (c.live ? 'Connected · Live' : 'Connected · Test mode') + '</span><h2>' + esc(c.displayNumber) + '</h2><p>' +
          (c.live ? 'The receptionist replies to all customers.' : 'Only your test phone gets receptionist replies. Other customers get no automatic reply.') + '</p>') +
        card('<b>Your test phone</b><input id="rx-phone" type="tel" inputmode="numeric" maxlength="14" placeholder="10-digit mobile number" value="' + esc(c.testPhone) + '">' +
          '<p>Send <b>hi</b> from this phone to the salon number and book a slot.</p><button type="button" class="rx-outline" data-act="testPhone">Save test phone</button>') +
        card('<b>Reminders and offers</b><p>Add a payment method with Meta first. Meta charges you for these messages.</p>' +
          '<a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener">Add payment method</a>') +
        err() + (c.live ? '' : gold('goLive', 'Turn on for all customers', !c.testPhone)) + link('disconnect', 'Disconnect WhatsApp');
    }
    if (wa.step === 'failed') {
      return card('<span class="rx-pill">Not connected</span><h2>We could not finish the connection</h2>' + err() +
        '<p>Your shop records were not changed.</p>' + gold('choose', 'Try again') +
        '<a href="https://wa.me/919289792666" target="_blank" rel="noopener">Get help</a>');
    }
    if (wa.step === 'choose') {
      var opt = function (v, title, text) {
        return '<label class="rx-card rx-opt"><input type="radio" name="rx-num" value="' + v + '"' + ((v === 'old') === wa.existing ? ' checked' : '') + '><span><b>' + title + '</b><p>' + text + '</p></span></label>';
      };
      return '<b>Which number will customers message?</b>' +
        opt('old', 'My WhatsApp Business app number', 'Keep chatting from your phone. When you reply to a customer, the receptionist stays quiet in that chat for 12 hours.') +
        opt('new', 'A new number', 'It must not already be on WhatsApp. It needs to receive an SMS or a call.') +
        card('<b>What happens next</b><p>Meta opens a Facebook window. It shows the name <b>PropAI</b>, our WhatsApp partner app. That is expected.</p>') +
        '<button type="button" class="rx-fb" data-act="facebook"' + (window.FB && !wa.busy ? '' : ' disabled') + '>' +
          (wa.busy ? 'Connecting…' : window.FB ? 'Continue with Facebook' : 'Loading Facebook…') + '</button>' + link('back', 'Back');
    }
    var shop = shopRec() || {};
    var ready = !!(wa.signup && wa.signup.configId);
    return card('<span class="rx-pill">Not connected</span><h2>Let customers book on WhatsApp</h2>' +
        '<p>The receptionist answers with your services and prices, and adds bookings to Appointments.</p>' +
        gold('choose', 'Connect WhatsApp', !ready) + (ready ? '' : '<p>Connecting is not switched on yet.</p>')) +
      card('<b>Before you start</b>' + check('Services added', services().length > 0) + check('Opening hours', !!shop.openingHours) +
        check('Shop address', !!shop.shopAddress, 'address') + '<p>You also need a Facebook login and the salon\'s phone with you for a code.</p>');
  }

  function act(name) {
    if (name === 'reload') { load(); return render(); }
    if (name === 'choose') { wa.step = 'choose'; wa.error = ''; loadSdk(); return render(); }
    if (name === 'address') { close(); return window.App && App.openEditShopAddress && App.openEditShopAddress(); }
    if (name === 'back') { wa.step = ''; return render(); }
    if (name === 'facebook') return facebook();
    if (name === 'testPhone') return run('testPhone', { phone: (document.getElementById('rx-phone') || {}).value });
    if (name === 'goLive' && window.confirm('Turn on replies for all customers?')) return run('goLive');
    if (name === 'disconnect' && window.confirm('Disconnect WhatsApp? The receptionist will stop replying.')) return run('disconnect');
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
      if (wa.state === 'idle' || wa.shopId !== (shopRec() || {}).shopId) load();
      return whatsapp() +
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
    wa.state = 'idle';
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
      if (b.dataset.act) act(b.dataset.act);
    });
    el.addEventListener('change', function (e) {
      if (e.target.name === 'rx-num') wa.existing = e.target.value === 'old';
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
      '#rx-ov .rx-pill{display:inline-block;background:#eeeae0;border-radius:20px;padding:4px 10px;font-weight:700;font-size:12px}' +
      '#rx-ov h2{font-size:17px;margin:8px 0 0}#rx-ov button:disabled{opacity:.5}#rx-ov a{display:inline-block;color:#6b5310;margin-top:8px}' +
      '#rx-ov button.rx-gold{display:block;width:100%;background:#D4A72C;margin-top:10px;padding:14px}' +
      '#rx-ov button.rx-fb{background:#1459c9;color:#fff;padding:14px}#rx-ov button.rx-outline{display:block;width:100%;border:1px solid #111;margin-top:8px}' +
      '#rx-ov button.rx-link{text-decoration:underline;color:#6b5310}' +
      '#rx-ov input[type=tel]{box-sizing:border-box;width:100%;padding:12px;margin-top:8px;border:1px solid #d8cfb5;border-radius:10px;font-size:16px}' +
      '#rx-ov .rx-opt{display:flex;gap:10px;cursor:pointer}#rx-ov .rx-err{color:#9b1c1c}';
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

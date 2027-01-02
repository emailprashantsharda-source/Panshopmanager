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
  function apply(r) {
    if ('connection' in r) { wa.signup = r.signup; wa.connection = r.connection; }
    if (r.billing) wa.billing = r.billing;
    wa.state = 'ready';
  }
  function load() {
    var id = (shopRec() || {}).shopId;
    wa = { state: 'loading', shopId: id, signup: null, connection: null, step: '', existing: true, error: '', busy: false };
    call('status').then(function (r) { if (wa.shopId !== id) return; apply(r); if (wa.connection) readyMessages(); render(); },
      function () { if (wa.shopId !== id) return; wa.state = 'unavailable'; render(); });
  }
  function run(action, extra) {
    if (wa.busy) return;
    wa.busy = true; wa.error = ''; render();
    call(action, extra).then(function (r) {
      wa.busy = false; wa.step = ''; apply(r);
      if (action === 'connect' && wa.connection) { wa.welcome = true; au.data = null; au.setup = false; readyMessages(); }
      render();
    },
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

  /* ── Chats and knowledge ──────────────────────────────────────────── */
  var ib, kn, au, tp;
  function reset() {
    var id = (shopRec() || {}).shopId;
    ib = { shopId: id, chats: null, filter: 'all', phone: null, thread: null, draft: '', error: '', busy: false, loading: false, q: '', note: '', details: null, detailsError: '', detailsBusy: false, side: false };
    kn = { shopId: id, data: null, edit: null, error: '', busy: false, loading: false };
    au = { shopId: id, data: null, error: '', busy: false, loading: false, dues: null, duesError: '', duesAsked: false, setup: false, see: '', why: '' };
    tp = { shopId: id, data: null, error: '', note: '', busy: false, loading: false, view: '', filter: 'all', q: '', id: '', key: '', form: null };
  }
    function refresh() {
    var box = ib, phone = box.phone;
    if (isWide() && tab === 'Chats') return refreshWide();
    if (box.busy || box.loading) return;
    box.loading = true;
    call(phone ? 'thread' : 'chats', phone ? { phone: phone } : null).then(function (r) {
      box.loading = false;
      if (box !== ib) return;
      if (box.phone !== phone) return refresh();
      var next = phone ? r : r.chats, prev = phone ? box.thread : box.chats, before = prev && JSON.stringify(prev);
      if (phone) box.thread = r; else box.chats = r.chats;
      var failed = box.error && !box.thread && !box.chats;
      if (JSON.stringify(next) !== before || failed) { box.error = ''; var old = before && JSON.parse(before);
        render(!!phone && (!old || old.messages.length !== next.messages.length)); }
    }, function (e) {
      box.loading = false;
      if (box !== ib) return;
      var shown = phone ? box.thread : box.chats;
      box.error = e.message || 'Please try again.';
      if (!shown) render();
    });
  }
  /* The wide layout needs the list and the open chat together. */
  function refreshWide() {
    var box = ib, phone = box.phone;
    if (box.busy || box.loading) return;
    box.loading = true;
    Promise.all([call('chats'), phone ? call('thread', { phone: phone }) : null]).then(function (r) {
      box.loading = false;
      if (box !== ib) return;
      if (box.phone !== phone) return refresh();
      var before = JSON.stringify([box.chats, box.thread]), count = box.thread ? box.thread.messages.length : 0;
      box.chats = r[0].chats;
      if (r[1]) box.thread = r[1];
      var failed = !!box.error && !box.busy;
      if (JSON.stringify([box.chats, box.thread]) !== before || failed) { box.error = ''; render(!!r[1] && r[1].messages.length !== count); }
    }, function (e) {
      box.loading = false;
      if (box !== ib) return;
      box.error = e.message || 'Please try again.';
      if (!box.chats || (phone && !box.thread)) render();
    });
  }
  function chatAct(action, extra) {
    var box = ib;
    if (box.busy) return;
    box.busy = true; box.error = ''; render();
    var data = { phone: box.phone };
    for (var k in extra || {}) data[k] = extra[k];
    call(action, data).then(function (r) {
      box.busy = false;
      if (box !== ib || box.phone !== data.phone) return;
      box.thread = r;
      if (action === 'send') box.draft = '';
      render(true);
    }, function (e) {
      box.busy = false;
      if (box !== ib) return;
      box.error = e.message || 'Please try again.';
      render();
    });
  }
  function loadKnowledge() {
    var box = kn;
    if (box.loading) return;
    box.loading = true; box.error = '';
    call('knowledge').then(function (r) { box.loading = false; if (box !== kn) return; box.data = r; render(); },
      function (e) { box.loading = false; if (box !== kn) return; box.error = e.message || 'Please try again.'; render(); });
  }
  function saveKnowledge(patch) {
    var box = kn;
    if (box.busy) return;
    box.busy = true; box.error = ''; render();
    call('saveKnowledge', patch).then(function (r) { box.busy = false; if (box !== kn) return; box.data = r; box.edit = null; render(); },
      function (e) { box.busy = false; if (box !== kn) return; box.error = e.message || 'Please try again.'; render(); });
  }

  /* ── Automations and WhatsApp templates ───────────────────────────── */
  var STATUS = { APPROVED: ['Approved', 'rx-ai'], PENDING: ['Pending', 'rx-wait'], REJECTED: ['Rejected', 'rx-need'],
    PAUSED: ['Paused by Meta', 'rx-need'], DISABLED: ['Disabled by Meta', 'rx-need'], DRAFT: ['Draft', ''], NONE: ['Not added', ''] };
  function badge(status) {
    var x = STATUS[status] || [status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' '), 'rx-need'];
    return '<span class="rx-pill ' + x[1] + '">' + esc(x[0]) + '</span>';
  }
  var AUTOS = [['confirm', 'Booking confirmed', 'Sent when a visit is booked', 'confirmation'],
    ['remind', 'Reminder before visit', 'The day before and 2 hours before, for visits booked on WhatsApp', 'reminder'],
    ['moved', 'Booking time changed', 'Sent when you move a visit', 'rescheduled'],
    ['cancelled', 'Booking cancelled', 'Sent when a visit is cancelled', 'cancelled']];
  var PAY = ['payment', 'Payment reminder', 'Sent only when you tap Remind on a pending bill', 'payment'];
  var META_PAY = 'https://business.facebook.com/wa/manage/home/';
  function msgBadge(status) {
    var x = status === 'APPROVED' ? ['Ready', 'rx-ai'] : status === 'PENDING' ? ['Meta is checking', 'rx-wait']
      : status === 'NONE' || status === 'DRAFT' ? ['Not sent yet', 'rx-wait'] : ['Not approved', 'rx-need'];
    return '<span class="rx-pill ' + x[1] + '">' + x[0] + '</span>';
  }
  function statusOf(a) { return a[0] === 'payment' ? au.data.payment : au.data.rows[a[0]].status; }

  /* A connected salon gets the ready-made messages without doing anything. Asked once each time the app is opened. */
  function readyMessages() {
    if (au.setup) return;
    au.setup = true;
    autoCall('setup');
  }
  /* "Send to Meta again": the same words the salon has now. */
  function autoSend(key) {
    var box = au, m = box.data && box.data.messages && box.data.messages[key];
    if (!m || box.busy || box.loading) return;
    box.busy = true; box.error = '';
    call('submitTemplate', { id: key, key: key, name: m.name, header: m.header, body: m.body, footer: m.footer, button: m.button }).then(
      function () { box.busy = false; if (box !== au) return; box.data = null; autoCall('automations'); render(); },
      function (e) { box.busy = false; if (box !== au) return; box.error = e.message || 'Please try again.'; render(); });
    render();
  }

  function autoCall(action, extra) {
    var box = au;
    if (box.busy || box.loading) return;
    box[action === 'saveAutomation' ? 'busy' : 'loading'] = true; box.error = '';
    var done = function () { box.loading = false; box.busy = false; };
    call(action, extra).then(function (r) { done(); if (box !== au) return; box.data = r; render(); },
      function (e) { done(); if (box !== au) return; box.error = e.message || 'Please try again.'; render(); });
    if (action !== 'automations') render();
  }
  function duesCall(phone) {
    var box = au;
    if (box.paying) return;
    if (phone) box.paying = phone;
    box.duesError = '';
    call(phone ? 'sendPayment' : 'dues', phone ? { phone: phone } : null).then(function (r) { box.paying = ''; if (box !== au) return; box.dues = r.dues; render(); },
      function (e) { box.paying = ''; if (box !== au) return; box.duesError = e.message || 'Please try again.'; if (!box.dues) box.dues = []; render(); });
    if (phone) render();
  }
  function seeLink(key) {
    return au.data.messages ? '<button type="button" class="rx-link" data-act="autoSee" data-v="' + key + '">See message</button>' : '';
  }
  function problemCard(a) {
    var status = statusOf(a), unsent = status === 'NONE' || status === 'DRAFT', m = (au.data.messages || {})[a[3]] || {};
    var again = unsent || status === 'REJECTED';
    return '<div class="rx-card rx-need"><div class="rx-row"><b>' + a[1] + '</b>' + msgBadge(status) + '</div><p>' +
      (unsent ? 'This message has not reached Meta yet.' : status === 'REJECTED' ? 'Meta did not approve this message.' : 'Meta has stopped this message.') +
      ' Your other messages are not affected.</p>' +
      (again ? '<button type="button" class="rx-dark" data-act="autoSend" data-v="' + a[3] + '"' + (au.busy ? ' disabled' : '') + '>' +
        (au.busy ? 'Please wait…' : unsent ? 'Send to Meta' : 'Send to Meta again') + '</button>' : '') +
      (status === 'REJECTED' ? '<button type="button" class="rx-link" data-act="autoWhy" data-v="' + a[3] + '">See why</button>' +
        (au.why === a[3] ? '<p>' + esc(m.reason || 'Meta did not give a reason.') + '</p>' : '') : '') + seeLink(a[3]) + '</div>';
  }
  function duesList() {
    var d = au.data;
    return au.dues === null ? '<p>Loading pending bills…</p>' : au.dues.length ? au.dues.map(function (x) {
      return '<div class="rx-row rx-line"><span>' + esc(x.name) + ' · ' + inr(x.amount) + (x.why ? '<p>' + esc(x.why) + '</p>' : '') + '</span>' +
        (x.why ? '' : '<button type="button" class="rx-link" data-act="payRemind" data-v="' + esc(x.phone) + '"' + (au.paying || d.payment !== 'APPROVED' ? ' disabled' : '') + '>' +
          (au.paying === x.phone ? 'Sending…' : 'Remind') + '</button>') + '</div>';
    }).join('') : au.duesError ? '' : '<p>No pending bills.</p>';
  }
  function seeMessage() {
    var a = AUTOS.concat([PAY]).filter(function (x) { return x[3] === au.see; })[0], m = au.data.messages[au.see];
    var buttons = au.see === 'reminder' ? ['I will be there', 'Reschedule', 'Cancel booking'] : m.button ? [m.button] : [];
    return head(a[1], 'autoBack') + '<div class="rx-wa"><div class="rx-bub">' + (m.header ? '<b>' + esc(m.header) + '</b><br>' : '') + sampleText(m.body) +
      (m.footer ? '<small>' + esc(m.footer) + '</small>' : '') + '</div>' + buttons.map(function (b) { return '<div class="rx-key">' + esc(b) + '</div>'; }).join('') + '</div>' +
      '<p class="rx-note">Name, service, date, time and amount fill in on their own.</p>' + link('autoWording', 'Change wording (advanced)');
  }
  function automations() {
    var d = au.data;
    if (!d) {
      return au.error ? card('<b>Could not load automations</b>' + problem(au.error) + link('autoReload', 'Try again')) : card('<p>Loading…</p>');
    }
    if (au.see && d.messages) return seeMessage();
    var all = AUTOS.concat([PAY]);
    var bad = d.connected ? all.filter(function (a) { var s = statusOf(a); return s !== 'APPROVED' && s !== 'PENDING'; }) : [];
    var waiting = d.connected && all.some(function (a) { return statusOf(a) === 'PENDING'; });
    var rows = AUTOS.map(function (a) {
      if (bad.indexOf(a) >= 0) return '';
      var r = d.rows[a[0]];
      return card('<button type="button" class="rx-row rx-toggle" role="switch" aria-checked="' + r.on + '" data-act="autoToggle" data-v="' + a[0] + '"' +
        (au.busy ? ' disabled' : '') + '><span>' + a[1] + '</span><i class="rx-sw' + (r.on ? ' on' : '') + '" aria-hidden="true"></i></button>' +
        '<p>' + a[2] + '</p>' + (d.connected && r.status === 'PENDING' ? '<div class="rx-row">' + msgBadge(r.status) + '</div>' : '') + seeLink(a[3]));
    }).join('');
    var pay = card('<div class="rx-row"><b>' + PAY[1] + '</b>' + (d.connected && bad.indexOf(PAY) < 0 ? msgBadge(d.payment) : '') + '</div><p>' + PAY[2] + '</p>' +
      seeLink('payment') + duesList() + problem(au.duesError));
    return '<p class="rx-note">' + (!d.connected ? 'Messages HisaabNow sends for you.' : bad.length || waiting ? 'HisaabNow sends these for you. Turn off any you do not want.'
        : 'Your messages are ready. Turn off any you do not want.') + '</p>' +
      (d.connected ? '' : '<div class="rx-note-box">Connect your WhatsApp number in Settings. Your messages are then set up for you.</div>') +
      bad.map(problemCard).join('') + rows + pay + problem(au.error) + (waiting ? link('autoReload', 'Check with Meta again') : '') +
      '<p class="rx-note">Only to customers who have messaged you on WhatsApp. Customers who reply STOP get no more. Meta charges you about ₹0.14 for each message. ' +
      '<a href="' + META_PAY + '" target="_blank" rel="noopener">Add a payment method</a></p>';
  }

  /* Right after connecting: what is happening, and the one thing left for the owner. */
  function welcome() {
    var d = au.data;
    var list = d ? card(AUTOS.concat([PAY]).map(function (a) { return '<div class="rx-row rx-line"><span>' + a[1] + '</span>' + msgBadge(statusOf(a)) + '</div>'; }).join(''))
      : au.error ? card(problem(au.error) + link('autoReload', 'Try again')) : card('<p>Sending your messages to Meta…</p>');
    return head('WhatsApp connected', 'welcomeDone') + '<p class="rx-note">We are setting up your messages. You do not need to write anything.</p>' + list +
      '<div class="rx-note-box"><b>One step for you</b><p>Add a payment method in Meta. Meta charges you about ₹0.14 for each message.</p>' +
      '<a class="rx-dark" href="' + META_PAY + '" target="_blank" rel="noopener">Add payment in Meta</a></div>' +
      '<p class="rx-note">Your receptionist can already reply to your test phone.</p>' + gold('welcomeDone', 'Done');
  }

  function tplCall(action, extra, then) {
    var box = tp;
    if (box.busy || box.loading) return;
    box[action === 'templates' ? 'loading' : 'busy'] = true; box.error = ''; box.note = '';
    call(action, extra).then(function (r) {
      box.loading = false; box.busy = false; if (box !== tp) return;
      box.data = r; au.data = null;
      if (r.warning) box.note = r.warning;
      if (then) then(r);
      render();
    }, function (e) { box.loading = false; box.busy = false; if (box !== tp) return; box.error = e.message || 'Please try again.'; render(); });
    render();
  }
  function tplOpen(key) {
    tab = 'Settings'; tp.view = 'list'; tp.data = null; tp.filter = 'all'; tp.q = ''; tp.from = key || '';
    tplCall('templates', null, function () { if (key) tplAct(tplFind(key) ? 'tplShow' : 'tplUse', key); });
  }
  function tplLeave() { tp.view = ''; if (tp.from) { tab = 'Automations'; tp.from = ''; } render(); }
  function tplFind(id) { return ((tp.data && tp.data.templates) || []).filter(function (t) { return t.id === id; })[0]; }
  function tplLib(key) { return ((tp.data && tp.data.library) || []).filter(function (t) { return t.key === key; })[0]; }
  function tplEdit(source, id, key) {
    tp.id = id; tp.key = key; tp.error = ''; tp.note = '';
    tp.form = { name: source.name || '', header: source.header || '', body: source.body || '', footer: source.footer || '', button: source.button || '' };
    tp.view = source.status === 'REJECTED' ? 'rejected' : source.imported ? 'imported' : 'edit';
  }
  var SAMPLE = { 'Customer name': 'Priya', Service: 'Haircut', Date: 'Sat 9 Jan', Time: '4:00 PM', Amount: '450' };
  function sampleText(text) {
    return esc(text).replace(/\[([^\]]+)\]/g, function (all, w) {
      if (w === 'Salon name') return esc((shopRec() || {}).name || 'Glow Salon');
      return Object.prototype.hasOwnProperty.call(SAMPLE, w) ? SAMPLE[w] : all;
    }).replace(/\n/g, '<br>');
  }
  function preview() {
    var f = tp.form, lib = tplLib(tp.key);
    var buttons = lib && lib.fixedButtons.length ? lib.fixedButtons : f.button ? [f.button] : [];
    return '<div class="rx-wa"><div class="rx-bub">' + (f.header ? '<b>' + esc(f.header) + '</b><br>' : '') + (sampleText(f.body) || 'Your message') +
      (f.footer ? '<small>' + esc(f.footer) + '</small>' : '') + '</div>' + buttons.map(function (b) { return '<div class="rx-key">' + esc(b) + '</div>'; }).join('') + '</div>';
  }
  function input(id, label, value, max, off) {
    return '<label for="rx-t-' + id + '"><b>' + label + '</b></label><input id="rx-t-' + id + '" data-t="' + id + '" maxlength="' + max + '"' + (off ? ' readonly' : '') + ' value="' + esc(value) + '">';
  }
  function bodyBox() {
    var lib = tplLib(tp.key), words = lib ? lib.tokens : tp.data.tokens;
    return '<label for="rx-t-body"><b>Message</b></label><textarea id="rx-t-body" data-t="body" rows="4" maxlength="550">' + esc(tp.form.body) + '</textarea>' +
      '<div class="rx-chips">' + words.map(function (w) { return '<button type="button" class="rx-chip" data-act="tplWord" data-v="' + w + '">+ ' + w + '</button>'; }).join('') + '</div>';
  }
  function tplEditor() {
    var t = tplFind(tp.id), lib = tplLib(tp.key), off = tp.busy ? ' disabled' : '';
    var form = input('name', 'Template name', tp.form.name, 60, t && t.nameLocked) +
      '<div class="rx-row"><p>Category: Utility</p><p>Language: English</p></div>' +
      input('header', 'Header (optional)', tp.form.header, 60) + bodyBox() +
      input('footer', 'Footer (optional)', tp.form.footer, 60) +
      (lib && lib.fixedButtons.length ? '<p class="rx-note">Buttons: ' + lib.fixedButtons.join(', ') + '</p>' : input('button', 'Button (optional)', tp.form.button, 25));
    var status = t && t.status !== 'DRAFT' ? '<div class="rx-row">' + badge(t.status) + (t.changed ? '<p>Changes not sent to Meta yet</p>' : '') + '</div>' : '';
    var send = '<div class="rx-grid"><button type="button" class="rx-outline" data-act="tplSave"' + off + '>Save draft</button>' +
      '<button type="button" class="rx-dark" data-act="tplSubmit"' + (tp.busy || !tp.data.connected ? ' disabled' : '') + '>' + (tp.busy ? 'Please wait…' : 'Send to Meta') + '</button></div>';
    return head(t ? 'Edit template' : 'New template', 'tplList') + status + '<div class="rx-two"><div class="rx-stack">' + form + '</div><div class="rx-stack"><b>Preview</b>' +
      '<div id="rx-prev">' + preview() + '</div><p class="rx-note">Square brackets fill in from the booking.</p></div></div>' +
      (tp.note ? '<div class="rx-note-box" role="status">' + esc(tp.note) + '</div>' : '') + problem(tp.error) +
      (tp.data.connected ? '' : '<p class="rx-note">Connect your WhatsApp number to send this to Meta.</p>') + send +
      (t ? link('tplCopy', 'Duplicate') : '');
  }
  function tplRejected() {
    var t = tplFind(tp.id), off = tp.busy ? ' disabled' : '';
    return head(esc(t.title), 'tplList') + '<div class="rx-row">' + badge('REJECTED') + '</div>' +
      '<div class="rx-card rx-need"><b>Why Meta rejected it</b><p>' + esc(t.reason || 'Meta did not give a reason.') + '</p></div>' +
      bodyBox() + '<b>Preview</b><div id="rx-prev">' + preview() + '</div>' + problem(tp.error) +
      '<button type="button" class="rx-dark" data-act="tplSubmit"' + off + '>' + (tp.busy ? 'Please wait…' : 'Fix and send again') + '</button>' +
      '<button type="button" class="rx-outline" data-act="tplCopy"' + off + '>Duplicate</button>' +
      '<p class="rx-note">Your old text is kept until you send the new one.</p>';
  }
  function tplImported() {
    var t = tplFind(tp.id);
    return head(esc(t.title), 'tplList') + '<div class="rx-row">' + badge(t.status) + '</div><div id="rx-prev">' + preview() + '</div>' + problem(tp.error) +
      '<p class="rx-note">Imported from Meta. HisaabNow does not send it automatically.</p>' +
      '<button type="button" class="rx-outline" data-act="tplCopy">Duplicate</button>';
  }
  function tplRow(title, about, right, act, v) {
    return '<button type="button" class="rx-card rx-chat" data-act="' + act + '" data-v="' + esc(v) + '"><span class="rx-row"><b>' + esc(title) + '</b>' + right + '</span><span class="rx-last">' + esc(about) + '</span></button>';
  }
  function libraryRows(onlyMissing) {
    return tp.data.library.map(function (l) {
      var have = tplFind(l.key);
      if (have && onlyMissing) return '';
      return tplRow(l.title, l.about, have ? '<span class="rx-pill rx-ai">Added</span>' : '<u>Use this</u>', have ? 'tplShow' : 'tplUse', l.key);
    }).join('');
  }
  function tplRows() {
    var q = tp.q.toLowerCase();
    var rows = tp.data.templates.filter(function (t) {
      return (tp.filter === 'all' || t.status === tp.filter) && (t.title + ' ' + t.name).toLowerCase().indexOf(q) >= 0;
    });
    return rows.length ? rows.map(function (t) {
      return tplRow(t.title, t.status === 'REJECTED' ? 'Tap to see why and fix it' : 'Utility · English' + (t.status === 'PENDING' ? ' · waiting for Meta' : t.changed ? ' · changes not sent' : ''),
        badge(t.status), 'tplShow', t.id);
    }).join('') : card('<p>Nothing here.</p>');
  }
  function templatesScreen() {
    if (!tp.data) {
      return head('WhatsApp templates', 'tplClose') + (tp.error ? card('<b>Could not load templates</b>' + problem(tp.error) + link('tplReload', 'Try again')) : card('<p>Loading…</p>'));
    }
    if (tp.view === 'edit') return tplEditor();
    if (tp.view === 'rejected' && tplFind(tp.id)) return tplRejected();
    if (tp.view === 'imported' && tplFind(tp.id)) return tplImported();
    var d = tp.data, off = tp.busy ? ' disabled' : '';
    var note = (tp.note ? '<div class="rx-note-box" role="status">' + esc(tp.note) + '</div>' : '') + problem(tp.error);
    var connect = d.connected ? '' : '<div class="rx-note-box"><b>Connect your WhatsApp number first</b><p>You can look at ready-made messages and save drafts. Nothing goes to Meta until you connect.</p>' +
      '<button type="button" class="rx-dark" data-act="tplClose">Connect WhatsApp</button></div>';
    if (tp.view === 'add') {
      return head('Add a template', 'tplList') + '<p class="rx-note">Ready-made messages for salons. All are service messages (Meta calls them Utility).</p>' + note + libraryRows() +
        '<button type="button" class="rx-outline" data-act="tplOwn">Write my own</button>' +
        '<button type="button" class="rx-outline" data-act="tplImport"' + (tp.busy || !d.connected ? ' disabled' : '') + '>' + (tp.busy ? 'Please wait…' : 'Import from Meta') + '</button>' +
        '<p class="rx-note">Offers and promotions are not available right now.</p>';
    }
    var count = function (s) { return d.templates.filter(function (t) { return t.status === s; }).length; };
    var body = d.templates.length ? '<div class="rx-grid rx-three">' + stat(count('APPROVED'), 'Approved') + stat(count('PENDING'), 'Pending') + stat(count('REJECTED'), 'Rejected') + '</div>' +
      '<input id="rx-t-search" data-t="search" aria-label="Search templates" placeholder="Search templates" value="' + esc(tp.q) + '">' +
      '<div class="rx-filters">' + [['all', 'All'], ['APPROVED', 'Approved'], ['PENDING', 'Pending'], ['DRAFT', 'Draft'], ['REJECTED', 'Rejected']].map(function (f) {
        return '<button type="button" class="rx-filter' + (tp.filter === f[0] ? ' on' : '') + '" data-act="tplFilter" data-v="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div><div class="rx-stack" id="rx-t-rows">' + tplRows() + '</div>' : libraryRows(true);
    var synced = d.syncedAt ? ' · last synced ' + dateTime(d.syncedAt) : '';
    return head('WhatsApp templates', 'tplClose') + '<div class="rx-row"><p>Settings › WhatsApp templates' + synced + '</p>' +
      (d.connected ? '<button type="button" class="rx-link" data-act="tplReload"' + off + '>' + (tp.loading ? 'Syncing…' : 'Sync') + '</button>' : '') + '</div>' +
      note + connect + body + '<button type="button" class="rx-dark" data-act="tplAdd">Add a template</button>';
  }
  function tplAct(name, v) {
    if (name === 'tplOpen') return tplOpen();
    if (name === 'tplClose') return tplLeave();
    if (name === 'tplReload') return tplCall('templates');
    if (!tp.data) return;
    if (name === 'tplList') { if (tp.from) return tplLeave(); tp.view = 'list'; tp.error = ''; tp.note = ''; return render(); }
    if (name === 'tplAdd') { tp.view = 'add'; tp.error = ''; tp.note = ''; return render(); }
    if (name === 'tplFilter') { tp.filter = v; return render(); }
    if (name === 'tplUse') { tplEdit(tplLib(v), '', v); return render(); }
    if (name === 'tplOwn') { tplEdit({}, '', ''); return render(); }
    if (name === 'tplShow') { var t = tplFind(v); if (!t) return; tplEdit(t, t.id, t.key); return render(); }
    if (name === 'tplImport') return tplCall('importTemplates', null, function (r) { tp.view = 'list'; tp.note = r.added ? r.added + ' imported from Meta.' : 'Nothing new to import.'; });
    if (name === 'tplCopy') return tplCall('duplicateTemplate', { id: tp.id }, function (r) { var t = tplFind(r.saved); tplEdit(t, t.id, t.key); tp.note = 'Copy made. Change it, then send it to Meta.'; });
    if (name === 'tplWord') {
      var box = document.getElementById('rx-t-body'), text = tp.form.body;
      var from = box ? box.selectionStart : text.length, to = box ? box.selectionEnd : text.length;
      tp.form.body = text.slice(0, from) + '[' + v + ']' + text.slice(to);
      render();
      box = document.getElementById('rx-t-body');
      if (box) { box.focus(); box.setSelectionRange(from + v.length + 2, from + v.length + 2); }
      return;
    }
    if (name === 'tplSave' || name === 'tplSubmit') {
      var data = { id: tp.id, key: tp.key };
      for (var k in tp.form) data[k] = tp.form[k];
      return tplCall(name === 'tplSave' ? 'saveTemplate' : 'submitTemplate', data, function (r) {
        var now = tplFind(r.saved);
        tplEdit(now, now.id, now.key);
        tp.note = name === 'tplSave' ? 'Draft saved. Nothing was sent to Meta.' : 'Sent to Meta. Approval can take a while.';
      });
    }
  }

  function when(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  function who(c) { return esc(c.name || '+' + c.phone); }
  var TONES = 4;
  function avatar(name, key) {
    var words = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
    var text = !words.length || /^\d/.test(words[0]) ? '#' : (Array.from(words[0])[0] + (words[1] ? Array.from(words[1])[0] : '')).toUpperCase();
    var n = String(key || name || '').split('').reduce(function (a, ch) { return a + ch.charCodeAt(0); }, 0) % TONES;
    return '<i class="rx-av rx-t' + n + '" aria-hidden="true">' + esc(text) + '</i>';
  }
  function pill(c) {
    if (c.needsHuman) return '<span class="rx-pill rx-need">Needs you</span>';
    return c.yours ? '<span class="rx-pill rx-you">You are replying</span>' : '<span class="rx-pill rx-ai">AI replying</span>';
  }
  function problem(text) { return text ? '<p class="rx-err" role="alert">' + esc(text) + '</p>' : ''; }
  function head(title, act) {
    return '<div class="rx-row"><h1>' + title + '</h1><button type="button" class="rx-back" data-act="' + act + '">Back</button></div>';
  }

  /* Bookings, customers and staff are read from the app's own records. */
  function ten(v) { return String(v || '').replace(/\D/g, '').slice(-10); }
  function day(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function today() { return day(new Date()); }
  function cancelled(a) { return a.status === 'cancelled' || a.type === 'cancelled'; }
  function clock(t) { var p = String(t || '').split(':'), h = +p[0]; return isNaN(h) || p.length < 2 ? String(t || '') : (h % 12 || 12) + ':' + p[1] + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function dayName(d) {
    var n = new Date(); if (d === day(n)) return 'Today';
    n.setDate(n.getDate() + 1); if (d === day(n)) return 'Tomorrow';
    var x = new Date(d + 'T00:00:00');
    return isNaN(x) ? String(d || '') : x.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function byTime(x, y) { return (x.date + x.time) < (y.date + y.time) ? -1 : 1; }
  function apptsOf(phone) {
    var p = ten(phone), ids = {};
    list('customers').forEach(function (c) { if (ten(c.phone) === p) ids[c.id] = true; });
    return list('appts').filter(function (a) { return !a.kind && (ten(a.cph || a.phone) === p || (a.cid && ids[a.cid])); }).sort(byTime);
  }
  function leadOf(c) { return c.lead || (apptsOf(c.phone).some(function (a) { return !cancelled(a); }) ? 'booked' : 'new'); }
  function isLead(c) { var l = leadOf(c); return l === 'new' || l === 'interested'; }

  var LEAD_NAMES = { new: 'New', interested: 'Interested', booked: 'Booked', lost: 'Lost' };
  var FILTERS = {
    all: ['All', function () { return true; }],
    need: ['Needs you', function (c) { return c.needsHuman; }],
    leads: ['Leads', isLead],
    mine: ['Assigned', function (c) { return !!c.assigneeName; }]
  };
  function rowPill(c) {
    if (ib.filter !== 'leads' && (c.needsHuman || c.yours || !isLead(c))) return pill(c);
    var l = leadOf(c);
    return '<span class="rx-pill rx-wait">' + (ib.filter === 'leads' ? LEAD_NAMES[l] : l === 'new' ? 'New lead' : 'Interested') + '</span>';
  }

  function chatList(wide) {
    if (!ib.chats) {
      return ib.error ? card('<b>Could not load chats</b>' + problem(ib.error) + link('chatReload', 'Try again')) : card('<p>Loading chats…</p>');
    }
    var q = wide ? ib.q.trim().toLowerCase() : '';
    var rows = ib.chats.filter(FILTERS[ib.filter][1]).filter(function (c) {
      return !q || (c.name + ' ' + c.phone).toLowerCase().indexOf(q) >= 0;
    });
    var filters = Object.keys(FILTERS).map(function (k) {
      var n = k === 'need' ? ' (' + ib.chats.filter(FILTERS.need[1]).length + ')' : '';
      return '<button type="button" class="rx-filter' + (ib.filter === k ? ' on' : '') + '" data-act="filter" data-v="' + k + '">' + FILTERS[k][0] + n + '</button>';
    }).join('');
    return '<div class="rx-filters">' + filters + '</div>' +
      (wide ? '<input id="rx-search" aria-label="Search chats" placeholder="Search name or number" autocomplete="off" value="' + esc(ib.q) + '">' : '') +
      (rows.length ? '<div class="rx-list">' + rows.map(function (c) {
        var owner = c.assigneeName ? 'Assigned: ' + esc(c.assigneeName) : ib.filter === 'leads' ? 'Nobody yet' : '';
        return '<button type="button" class="rx-chat rx-row-av' + (c.needsHuman ? ' rx-hot' : '') + (wide && ib.phone === c.phone ? ' sel' : '') + '" data-act="openChat" data-v="' + esc(c.phone) + '">' +
          avatar(c.name, c.phone) + '<span class="rx-main"><span class="rx-row"><b>' + who(c) + '</b><span class="rx-time">' + when(c.at) + '</span></span><span class="rx-last">' + esc(c.lastText) +
          '</span><span class="rx-tags">' + rowPill(c) + (owner ? '<small>' + owner + '</small>' : '') + '</span></span></button>';
      }).join('') + '</div>' : empty(ib.filter === 'all' ? (q ? 'No chats match' : 'No chats yet') : 'Nothing here', 'Customer messages will show here.')) +
      '<p class="rx-note">' + (ib.filter === 'leads' ? 'A lead is someone who messaged and has not booked. Booking marks them Booked automatically.'
        : 'Customers who ask for a person, complain, or want to change a booking less than 2 hours before it show as Needs you.') + '</p>';
  }

  function thread(wide) {
    var t = ib.thread;
    var title = function (name) { return wide ? '<h1>' + name + '</h1>' : head(name, 'chatBack'); };
    if (!t) return title('Chat') + (ib.error ? problem(ib.error) : '<p>Loading…</p>');
    var c = t.chat, by = { ai: 'AI', you: 'You', phone: 'Phone' };
    var msgs = t.messages.map(function (m) {
      return '<div class="rx-msg' + (m.by === 'customer' ? '' : ' out') + '">' + esc(m.text) + (by[m.by] ? '<small>' + by[m.by] + '</small>' : '') + '</div>';
    }).join('');
    var bar;
    if (c.yours) {
      bar = (c.canReply
        ? '<label for="rx-msg"><b>Your reply</b></label><div class="rx-send"><input id="rx-msg" maxlength="1000" autocomplete="off" placeholder="Type a message" value="' + esc(ib.draft) + '">' +
          '<button type="button" class="rx-gold" data-act="send"' + (ib.busy ? ' disabled' : '') + '>Send</button></div>' +
          '<p>You can reply for 24 hours after the customer\'s last message. After that only approved templates can be sent.</p>'
        : '<p>The 24-hour reply window has closed. Only approved templates can be sent now.</p>') +
        '<button type="button" class="rx-outline" data-act="giveBack"' + (ib.busy ? ' disabled' : '') + '>Give back to AI</button>';
    } else {
      bar = '<button type="button" class="rx-gold" data-act="takeover"' + (ib.busy ? ' disabled' : '') + '>Take over this chat</button>' +
        '<p>The AI stops replying here until you give the chat back.</p>';
    }
    var top = wide ? '<div class="rx-th">' + avatar(c.name, c.phone) + '<div class="rx-main"><h1>' + who(c) + '</h1><small>+' + esc(c.phone) + '</small></div>' + pill(c) + '</div>'
      : '<div class="rx-th"><button type="button" class="rx-back" data-act="chatBack" aria-label="Back">‹</button>' + avatar(c.name, c.phone) +
        '<div class="rx-main"><h1>' + who(c) + '</h1><small>+' + esc(c.phone) + '</small></div>' + link('details', 'Details') + '</div><div class="rx-state">' + pill(c) + '</div>';
    return top + '<div class="rx-msgs">' + msgs +
      '</div><div class="rx-bar">' + problem(ib.error) + bar + '</div>';
  }

  function options(items, chosen) {
    return items.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === chosen ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  }
  function details(wide) {
    var top = wide ? '' : head('Customer details', 'detailsBack');
    var d = ib.details;
    if (!d || d.chat.phone !== ib.phone) {
      return top + (ib.detailsError ? problem(ib.detailsError) + link('detailsReload', 'Try again') : '<p>Loading…</p>');
    }
    var c = d.chat, all = apptsOf(c.phone), now = today();
    var visits = all.filter(function (a) { return !cancelled(a) && a.date < now; }).length;
    var next = all.filter(function (a) { return !cancelled(a) && a.date >= now; });
    var staff = list('staff').filter(function (s) { return s.active !== false && !s.left && !s.archived; }).map(function (s) { return [String(s.id), s.name || 'Staff']; });
    if (c.assigneeId && !staff.some(function (s) { return s[0] === c.assigneeId; })) staff.push([c.assigneeId, c.assigneeName]);
    return top + card('<b>' + who(c) + '</b><p>+' + esc(c.phone) + ' · ' + visits + (visits === 1 ? ' past visit' : ' past visits') + '</p>') +
      '<label for="rx-assign"><b>Assigned to</b></label><select id="rx-assign">' + options([['', 'Nobody']].concat(staff), c.assigneeId) + '</select>' +
      '<label for="rx-lead"><b>Lead status</b></label><select id="rx-lead">' +
        options(Object.keys(LEAD_NAMES).map(function (k) { return [k, LEAD_NAMES[k]]; }), leadOf(c)) + '</select>' +
      card('<b>Bookings</b>' + (next.length ? next.map(function (a) {
        return '<p>' + esc(a.svc || a.service || 'Service') + ' · ' + esc(dayName(a.date)) + ' · ' + esc(clock(a.time)) + '</p>'; }).join('') : '<p>No upcoming bookings</p>')) +
      '<b>Notes</b>' + d.notes.map(function (n) {
        return '<div class="rx-quote">' + esc(n.text) + '<small>You · ' + when(n.at) + '</small></div>'; }).join('') +
      '<textarea id="rx-note-text" rows="3" maxlength="500" aria-label="Add a note" placeholder="Add a note. The customer never sees this.">' + esc(ib.note) + '</textarea>' +
      problem(ib.detailsError) + '<button type="button" class="' + (wide ? 'rx-outline' : 'rx-gold') + '" data-act="addNote"' + (ib.detailsBusy ? ' disabled' : '') + '>Save note</button>';
  }

  function loadDetails(action, extra) {
    var box = ib, phone = box.phone;
    if (!phone || box.detailsBusy) return;
    box.detailsBusy = true; box.detailsError = '';
    var data = { phone: phone };
    for (var k in extra || {}) data[k] = extra[k];
    call(action || 'customer', data).then(function (r) {
      box.detailsBusy = false;
      if (box !== ib) return;
      if (box.phone !== phone) return loadDetails();
      box.details = r;
      if (action === 'addNote') box.note = '';
      if (box.thread) box.thread.chat = r.chat;
      (box.chats || []).forEach(function (c, i) { if (c.phone === phone) box.chats[i] = r.chat; });
      render();
    }, function (e) {
      box.detailsBusy = false;
      if (box !== ib) return;
      if (box.phone !== phone) return loadDetails();
      box.detailsError = e.message || 'Please try again.';
      render();
    });
  }

  /* Overview and Bookings */
  function stat(n, label) { return card('<div class="rx-num">' + n + '</div><p>' + label + '</p>'); }
  function overview() {
    var chats = ib.chats, now = today();
    var todays = chats ? chats.filter(function (c) { return day(new Date(c.at)) === now; }).length : '…';
    if (chats && todays === 50) todays = '50+';
    var made = waBookings().filter(function (a) { return a.createdAt && day(new Date(a.createdAt)) === now; }).length;
    var need = chats ? chats.filter(FILTERS.need[1]) : [];
    var next = waBookings().filter(function (a) { return a.date >= now; }).sort(byTime).slice(0, 3);
    var leads = chats ? chats.filter(function (c) { return leadOf(c) === 'new'; }).length : '…';
    var mini = function (n, label, hot) { return '<div' + (hot ? ' class="rx-hot"' : '') + '><b>' + n + '</b><span>' + label + '</span></div>'; };
    return '<div class="rx-card rx-hero"><small class="rx-eyebrow">Today</small><div class="rx-big"><b>' + made + '</b><span>' + (made === 1 ? 'booking' : 'bookings') + ' on WhatsApp</span></div>' +
      '<div class="rx-mini">' + mini(todays, 'Chats') + mini(leads, 'New leads') + mini(chats ? need.length : '…', 'Need you', need.length) + '</div></div>' +
      problem(!chats && ib.error) + '<h2>Needs you</h2>' + (need.length ? '<div class="rx-list">' + need.slice(0, 3).map(function (c) {
        return '<div class="rx-row-av">' + avatar(c.name, c.phone) + '<div class="rx-main"><b>' + who(c) + '</b><span class="rx-last">' + esc(c.lastText) + '</span></div>' +
          '<button type="button" class="rx-open" data-act="goChat" data-v="' + esc(c.phone) + '">Open</button></div>';
      }).join('') + '</div>' : card('<p>Nothing right now</p>')) +
      '<h2>Next appointments</h2>' + (next.length ? '<div class="rx-list">' + next.map(function (a) {
        return '<div class="rx-row-av">' + slot(a.time, dayName(a.date)) + '<div class="rx-main"><b>' + esc(a.name) + '</b><span class="rx-last">' + esc(a.svc) + '</span></div>' +
          (a.custConfirmedAt ? '<span class="rx-pill rx-ai">Confirmed</span>' : '<span class="rx-pill rx-wait">Booked</span>') + '</div>';
      }).join('') + '</div>' : card('<p>No upcoming WhatsApp bookings</p>'));
  }
  function slot(time, sub) {
    var t = clock(time).split(' ');
    return '<span class="rx-slot"><b>' + esc(t[0]) + '</b><small>' + esc((t[1] ? t[1] + (sub ? ' · ' : '') : '') + (sub || '')) + '</small></span>';
  }

  var bookView = 'upcoming';
  function bookings() {
    var now = today();
    var all = list('appts').filter(function (a) { return a.source === 'whatsapp'; }).sort(byTime);
    var rows = all.filter(function (a) {
      if (bookView === 'cancelled') return cancelled(a);
      return !cancelled(a) && (bookView === 'past' ? a.date < now : a.date >= now);
    });
    if (bookView !== 'upcoming') rows.reverse();
    var tabs = [['upcoming', 'Upcoming'], ['past', 'Past'], ['cancelled', 'Cancelled']].map(function (t) {
      return '<button type="button" class="rx-filter' + (bookView === t[0] ? ' on' : '') + '" data-act="bookView" data-v="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    var last = '';
    return '<div class="rx-filters">' + tabs + '</div>' + (rows.length ? rows.map(function (a) {
      var heading = a.date === last ? '' : '<h2>' + esc(dayName(a.date)) + '</h2>';
      last = a.date;
      var st = cancelled(a) ? ['rx-need', 'Cancelled'] : a.custConfirmedAt ? ['rx-ai', 'Confirmed'] : ['rx-wait', 'Booked'];
      var p = ten(a.cph || a.phone);
      return heading + '<button type="button" class="rx-card rx-chat rx-row-av" data-act="goChat" data-v="' + (p.length === 10 ? '91' + p : '') + '">' + slot(a.time) +
        '<span class="rx-main"><b>' + esc(a.name) + '</b><span class="rx-last">' + esc(a.svc) + (a.movedBy === 'customer' ? ' · rescheduled' : '') + '</span></span>' +
        '<span class="rx-pill ' + st[0] + '">' + st[1] + '</span></button>';
    }).join('') : empty(bookView === 'upcoming' ? 'No upcoming WhatsApp bookings' : 'Nothing here', 'Bookings made by the AI will show here.')) +
      '<p class="rx-note">Tap a booking to open the chat. Changes also show in Appointments.</p>';
  }

  /* ── Plan and payment. Price and rules come from the server (billing). ── */
  var returned = '';
  try { returned = new URLSearchParams(location.search).get('rxpay') || ''; } catch (e) {}
  var NOTICE = { success: 'Payment received. Thank you.', failed: 'The payment did not go through. If money left your account, please message us.' };

  function inr(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }
  function date(ms) { return new Date(ms).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  function dateTime(ms) { return new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }); }
  function inApp() { return !!(window.hnIsPlayApp && window.hnIsPlayApp()); }
  function payButton(label) {
    if (inApp()) return '<p class="rx-note">Payments are not available in this app.</p>';
    return '<button type="button" class="rx-dark" data-act="pay"' + (wa.busy ? ' disabled' : '') + '>' + (wa.busy ? 'Opening payment…' : label) + '</button>';
  }
  function pay() {
    if (wa.busy || !window.kfCallable) return;
    var box = wa;
    box.busy = true; box.error = ''; render();
    window.kfCallable(window.kfFunctions, 'payuCreateOrder')({ product: 'receptionist', shopId: (shopRec() || {}).shopId }).then(function (r) {
      var d = r && r.data;
      if (!d || !d.paymentUrl || !d.params || !window.App || !App._payuRedirect) throw new Error('Could not start the payment. Please try again.');
      App._payuRedirect(d);
    }).catch(function (e) { box.busy = false; box.error = e.message || 'Could not start the payment. Please try again.'; render(); });
  }

  function planScreen() {
    var p = wa.billing.plan;
    return '<p>Answers your WhatsApp and books appointments, day and night.</p>' +
      card('<div><span class="rx-price">' + inr(p.monthly) + '</span> a month</div><div>Plus ' + inr(p.setup) + ' setup, paid once</div>') +
      card('<b>Included</b><p>Replies with your services and prices</p><p>Books, moves and cancels appointments</p><p>Reminders before the visit</p>' +
        '<p>Chats, leads and notes for your team</p><p>Unlimited replies (fair use: ' + p.fairUse.toLocaleString('en-IN') + ' a month)</p>') +
      '<div class="rx-note-box">WhatsApp charges are extra. Meta bills them to you directly.</div>' +
      '<button type="button" class="rx-dark" data-act="startSetup">Start ' + p.trialDays + '-day free trial</button>' +
      '<p class="rx-note">No payment to HisaabNow until the trial ends.</p>';
  }

  function setupSteps() {
    if (!kn.data && !kn.error) loadKnowledge();
    var c = wa.connection;
    var steps = [
      ['Add services and prices', 'The AI quotes only these.', services().length > 0, 'services', 'Add services'],
      ['Set opening hours and chairs', 'So it books only when you can serve.', !!(kn.data && kn.data.hours), 'addInfo', 'Add hours'],
      ['Connect your WhatsApp number', 'Log in with Facebook and pick your salon\'s number. Your free day starts when it connects.', !!c, 'setupConnect', 'Connect WhatsApp'],
      ['Add a payment method in Meta', 'Needed for reminders, and for replies after the first 1,000 each month.', !!wa.billing.metaPayment, 'metaPayment', 'I have added it'],
      ['Send "Hi" to test', 'From your own phone. Then turn the bot on.', !!(c && c.live), 'setupTest', 'Test and turn on']
    ];
    var done = steps.filter(function (x) { return x[2]; }).length, current = true;
    return '<h2>Set up in 5 steps</h2><p>' + done + ' of 5 done</p>' + steps.map(function (x, i) {
      if (x[2]) return '<div class="rx-card rx-ai"><b>Done · ' + x[0] + '</b></div>';
      var now = current; current = false;
      return '<div class="rx-card' + (now ? ' rx-now' : '') + '"><b>' + (i + 1) + '. ' + x[0] + '</b><p>' + x[1] + '</p>' +
        (now ? (x[3] === 'metaPayment' ? '<a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener">Open Meta to add it</a>' : '') +
          '<button type="button" class="rx-dark" data-act="' + x[3] + '">' + x[4] + '</button>' : '') + '</div>';
    }).join('') + '<a href="https://wa.me/919289792666" target="_blank" rel="noopener">Stuck? Message us on WhatsApp</a>';
  }

  function trialBanner() {
    var b = wa.billing, left = b.trialEndsAt - Date.now();
    var hours = Math.max(1, Math.ceil(left / 3600000));
    return '<div class="rx-note-box"><b>Free trial: ' + hours + (hours === 1 ? ' hour' : ' hours') + ' left</b><p>Ends ' + esc(dateTime(b.trialEndsAt)) +
      '. Pay before then to keep the bot answering.</p>' + payButton('Pay ' + inr(b.due) + ' now') + '</div>';
  }
  function dueBanner() {
    var b = wa.billing;
    var late = b.state === 'due';
    if (!late && !(b.state === 'active' && b.paidUntil - Date.now() <= 3 * 86400000)) return '';
    return '<div class="rx-note-box"><b>' + (late ? 'Payment is due' : 'Paid until ' + esc(date(b.paidUntil))) + '</b><p>' +
      (late ? 'The bot pauses on ' + esc(date(b.paidUntil + b.plan.graceDays * 86400000)) + '.' : 'Pay for next month to keep the bot answering.') +
      '</p>' + payButton('Pay ' + inr(b.due)) + '</div>';
  }
  function ended() {
    var b = wa.billing, first = !b.setupPaid;
    return '<h2>' + (b.paidUntil ? 'Your plan has ended' : 'Your free trial is over') + '</h2>' +
      '<div class="rx-card rx-need"><b>The bot is paused.</b> Customers get no automatic reply. Your chats and bookings are safe, and your team can still reply.</div>' +
      card('<b>' + (first ? 'First payment' : 'Next month') + '</b>' +
        (first ? '<div class="rx-row rx-line"><span>Setup, once</span><span>' + inr(b.plan.setup) + '</span></div>' : '') +
        '<div class="rx-row rx-line"><span>' + (first ? 'First month' : 'One month') + '</span><span>' + inr(b.plan.monthly) + '</span></div>' +
        '<div class="rx-row rx-line"><b>Total</b><b>' + inr(b.due) + '</b></div>') +
      problem(wa.error) + payButton('Pay ' + inr(b.due)) +
      '<p class="rx-note">UPI, card or net banking. The bot restarts as soon as the payment is confirmed.</p>';
  }

  function yourPlan() {
    var b = wa.billing;
    if (!b) return '';
    var p = b.plan;
    var STATE = { new: ['rx-pill', 'Not started'], trial: ['rx-pill rx-wait', 'Free trial'], active: ['rx-pill rx-ai', 'Active'], due: ['rx-pill rx-wait', 'Payment due'], paused: ['rx-pill rx-need', 'Paused'] }[b.state];
    var width = Math.min(100, Math.round(b.used * 100 / p.fairUse));
    return '<h2 id="rx-plan">Your plan</h2>' +
      card('<div class="rx-row"><b>AI Receptionist</b><span class="' + STATE[0] + '">' + STATE[1] + '</span></div><p>' + inr(p.monthly) + ' a month' +
        (b.setupPaid ? '' : ' + ' + inr(p.setup) + ' setup once') + '</p>' + (b.paidUntil ? '<p>Paid until ' + esc(date(b.paidUntil)) + '</p>' : '')) +
      card('<b>Replies this month</b><p><span class="rx-num">' + b.used.toLocaleString('en-IN') + '</span> of ' + p.fairUse.toLocaleString('en-IN') + '</p>' +
        '<div class="rx-meter"><div style="width:' + width + '%"></div></div><p>If you go over, the bot keeps replying and we get in touch.</p>') +
      (b.state === 'new' ? '' : problem(wa.error) + payButton(b.setupPaid ? 'Pay next month · ' + inr(b.due) : 'Pay ' + inr(b.due))) +
      (b.payments.length ? card('<b>Payments</b>' + b.payments.map(function (x, i) {
        return '<div class="rx-row rx-line"><span>' + esc(date(x.at)) + ' · ' + inr(x.amount) + '</span><button type="button" class="rx-link" data-act="receipt" data-v="' + i + '">Receipt</button></div>';
      }).join('')) : '') +
      '<p class="rx-note">Near the due date you see a reminder here, from 3 days before. The bot pauses ' + p.graceDays + ' days after a missed payment.</p>';
  }
  function receipt() {
    var x = wa.billing.payments[wa.receipt];
    return head('Payment receipt', 'receiptBack') + card('<b>HisaabNow AI Receptionist</b><p>' + esc((shopRec() || {}).name || '') + '</p><p>Date: ' + esc(date(x.at)) +
      '</p><p>Amount: ' + inr(x.amount) + (x.setupFee ? ' (includes ' + inr(x.setupFee) + ' setup)' : '') + '</p><p>Transaction: ' + esc(x.txnid) +
      '</p><p>Plan paid until ' + esc(date(x.paidUntil)) + '</p>');
  }

  /* Replies used this month, so the owner sees it without opening Settings. */
  function usageCard() {
    var b = wa.billing, p = b.plan, over = b.used > p.fairUse;
    var note = over ? 'You are over fair use. The bot keeps replying and we will get in touch.' : b.paidUntil ? 'Paid until ' + esc(date(b.paidUntil)) : '';
    return '<div class="rx-card' + (over ? ' rx-full-use' : '') + '"><div class="rx-row"><b>Replies this month</b><button type="button" class="rx-link" data-act="seePlan">See plan</button></div>' +
      '<p><span class="rx-num">' + b.used.toLocaleString('en-IN') + '</span> of ' + p.fairUse.toLocaleString('en-IN') + '</p>' +
      '<div class="rx-meter"><div style="width:' + Math.min(100, Math.round(b.used * 100 / p.fairUse)) + '%"></div></div>' + (note ? '<p>' + note + '</p>' : '') + '</div>';
  }

  /* The top of Overview: where this salon is on its way to a paid plan. */
  function home() {
    if (wa.state === 'idle' || wa.shopId !== (shopRec() || {}).shopId) load();
    var b = wa.billing, c = wa.connection;
    var note = returned && NOTICE[returned] ? '<div class="rx-note-box" role="status">' + NOTICE[returned] + '</div>' : '';
    if (!b) return note + alertPrompt() + overview();
    if (b.state === 'new' && !c) return note + (wa.started ? problem(wa.error) + setupSteps() : planScreen());
    if (b.state === 'paused') return note + ended();
    var top = note + (b.state === 'trial' ? trialBanner() : dueBanner()) + problem(wa.error);
    return top + alertPrompt() + (c && c.live ? usageCard() + overview() : setupSteps());
  }

  /* Wide screens show the list, the chat and the customer side by side. */
  function wideChats() {
    return '<div class="rx-cols"><div class="rx-col" data-col="list">' + chatList(true) + '</div><div class="rx-col" data-col="chat">' +
      (ib.phone ? thread(true) : empty('Pick a chat', 'Choose a customer on the left.')) + '</div><div class="rx-col rx-side" data-col="side">' +
      (ib.phone ? details(true) : '') + '</div></div>';
  }
  function isWide() { var el = document.getElementById('rx-ov'); return !!el && el.clientWidth >= 900; }

  function knowledgeList() {
    var d = kn.data;
    if (!d) {
      return kn.error ? card('<b>Could not load</b>' + problem(kn.error) + link('knReload', 'Try again')) : card('<p>Loading…</p>');
    }
    var s = services();
    var svc = s.length ? s.map(function (p) {
      var price = Number(p.price);
      return '<div class="rx-row rx-line"><span>' + esc(p.name) + '</span><span>' + (price > 0 ? '₹' + price.toLocaleString('en-IN') : 'No price') + '</span></div>';
    }).join('') : '<p>No services yet.</p>';
    return '<p class="rx-note">The AI answers only from what is on this screen.</p>' +
      card('<div class="rx-row"><b>Services and prices</b>' + link('services', 'Edit') + '</div>' + svc) +
      card('<div class="rx-row"><b>Hours and address</b>' + link('editInfo', 'Edit') + '</div><p>' + esc(d.hours || 'Opening hours not added') + '</p><p>' + esc(d.address || 'Address not added') + '</p><p>Customers at the same time: ' + (d.chairs || 1) + '</p>') +
      card('<b>Common questions</b>' + d.faqs.map(function (f, i) {
        return '<div class="rx-row rx-line"><span>' + esc(f.q) + '</span><button type="button" class="rx-link" data-act="editFaq" data-v="' + i + '">Edit</button></div>';
      }).join('') + gold('addFaq', 'Add a question', d.faqs.length >= 30));
  }

  function editor() {
    var e = kn.edit, off = kn.busy ? ' disabled' : '';
    var save = '<div class="rx-bar">' + problem(kn.error) + '<button type="button" class="rx-gold" data-act="save"' + off + '>' + (kn.busy ? 'Saving…' : 'Save') + '</button>' +
      (e.index >= 0 ? '<button type="button" class="rx-link" data-act="deleteFaq"' + off + '>Delete question</button>' : '') + '</div>';
    if (e.type === 'info') {
      return head('Hours and address', 'knBack') + '<label for="rx-hours"><b>Opening hours</b></label><input id="rx-hours" data-f="hours" maxlength="200" placeholder="10 AM to 8 PM, Tuesday closed" value="' + esc(e.hours) + '">' +
        '<label for="rx-addr"><b>Shop address</b></label><textarea id="rx-addr" data-f="address" rows="4" maxlength="300">' + esc(e.address) + '</textarea>' +
        '<label for="rx-chairs"><b>Customers you can serve at the same time</b></label><input id="rx-chairs" data-f="chairs" type="number" inputmode="numeric" min="1" max="20" value="' + esc(e.chairs) + '">' +
        '<p class="rx-note">Count your chairs or stylists. The AI books up to this many for one time.</p>' + save;
    }
    return head(e.index >= 0 ? 'Edit question' : 'Add a question', 'knBack') +
      '<label for="rx-q"><b>Customer asks</b></label><input id="rx-q" data-f="q" maxlength="200" placeholder="Do you do bridal makeup?" value="' + esc(e.q) + '">' +
      '<label for="rx-a"><b>AI should answer</b></label><textarea id="rx-a" data-f="a" rows="5" maxlength="500" placeholder="Write the answer in your own words">' + esc(e.a) + '</textarea>' +
      '<p class="rx-note">Write in English. If a question is not covered here, the AI tells the customer the team will reply, and marks the chat Needs you.</p>' + save;
  }

  function inboxAct(name, v) {
    if (name === 'filter') { ib.filter = v; return render(); }
    if (name === 'openChat' || name === 'goChat') {
      if (!v) return;
      if (name === 'goChat') { tab = 'Chats'; ib.filter = 'all'; ib.q = ''; }
      ib.phone = v; ib.thread = null; ib.draft = ''; ib.note = ''; ib.details = null; ib.detailsError = ''; ib.side = false; ib.error = '';
      render(); if (isWide()) loadDetails(); return refresh();
    }
    if (name === 'chatBack') { ib.phone = null; ib.thread = null; ib.error = ''; render(); return refresh(); }
    if (name === 'details') { ib.side = true; ib.details = null; render(); return loadDetails(); }
    if (name === 'detailsBack') { ib.side = false; return render(true); }
    if (name === 'detailsReload') { ib.detailsError = ''; loadDetails(); return render(); }
    if (name === 'addNote') return ib.note.trim() ? loadDetails('addNote', { text: ib.note }) : undefined;
    if (name === 'bookView') { bookView = v; return render(); }
    if (name === 'chatReload') { ib.error = ''; render(); return refresh(); }
    if (name === 'takeover' || name === 'giveBack') return chatAct(name);
    if (name === 'send') return ib.draft.trim() ? chatAct('send', { text: ib.draft }) : undefined;
    if (name === 'knReload') { loadKnowledge(); return render(); }
    if (name === 'autoReload') { au.dues = null; au.error = ''; autoCall('automations'); duesCall(); return render(); }
    if (name === 'autoSee') { au.see = v; return render(); }
    if (name === 'autoBack') { au.see = ''; return render(); }
    if (name === 'autoWhy') { au.why = au.why === v ? '' : v; return render(); }
    if (name === 'autoSend') return autoSend(v);
    if (name === 'autoWording') { var key = au.see; return tplOpen(key); }
    if (name === 'autoToggle' && au.data) return autoCall('saveAutomation', { name: v, on: !au.data.rows[v].on });
    if (name === 'payRemind') return window.confirm('Send this customer a payment reminder on WhatsApp?') ? duesCall(v) : undefined;
    if (name === 'services') { close(); return window.App && App.nav && App.nav('catalog'); }
    var d = kn.data;
    if (name === 'knBack') { kn.edit = null; kn.error = ''; return render(); }
    if (!d) return;
    if (name === 'editInfo') { kn.edit = { type: 'info', hours: d.hours, address: d.address, chairs: d.chairs || 1 }; kn.error = ''; return render(); }
    if (name === 'addFaq') { kn.edit = { type: 'faq', index: -1, q: '', a: '' }; kn.error = ''; return render(); }
    if (name === 'editFaq') { var f = d.faqs[+v]; if (!f) return; kn.edit = { type: 'faq', index: +v, q: f.q, a: f.a }; kn.error = ''; return render(); }
    var e = kn.edit;
    if (!e) return;
    if (name === 'save') {
      if (e.type === 'info') return saveKnowledge({ hours: e.hours, address: e.address, chairs: Number(e.chairs) });
      var list = d.faqs.slice();
      list[e.index >= 0 ? e.index : list.length] = { q: e.q, a: e.a };
      return saveKnowledge({ faqs: list });
    }
    if (name === 'deleteFaq' && window.confirm('Delete this question?')) {
      return saveKnowledge({ faqs: d.faqs.filter(function (_, i) { return i !== e.index; }) });
    }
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
    if (!kn.data && !kn.error) loadKnowledge();
    var info = kn.data || {};
    var ready = !!(wa.signup && wa.signup.configId);
    return card('<span class="rx-pill">Not connected</span><h2>Let customers book on WhatsApp</h2>' +
        '<p>The receptionist answers with your services and prices, and adds bookings to Appointments.</p>' +
        gold('choose', 'Connect WhatsApp', !ready) + (ready ? '' : '<p>Connecting is not switched on yet.</p>')) +
      card('<b>Before you start</b>' + check('Services added', services().length > 0) + check('Opening hours', !!info.hours, 'addInfo') +
        check('Shop address', !!info.address, 'addInfo') + '<p>You also need a Facebook login and the salon\'s phone with you for a code.</p>');
  }

  function act(name, v) {
    if (name === 'reload') { load(); return render(); }
    if (name === 'alertsOn') return turnAlertsOn();
    if (name === 'alertsToggle') return alertCall('setAlerts', { on: al.on === false }, function (r) { al.on = r.on; });
    if (name === 'alertsTest') return alertCall('testAlert', null, function () { al.note = 'Test alert sent.'; });
    if (name === 'anDays') { an = { days: +v }; return render(); }
    if (name === 'anReload') { an.error = ''; return render(); }
    if (name.indexOf('tpl') === 0) return tplAct(name, v);
    if (name === 'pay') return pay();
    if (name === 'seePlan') { tab = 'Settings'; render(); var plan = document.getElementById('rx-plan'); if (plan) plan.scrollIntoView(); return; }
    if (name === 'startSetup') { wa.started = true; return render(); }
    if (name === 'setupConnect') { if (!wa.signup || !wa.signup.configId) return; tab = 'Settings'; wa.step = 'choose'; wa.error = ''; loadSdk(); return render(); }
    if (name === 'setupTest') { tab = 'Settings'; return render(); }
    if (name === 'metaPayment') return run('metaPayment');
    if (name === 'receipt') { wa.receipt = +v; return render(); }
    if (name === 'receiptBack') { wa.receipt = null; return render(); }
    if (name === 'welcomeDone') { wa.welcome = false; return render(); }
    if (name === 'choose') { wa.step = 'choose'; wa.error = ''; loadSdk(); return render(); }
    if (name === 'addInfo') { tab = 'Knowledge'; render(); return kn.data ? inboxAct('editInfo') : undefined; }
    if (name === 'back') { wa.step = ''; return render(); }
    if (name === 'facebook') return facebook();
    if (name === 'testPhone') return run('testPhone', { phone: (document.getElementById('rx-phone') || {}).value });
    if (name === 'goLive' && window.confirm('Turn on replies for all customers?')) return run('goLive');
    if (name === 'disconnect') return window.confirm('Disconnect WhatsApp? The receptionist will stop replying.') ? run('disconnect') : undefined;
    return inboxAct(name, v);
  }

  /* ── Owner alerts: a free app notification when a chat needs a person. ── */
  var ALERT_KEY = 'hn_rx_alerts';
  var al = {};
  function alertsHere() {
    try { return !!window.Notification && Notification.permission === 'granted' && localStorage.getItem(ALERT_KEY) === '1'; }
    catch (e) { return false; }
  }
  function alertsBlocked() { return !window.Notification || Notification.permission === 'denied'; }
  var BLOCKED = '<div class="rx-note-box">Alerts are blocked on this phone. Allow notifications for HisaabNow in your phone\'s settings. On iPhone or iPad, first add HisaabNow to the Home Screen.</div>';
  function turnAlertsOn() {
    if (al.busy) return;
    if (!window.kfRequestFCMToken) { al.error = 'The app is still loading. Please try again.'; return render(); }
    al.busy = true; al.error = '';
    /* Called straight from the tap: phones allow the permission question only then. */
    window.kfRequestFCMToken().then(function (r) {
      al.busy = false;
      if (r && r.ok) { try { localStorage.setItem(ALERT_KEY, '1'); } catch (e) {} }
      else al.error = (r && r.message) || 'Could not turn on alerts. Please try again.';
      render();
    }, function () { al.busy = false; al.error = 'Could not turn on alerts. Please try again.'; render(); });
    render();
  }
  function alertCall(action, extra, done) {
    var box = al;
    box.error = ''; box.note = '';
    call(action, extra).then(function (r) { if (box !== al) return; done(r); render(); },
      function (e) { if (box !== al) return; box.error = e.message || 'Please try again.'; render(); });
  }
  function alertPrompt() {
    if (!wa.connection || alertsHere()) return '';
    return '<div class="rx-card rx-ask"><b>Get an alert when a customer needs you</b><p>Your phone tells you when the AI cannot handle a chat.</p>' +
      (alertsBlocked() ? BLOCKED : '<button type="button" class="rx-dark" data-act="alertsOn"' + (al.busy ? ' disabled' : '') + '>Turn on alerts on this phone</button>') +
      problem(al.error) + '</div>';
  }
  function alertSettings() {
    if (!wa.connection) return '';
    if (al.on === undefined && !al.asked) { al.asked = true; alertCall('alerts', null, function (r) { al.on = r.on; }); }
    var on = al.on !== false;
    return card('<button type="button" class="rx-row rx-toggle" role="switch" aria-checked="' + on + '" data-act="alertsToggle"><span>Alert me when a chat needs a person</span><i class="rx-sw' + (on ? ' on' : '') + '" aria-hidden="true"></i></button>' +
      (!on ? '<p>Off. No alerts are sent.</p>' : alertsHere()
        ? '<p>On for this phone. Turn it on separately on each phone or iPad you use.</p><button type="button" class="rx-outline" data-act="alertsTest">Send a test alert</button>'
        : alertsBlocked() ? BLOCKED : '<button type="button" class="rx-dark" data-act="alertsOn">Turn on alerts on this phone</button>') +
      (al.note ? '<p role="status">' + esc(al.note) + '</p>' : '') + problem(al.error));
  }

  /* ── Analytics: counted on the server from real chats and bookings. ── */
  var an = { days: 7 };
  function anLoad() {
    var box = an, days = box.days;
    box.loading = true; box.error = '';
    call('analytics', { days: days }).then(function (r) { if (box !== an || box.days !== days) return; box.loading = false; box.data = r; render(); },
      function (e) { if (box !== an || box.days !== days) return; box.loading = false; box.error = e.message || 'Please try again.'; render(); });
  }
  function trend(now, before, days) {
    if (!before && !now) return '';
    if (now === before) return '<small>Same as before</small>';
    return '<small' + (now > before ? ' class="rx-up"' : '') + '>' + (now > before ? 'Up ' : 'Down ') + Math.abs(now - before) +
      ' on the ' + (days === 1 ? 'day' : days + ' days') + ' before</small>';
  }
  function tile(label, value, sub) { return '<div class="rx-card"><p>' + label + '</p><div class="rx-num">' + value + '</div>' + (sub || '') + '</div>'; }
  function share(n, of) { return of ? Math.round(n / of * 100) + '%' : '–'; }
  function dayDate(s) { return new Date(s + 'T00:00:00Z'); }
  function chart(byDay) {
    var max = Math.max.apply(null, byDay.map(function (d) { return d.n; }).concat(1)), week = byDay.length === 7;
    var name = function (d) { return dayDate(d.date).toLocaleDateString('en-GB', week ? { weekday: 'short', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
    return card('<b>Bookings by day</b><div class="rx-chart' + (week ? '' : ' rx-month') + '" role="img" aria-label="Bookings by day: ' +
      esc(byDay.map(function (d) { return name(d) + ' ' + d.n; }).join(', ')) + '">' + byDay.map(function (d) {
        return '<div' + (d.n === max ? ' class="rx-top-day"' : '') + '><span>' + (week ? d.n : '') + '</span><i style="height:' + Math.round(d.n / max * 90) + 'px"></i><small>' + (week ? name(d) : '') + '</small></div>';
      }).join('') + '</div>' + (week ? '' : '<div class="rx-row"><small>' + name(byDay[0]) + '</small><small>Most in a day: ' + max + '</small><small>' + name(byDay[byDay.length - 1]) + '</small></div>'));
  }
  function lines(rows) {
    var max = Math.max.apply(null, rows.map(function (r) { return Number(r[1]) || 0; }).concat(1));
    return rows.map(function (r) {
      return '<div class="rx-row rx-line"><span>' + esc(r[0]) + '</span><b>' + r[1] + '</b></div><div class="rx-track"><div style="width:' + Math.round((Number(r[1]) || 0) / max * 100) + '%"></div></div>';
    }).join('');
  }
  function analytics() {
    var filters = '<div class="rx-filters rx-seg">' + [[1, 'Today'], [7, '7 days'], [30, '30 days']].map(function (f) {
      return '<button type="button" class="rx-filter' + (an.days === f[0] ? ' on' : '') + '" data-act="anDays" data-v="' + f[0] + '">' + f[1] + '</button>';
    }).join('') + '</div>';
    var d = an.data;
    if (!d) {
      if (!an.loading && !an.error) anLoad();
      return filters + (an.error ? card('<b>Could not load</b>' + problem(an.error) + link('anReload', 'Try again')) : card('<p>Counting…</p>'));
    }
    if (!d.customers && !d.bookings) return filters + empty('Nothing yet', 'Analytics use real conversations and bookings only.');
    var counted = d.countedFrom ? '<p class="rx-note">AI-only share and reasons are counted from ' + esc(dayDate(d.countedFrom).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })) + '.</p>' : '';
    var r = d.reasons;
    return filters + '<div class="rx-card rx-value"><p>Value of WhatsApp bookings</p><div class="rx-num">' + inr(d.value) + '</div><small>Service prices of bookings not cancelled. Not money received, and not your total sales.</small></div>' +
      '<div class="rx-tiles">' +
      tile('Customers who messaged', d.customers, trend(d.customers, d.customersBefore, d.days)) +
      tile('Bookings on WhatsApp', d.bookings, trend(d.bookings, d.bookingsBefore, d.days)) +
      tile('Messaged and booked', share(d.customersBooked, d.customers), '<small>' + d.customersBooked + ' of ' + d.customers + '</small>') +
      tile('Handled by AI alone', share(d.aiAlone, d.customers), '<small>' + d.aiAlone + ' of ' + d.customers + '</small>') +
      '</div><div class="rx-panels">' + (d.days > 1 ? chart(d.byDay) : '') +
      card('<b>Most booked services</b>' + (d.services.length ? lines(d.services.map(function (s) { return [s.name, s.n]; })) : '<p>No bookings in this period.</p>')) +
      card('<b>Why chats needed a person</b>' + lines([['Asked for a person or complained', r.person], ['Question the AI could not answer', r.unknown], ['Change close to the visit time', r.late]]) +
        '<p>Add answers in Knowledge for questions the AI could not answer.</p>') +
      '</div>' + counted;
  }

  /* A tapped alert carries a random id, never the customer's number. */
  var wanted = '';
  try { wanted = new URLSearchParams(location.search).get('rxchat') || ''; } catch (e) {}
  function openWanted() {
    var id = wanted;
    wanted = '';
    open();
    tab = 'Chats'; ib.filter = 'all'; render();
    call('chats').then(function (r) {
      ib.chats = r.chats;
      var c = r.chats.filter(function (x) { return x.alertId === id; })[0];
      if (c) return inboxAct('goChat', c.phone);
      render();
    }, function () { refresh(); });
  }

  var VIEWS = {
    Overview: function () { return home(); },
    Chats: function () {
      if (isWide()) return wideChats();
      return ib.phone ? (ib.side ? details() : thread()) : chatList();
    },
    Bookings: function () { return bookings(); },
    Knowledge: function () {
      if (!kn.data && !kn.error) loadKnowledge();
      return kn.edit ? editor() : knowledgeList();
    },
    Automations: function () {
      if (!au.data && !au.error && !au.loading) autoCall('automations');
      if (!au.duesAsked) { au.duesAsked = true; duesCall(); }
      return automations();
    },
    Analytics: function () { return analytics(); },
    Settings: function () {
      if (wa.state === 'idle' || wa.shopId !== (shopRec() || {}).shopId) load();
      if (tp.view) return templatesScreen();
      if (wa.welcome && wa.connection) return welcome();
      if (wa.billing && wa.billing.payments[wa.receipt]) return receipt();
      return whatsapp() + alertSettings() + card('<div class="rx-row"><b>WhatsApp templates</b>' + link('tplOpen', 'Open') + '</div><p>Advanced. Your messages are already set up, so you need this only to change them or add your own.</p>') + yourPlan();
    }
  };

  function render(toEnd) {
    var el = document.getElementById('rx-ov');
    if (!el) return;
    if (ib.shopId !== (shopRec() || {}).shopId) reset();
    /* Redrawing must not throw away what the person is typing or where they scrolled to. */
    var at = document.activeElement, keep = at && el.contains(at) && at.id, sel = null;
    try { if (keep && at.selectionStart != null) sel = [at.selectionStart, at.selectionEnd]; } catch (e) {}
    var top = el.scrollTop, cols = {};
    el.querySelectorAll('[data-col]').forEach(function (c) { cols[c.dataset.col] = c.scrollTop; });
    var wide = tab === 'Chats' && isWide();
    var full = !wide && ((tab === 'Chats' && ib.phone) || (tab === 'Knowledge' && kn.edit) || (tab === 'Settings' && (tp.view || wa.welcome)) || (tab === 'Automations' && au.see));
    var rail = el.clientWidth >= 900; // iPad and desktop get a side menu instead of the top tabs
    el.classList.toggle('rx-rail', rail);
    el.querySelector('.rx-top').style.display = full && !rail ? 'none' : '';
    el.classList.toggle('rx-full', !!full); // bottom buttons sit at the foot of the screen
    el.classList.toggle('rx-wide', wide);
    el.classList.toggle('rx-an', tab === 'Analytics');
    el.classList.toggle('rx-roomy', el.clientWidth >= 700);
    el.querySelector('.rx-tabs').innerHTML = TABS.map(function (t) {
      var n = t === 'Chats' && ib.chats ? ib.chats.filter(FILTERS.need[1]).length : 0;
      return '<button type="button" data-tab="' + t + '"' + (t === tab ? ' class="on"' : '') + '>' + t + (n ? ' <span class="rx-count">' + n + '</span>' : '') + '</button>';
    }).join('');
    el.querySelector('.rx-body').innerHTML = VIEWS[tab]();
    header(el);
    el.classList.toggle('rx-lap', !rail && !!el.querySelector('.rx-body > .rx-hero:first-child'));
    var tabs = el.querySelector('.rx-tabs'), on = tabs.querySelector('.on');
    if (on && !rail && (on.offsetLeft < tabs.scrollLeft || on.offsetLeft + on.offsetWidth > tabs.scrollLeft + tabs.clientWidth)) tabs.scrollLeft = on.offsetLeft - 18;
    el.scrollTop = toEnd === true ? el.scrollHeight : top;
    el.querySelectorAll('[data-col]').forEach(function (c) {
      var chat = c.dataset.col === 'chat';
      c.scrollTop = chat && (toEnd === true || !cols.chat) ? c.scrollHeight : cols[c.dataset.col] || 0;
    });
    var back = keep && el.querySelector('#' + keep);
    if (back) { back.focus(); if (sel) { try { back.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
  }
  var LOGO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M13 11h.01M17 11h.01"/></svg>';
  /* The dark header says only what the server has confirmed about the connection. */
  function header(el) {
    var c = wa.connection, paused = wa.billing && wa.billing.state === 'paused', live = el.querySelector('.rx-live');
    var rail = el.classList.contains('rx-rail'), home = rail || tab === 'Overview';
    el.querySelector('.rx-head h1').textContent = home ? 'AI Receptionist' : tab;
    el.querySelector('.rx-shop').textContent = home ? (shopRec() || {}).name || '' : '';
    live.hidden = !(home && c && !paused);
    if (live.hidden) return;
    live.className = 'rx-live' + (c.live ? '' : ' rx-testing');
    live.textContent = (c.live ? 'On and replying' : 'Test mode') + (c.displayNumber ? ' · ' + c.displayNumber : '');
  }
  function close() { var el = document.getElementById('rx-ov'); if (el) el.remove(); }
  function open() {
    close();
    if (!ready()) return;
    tab = 'Overview';
    wa.state = 'idle';
    reset();
    var el = document.createElement('div');
    el.id = 'rx-ov';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'WhatsApp AI Receptionist');
    el.innerHTML = '<div class="rx-wrap"><div class="rx-top"><div class="rx-row rx-head"><i class="rx-logo" aria-hidden="true">' + LOGO + '</i><div class="rx-main"><h1></h1><small class="rx-shop"></small></div>' +
      '<button type="button" data-close aria-label="Close">×</button></div><div class="rx-live" hidden></div><div class="rx-tabs"></div></div><div class="rx-body"></div></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return close();
      if (b.dataset.tab) {
        tab = b.dataset.tab; tp.view = ''; au.data = null; au.error = ''; wa.receipt = null; returned = ''; an = { days: an.days }; al = {}; ib.phone = null; ib.thread = null; kn.edit = null; ib.error = '';
        render();
        if (tab === 'Chats' || tab === 'Overview') refresh();
      }
      if (b.dataset.act) act(b.dataset.act, b.dataset.v);
    });
    el.addEventListener('change', function (e) {
      if (e.target.name === 'rx-num') wa.existing = e.target.value === 'old';
      if (e.target.id === 'rx-assign') {
        var pick = e.target.options[e.target.selectedIndex];
        loadDetails('assign', { staffId: pick.value, staffName: pick.text });
      }
      if (e.target.id === 'rx-lead') loadDetails('setLead', { lead: e.target.value });
    });
    el.addEventListener('input', function (e) {
      var field = e.target.dataset.t;
      if (field === 'search') { tp.q = e.target.value; document.getElementById('rx-t-rows').innerHTML = tplRows(); }
      else if (field && tp.form) { tp.form[field] = e.target.value; document.getElementById('rx-prev').innerHTML = preview(); }
      if (e.target.id === 'rx-msg') ib.draft = e.target.value;
      if (e.target.id === 'rx-note-text') ib.note = e.target.value;
      if (e.target.id === 'rx-search') { ib.q = e.target.value; render(); }
      if (e.target.dataset.f && kn.edit) kn.edit[e.target.dataset.f] = e.target.value;
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'rx-msg') inboxAct('send');
    });
    document.body.appendChild(el);
    place();
    render();
    refresh();
    var timer = setInterval(function () {
      if (!el.isConnected) return clearInterval(timer);
      if ((tab === 'Chats' || tab === 'Overview') && !document.hidden) refresh();
    }, 8000);
  }

  /* Premium look: dark header, soft cards, avatars. Later rules win over the base ones. */
  var PREMIUM = '#rx-ov{background:#F6F3EC;color:#17130D;font:14px/1.45 Geist,system-ui,sans-serif}' +
    '#rx-ov i{font-style:normal}' +
    '#rx-ov button,#rx-ov input,#rx-ov textarea,#rx-ov select{font-family:Geist,system-ui,sans-serif}' +
    '#rx-ov .rx-wrap{padding:0 0 20px;gap:14px}' +
    '#rx-ov .rx-body{padding:0 16px;gap:12px}' +
    '#rx-ov h1{font-size:20px;letter-spacing:-.01em}' +
    '#rx-ov h2{font-size:15px;margin:6px 4px 0}' +
    '#rx-ov p{color:#5F584A}' +
    '#rx-ov .rx-body>.rx-row h1{padding-top:16px}' +
    '#rx-ov .rx-body>.rx-row h1+button{margin-top:16px}' +
    '#rx-ov .rx-top{background:#15120D;color:#fff;padding:calc(14px + env(safe-area-inset-top)) 18px 14px;border-radius:0 0 26px 26px;display:flex;flex-direction:column;gap:12px}' +
    '#rx-ov .rx-head{gap:12px}' +
    '#rx-ov .rx-head .rx-main small{color:#C9C1AE;font-size:12px}' +
    '#rx-ov .rx-head h1{color:#fff}' +
    '#rx-ov .rx-logo{flex:none;width:40px;height:40px;border-radius:12px;background:#E9BD55;color:#15120D;display:flex;align-items:center;justify-content:center}' +
    '#rx-ov button[data-close]{flex:none;width:44px;height:44px;padding:0;border:1px solid #3A342A;border-radius:14px;color:#fff;font-size:22px;font-weight:400}' +
    '#rx-ov .rx-live{align-self:flex-start;display:flex;align-items:center;gap:8px;background:#1F2A1F;border:1px solid #2F4A33;border-radius:99px;padding:6px 12px;font-size:12px;font-weight:600;color:#A8E6B8}' +
    '#rx-ov .rx-live[hidden]{display:none}' +
    '#rx-ov .rx-live::before{content:\'\';width:8px;height:8px;border-radius:50%;background:#3DD46A}' +
    '#rx-ov .rx-live.rx-testing{background:#2E2614;border-color:#5A481A;color:#F2D58A}' +
    '#rx-ov .rx-live.rx-testing::before{background:#E9BD55}' +
    '#rx-ov .rx-tabs{margin:0 -18px;padding:0 18px;gap:4px;position:relative;scrollbar-width:none}' +
    '#rx-ov .rx-tabs::-webkit-scrollbar{display:none}' +
    '#rx-ov .rx-tabs button{color:#D8D1C0;font-weight:600;border-radius:99px;min-height:40px;padding:8px 14px}' +
    '#rx-ov .rx-tabs button.on{background:#E9BD55;color:#15120D;font-weight:700}' +
    '#rx-ov .rx-count{background:#E5484D;color:#fff;font-size:11px}' +
    '#rx-ov.rx-lap .rx-top{padding-bottom:66px}' +
    '#rx-ov.rx-lap .rx-body>.rx-hero:first-child{margin-top:-62px;position:relative}' +
    '#rx-ov .rx-card{border:0;border-radius:18px;padding:16px;box-shadow:0 1px 2px rgba(60,45,10,.05),0 10px 26px -18px rgba(60,45,10,.4)}' +
    '#rx-ov .rx-card.rx-need{background:#FDEDEC;box-shadow:none;border:1px solid #F5CBC8}' +
    '#rx-ov .rx-card.rx-ask{border:2px solid #E9BD55}' +
    '#rx-ov .rx-card.rx-now{border:2px solid #15120D}' +
    '#rx-ov button.rx-card{background:#fff;border:0}' +
    '#rx-ov .rx-pill{background:#F1ECE0;font-weight:700;white-space:nowrap}' +
    '#rx-ov .rx-ai{background:#E3F4E8;color:#10663A}' +
    '#rx-ov .rx-wait{background:#FBF1D6;color:#6E5510}' +
    '#rx-ov .rx-need{background:#FDE8E8;color:#A61B20}' +
    '#rx-ov .rx-you{background:#15120D;color:#fff}' +
    '#rx-ov button{min-height:40px}' +
    '#rx-ov button.rx-gold{background:#E9BD55;color:#15120D;border-radius:14px;font-size:15px;font-weight:800;min-height:48px}' +
    '#rx-ov button.rx-dark,#rx-ov a.rx-dark{background:#15120D;color:#fff;border-radius:14px}' +
    '#rx-ov button.rx-outline{border:1px solid #D8CFB8;background:#fff;border-radius:14px;min-height:48px}' +
    '#rx-ov button.rx-link{color:#7C5E0C;text-underline-offset:3px}' +
    '#rx-ov a{color:#7C5E0C}' +
    '#rx-ov button.rx-back{border:1px solid #E3DBC7;background:#fff;border-radius:12px}' +
    '#rx-ov button.rx-filter{border:1px solid #E3DBC7;border-radius:99px;font-weight:600;padding:8px 16px}' +
    '#rx-ov button.rx-filter.on{background:#15120D;border-color:#15120D;color:#fff}' +
    '#rx-ov .rx-body>.rx-filters{padding-top:2px}' +
    '#rx-ov .rx-seg{background:#EAE4D4;border-radius:14px;padding:4px;gap:4px;flex-wrap:nowrap}' +
    '#rx-ov .rx-seg button.rx-filter{flex:1;border:0;background:transparent;border-radius:11px}' +
    '#rx-ov .rx-seg button.rx-filter.on{background:#15120D}' +
    '#rx-ov input:not([type=radio]),#rx-ov textarea,#rx-ov select{border-color:#E3DBC7;border-radius:14px;background:#fff}' +
    '#rx-ov input[type=tel]{border-radius:14px}' +
    '#rx-ov input[readonly]{background:#F1ECE0}' +
    '#rx-ov input:focus,#rx-ov textarea:focus,#rx-ov select:focus,#rx-ov button:focus-visible{outline:2px solid #C99A2E;outline-offset:1px}' +
    '#rx-ov .rx-sw.on{background:#15803D}' +
    '#rx-ov .rx-num{font-size:28px;font-weight:800;letter-spacing:-.02em}' +
    '#rx-ov .rx-note-box{background:#FFF6DC;border:1px solid #EBD18A;border-radius:18px;padding:14px 16px}' +
    '#rx-ov .rx-quote{background:#F8F6F0;border-radius:14px}' +
    '#rx-ov .rx-line{margin-top:10px}' +
    '#rx-ov .rx-meter{background:#F1ECE0;border-radius:99px}' +
    '#rx-ov .rx-meter div{background:#C99A2E;border-radius:99px}' +
    '#rx-ov .rx-list{background:#fff;border-radius:20px;padding:0 14px;box-shadow:0 1px 2px rgba(60,45,10,.05),0 10px 26px -18px rgba(60,45,10,.4)}' +
    '#rx-ov .rx-row-av{display:flex;align-items:center;gap:12px;padding:13px 0}' +
    '#rx-ov .rx-list>*+*{border-top:1px solid #F1ECE0}' +
    '#rx-ov .rx-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;text-align:left}' +
    '#rx-ov .rx-main b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#rx-ov .rx-list button.rx-chat{width:100%;border-radius:0;flex-direction:row;align-items:flex-start}' +
    '#rx-ov button.rx-chat.rx-row-av{flex-direction:row;align-items:center}' +
    '#rx-ov .rx-list button.rx-chat.rx-row-av{align-items:flex-start}' +
    '#rx-ov button.rx-card.rx-chat.rx-row-av{padding:12px 14px}' +
    '#rx-ov .rx-chat .rx-tags{margin-top:4px}' +
    '#rx-ov .rx-time{font-size:12px;color:#6A6354;white-space:nowrap}' +
    '#rx-ov .rx-hot .rx-time{color:#8A6A14;font-weight:700}' +
    '#rx-ov .rx-list button.rx-chat.sel{border:0;background:#FFF6DC;box-shadow:0 0 0 10px #FFF6DC;border-radius:8px}' +
    '#rx-ov .rx-av{flex:none;width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px}' +
    '#rx-ov .rx-t0{background:#FBE3D6;color:#9A3B12}' +
    '#rx-ov .rx-t1{background:#E2ECFA;color:#1D4A86}' +
    '#rx-ov .rx-t2{background:#E3F4E8;color:#10663A}' +
    '#rx-ov .rx-t3{background:#EFE8FA;color:#55309A}' +
    '#rx-ov button.rx-open{flex:none;background:#15120D;color:#fff;border-radius:12px;min-height:44px;padding:0 18px}' +
    '#rx-ov .rx-slot{flex:none;width:74px;border-radius:12px;background:#FBF1D6;text-align:center;padding:7px 2px;display:flex;flex-direction:column}' +
    '#rx-ov .rx-slot b{font-size:15px;font-weight:800}' +
    '#rx-ov .rx-slot small{font-size:11px;color:#6E5510;font-weight:600}' +
    '#rx-ov .rx-hero{padding:18px;box-shadow:0 14px 34px -16px rgba(60,45,10,.4)}' +
    '#rx-ov .rx-eyebrow{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8A6A14}' +
    '#rx-ov .rx-big{display:flex;align-items:flex-end;gap:10px;margin-top:4px}' +
    '#rx-ov .rx-big b{font-size:46px;line-height:1;font-weight:800;letter-spacing:-.03em}' +
    '#rx-ov .rx-big span{padding-bottom:5px;color:#5F584A;font-weight:600}' +
    '#rx-ov .rx-mini{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:16px;border-top:1px solid #EFE9DB;padding-top:12px}' +
    '#rx-ov .rx-mini div{display:flex;flex-direction:column}' +
    '#rx-ov .rx-mini div+div{border-left:1px solid #EFE9DB;padding-left:14px}' +
    '#rx-ov .rx-mini b{font-size:22px}' +
    '#rx-ov .rx-mini span{font-size:12px;color:#6A6354}' +
    '#rx-ov .rx-mini .rx-hot b{color:#C4292F}' +
    '#rx-ov .rx-th{display:flex;align-items:center;gap:10px}' +
    '#rx-ov .rx-th h1{font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#rx-ov .rx-th small{font-size:12px;color:#6A6354}' +
    '#rx-ov .rx-th i.rx-av{width:42px;height:42px}' +
    '#rx-ov:not(.rx-rail).rx-full .rx-body>.rx-th{background:#15120D;color:#fff;margin:0 -16px;padding:calc(12px + env(safe-area-inset-top)) 14px 12px;position:sticky;top:0;z-index:2}' +
    '#rx-ov:not(.rx-rail).rx-full .rx-th small{color:#C9C1AE}' +
    '#rx-ov:not(.rx-rail).rx-full .rx-th button{border:1px solid #3A342A;background:transparent;color:#E9BD55;border-radius:14px;min-width:44px;min-height:44px;text-decoration:none;flex:none}' +
    '#rx-ov:not(.rx-rail).rx-full .rx-th button.rx-back{color:#fff;font-size:22px;font-weight:400;padding:0}' +
    '#rx-ov .rx-state{display:flex;justify-content:center}' +
    '#rx-ov .rx-msgs{gap:8px}' +
    '#rx-ov .rx-msg{border:0;border-radius:4px 18px 18px 18px;padding:10px 13px;max-width:80%;box-shadow:0 2px 6px -3px rgba(60,45,10,.3)}' +
    '#rx-ov .rx-msg.out{background:#2A241A;color:#fff;border-radius:18px 4px 18px 18px}' +
    '#rx-ov .rx-msg small{color:#7A725F;text-align:right;font-size:11px}' +
    '#rx-ov .rx-msg.out small{color:#E9BD55;font-weight:600}' +
    '#rx-ov .rx-bar{background:#fff;border-radius:22px 22px 0 0;margin:0 -16px -20px;padding:14px 16px calc(14px + env(safe-area-inset-bottom));box-shadow:0 -10px 24px -18px rgba(60,45,10,.5)}' +
    '#rx-ov .rx-bar button.rx-gold{margin-top:0}' +
    '#rx-ov .rx-bar p{text-align:center;font-size:13px}' +
    '#rx-ov .rx-value{background:#FFF6DC;border:1px solid #EBD18A}' +
    '#rx-ov .rx-value p{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#7C5E0C;margin:0}' +
    '#rx-ov .rx-value .rx-num{font-size:40px}' +
    '#rx-ov .rx-value small{color:#6E5510}' +
    '#rx-ov .rx-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}' +
    '#rx-ov.rx-roomy .rx-tiles{grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}' +
    '#rx-ov .rx-tiles p{margin:0}' +
    '#rx-ov .rx-chart i{background:#EBDDB2;border-radius:7px}' +
    '#rx-ov .rx-chart .rx-top-day i{background:#15120D}' +
    '#rx-ov .rx-chart.rx-month i{border-radius:3px}' +
    '#rx-ov .rx-track{height:8px;border-radius:99px;background:#F1ECE0;margin-top:5px}' +
    '#rx-ov .rx-track div{height:8px;border-radius:99px;background:#C99A2E}' +
    '#rx-ov.rx-rail .rx-wrap{max-width:none;display:grid;grid-template-columns:216px minmax(0,1fr);gap:0;padding:0;min-height:100%;align-items:start}' +
    '#rx-ov.rx-rail .rx-top{grid-column:1;border-radius:0;height:100vh;height:100dvh;box-sizing:border-box;position:sticky;top:0;padding:18px 12px;overflow:auto;gap:14px}' +
    '#rx-ov.rx-rail .rx-head{display:contents}' +
    '#rx-ov.rx-rail .rx-logo{order:0;align-self:flex-start}' +
    '#rx-ov.rx-rail .rx-head .rx-main{order:1;flex:none}' +
    '#rx-ov.rx-rail button[data-close]{order:5;width:100%;flex:none;font-size:0;font-weight:600}' +
    '#rx-ov.rx-rail button[data-close]::after{content:\'Close\';font-size:13px}' +
    '#rx-ov.rx-rail .rx-tabs{order:3;flex:1 0 auto;flex-direction:column;overflow:visible;margin:0;padding:0}' +
    '#rx-ov.rx-rail .rx-tabs button{text-align:left;border-radius:12px;padding:10px 12px}' +
    '#rx-ov.rx-rail .rx-live{order:4;align-self:stretch;border-radius:14px;flex:none}' +
    '#rx-ov.rx-rail .rx-body{grid-column:2;width:100%;max-width:760px;margin:0 auto;box-sizing:border-box;padding:20px 24px}' +
    '#rx-ov.rx-rail.rx-an .rx-body{max-width:1100px}' +
    '#rx-ov.rx-rail .rx-body>.rx-row h1,#rx-ov.rx-rail .rx-body>.rx-row h1+button{padding-top:0;margin-top:0}' +
    '#rx-ov.rx-rail .rx-bar{margin:0;border-radius:18px;bottom:12px}' +
    '#rx-ov.rx-rail.rx-wide .rx-wrap{height:100%;min-height:0;padding:0;align-items:stretch;grid-template-rows:minmax(0,1fr)}' +
    '#rx-ov.rx-rail.rx-wide .rx-body{max-width:none;padding:0;min-height:0;height:100%}' +
    '#rx-ov.rx-rail.rx-wide .rx-head,#rx-ov.rx-rail.rx-wide .rx-tabs{padding:0}' +
    '#rx-ov.rx-rail .rx-cols{grid-template-columns:minmax(240px,300px) minmax(0,1fr) minmax(220px,270px);border-top:0;height:100%}' +
    '#rx-ov .rx-col{padding:16px}' +
    '#rx-ov .rx-col+.rx-col{border-color:#EAE3D2}' +
    '#rx-ov .rx-col[data-col=list]{background:#fff}' +
    '#rx-ov .rx-col[data-col=list] .rx-list{box-shadow:none;padding:0}' +
    '#rx-ov .rx-col[data-col=chat]{background:#EFE9DC}' +
    '#rx-ov .rx-col .rx-bar{border-radius:18px;margin:auto 0 0}';

  function mount() {
    var css = document.createElement('style');
    css.textContent =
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
      '#rx-ov a.rx-dark{display:flex;justify-content:center;align-items:center;min-height:48px;border-radius:12px;color:#fff;background:#111;text-decoration:none;font-weight:700}' +
      '#rx-ov button.rx-link{text-decoration:underline;color:#6b5310}' +
      '#rx-ov input[type=tel]{box-sizing:border-box;width:100%;padding:12px;margin-top:8px;border:1px solid #d8cfb5;border-radius:10px;font-size:16px}' +
      '#rx-ov .rx-opt{display:flex;gap:10px;cursor:pointer}#rx-ov .rx-err{color:#9b1c1c}' +
      '#rx-ov .rx-filters{display:flex;gap:8px}#rx-ov button.rx-filter{border:1px solid #d9d2c0;background:#fff;min-height:44px}#rx-ov button.rx-filter.on{background:#111;color:#fff}' +
      '#rx-ov button.rx-chat{display:flex;flex-direction:column;gap:4px;text-align:left;font-weight:400;font-size:14px;align-items:stretch}' +
      '#rx-ov .rx-last{color:#5c5648;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#rx-ov .rx-chat .rx-pill{align-self:flex-start}' +
      '#rx-ov .rx-toggle{width:100%;min-height:44px;background:transparent;border:0;padding:0;font:inherit;font-weight:700;color:#111;text-align:left}' +
      '#rx-ov .rx-sw{flex:none;width:46px;height:28px;border-radius:20px;background:#b9b3a4;display:flex;align-items:center;padding:0 3px;box-sizing:border-box}' +
      '#rx-ov .rx-sw::after{content:"";width:22px;height:22px;border-radius:50%;background:#fff}#rx-ov .rx-sw.on{background:#0f6b3c;justify-content:flex-end}' +
      '#rx-ov .rx-wait{background:#fff1c9;color:#6b5200}' +
      '#rx-ov .rx-quote{background:#f1ecdd;border-radius:10px;padding:10px}' +
      '#rx-ov .rx-need{background:#fbe4e0;color:#8f1d12}#rx-ov .rx-ai{background:#e2f1e8;color:#0b5a32}#rx-ov .rx-you{background:#111;color:#fff}' +
      '#rx-ov button.rx-back{border:1px solid #d9d2c0;background:#fff;min-height:44px}' +
      '#rx-ov .rx-msgs{display:flex;flex-direction:column;gap:8px}#rx-ov .rx-msg{align-self:flex-start;max-width:80%;background:#fff;border:1px solid #ece5d3;border-radius:14px;padding:10px 12px;white-space:pre-wrap;overflow-wrap:anywhere}' +
      '#rx-ov .rx-msg.out{align-self:flex-end;background:#f3e6bc;border-color:#f3e6bc}#rx-ov .rx-msg small{display:block;color:#4f4a3d;font-size:12px}' +
      '#rx-ov .rx-bar{position:sticky;bottom:0;background:#FBF7EE;padding:10px 0;display:flex;flex-direction:column;gap:8px}' +
      '#rx-ov .rx-send{display:flex;gap:8px}#rx-ov .rx-send input{flex:1;min-width:0}#rx-ov .rx-send button.rx-gold{width:auto;margin:0}' +
      '#rx-ov input:not([type=tel]):not([type=radio]),#rx-ov textarea{box-sizing:border-box;width:100%;padding:12px;border:1px solid #d8cfb5;border-radius:12px;font:16px/1.45 system-ui,sans-serif;background:#fff;color:#111}' +
      '#rx-ov .rx-line{margin-top:6px}' +
      '#rx-ov .rx-filters{flex-wrap:wrap}#rx-ov .rx-tags{display:flex;align-items:center;gap:8px;flex-wrap:wrap}' +
      '#rx-ov .rx-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}#rx-ov .rx-num{font-size:26px;font-weight:700}' +
      '#rx-ov select{box-sizing:border-box;width:100%;min-height:44px;padding:0 10px;border:1px solid #d8cfb5;border-radius:12px;background:#fff;color:#111;font:16px system-ui,sans-serif}' +
      '#rx-ov .rx-stack{display:flex;flex-direction:column;gap:10px}#rx-ov .rx-two{display:grid;grid-template-columns:minmax(0,1fr);gap:16px}' +
      '#rx-ov.rx-roomy .rx-two{grid-template-columns:repeat(2,minmax(0,1fr))}#rx-ov .rx-three{grid-template-columns:repeat(3,minmax(0,1fr))}' +
      '#rx-ov .rx-chips{display:flex;flex-wrap:wrap;gap:6px}#rx-ov button.rx-chip{background:#efe8d6;border-radius:20px;font-size:12px;min-height:36px;padding:6px 12px}' +
      '#rx-ov .rx-wa{background:#ede3d5;border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px;overflow-wrap:anywhere}' +
      '#rx-ov .rx-bub{background:#fff;border-radius:4px 14px 14px 14px;padding:10px 12px;max-width:320px}#rx-ov .rx-bub small{display:block;color:#5c5648;font-size:12px;margin-top:4px}' +
      '#rx-ov .rx-key{background:#fff;border-radius:10px;padding:8px;text-align:center;max-width:320px;color:#0b5a9a;font-weight:700}' +
      '#rx-ov input[readonly]{background:#f1ecdd}#rx-ov .rx-grid button.rx-dark,#rx-ov .rx-grid button.rx-outline{margin-top:0;min-height:48px}#rx-ov button.rx-card{width:100%;border:1px solid #e8dfc8;background:#fff}' +
      '#rx-ov .rx-card.rx-need{background:#fbe4e0}#rx-ov .rx-card.rx-need p{color:#8f1d12}' +
      '#rx-ov .rx-quote small{display:block;color:#4f4a3d;font-size:12px}' +
      '#rx-ov.rx-wide{overflow:hidden}#rx-ov.rx-wide .rx-wrap{max-width:none;height:100%;box-sizing:border-box;padding:10px 0 0}' +
      '#rx-ov.rx-wide .rx-head,#rx-ov.rx-wide .rx-tabs{padding:0 16px}#rx-ov.rx-wide .rx-tabs{flex:none}#rx-ov.rx-wide .rx-body{flex:1;min-height:0}' +
      '#rx-ov .rx-cols{flex:1;min-height:0;display:grid;grid-template-columns:290px minmax(0,1fr) 300px;grid-template-rows:minmax(0,1fr);border-top:1px solid #e8dfc8}' +
      '#rx-ov .rx-col{display:flex;flex-direction:column;gap:10px;overflow:auto;padding:12px;min-height:0}#rx-ov .rx-col>*{flex:none}' +
      '#rx-ov .rx-col+.rx-col{border-left:1px solid #e8dfc8}#rx-ov .rx-side{background:#fff}#rx-ov .rx-col .rx-bar{margin-top:auto}' +
      '#rx-ov button.rx-chat.sel{border:2px solid #111}' +
      '#rx-ov button.rx-dark{display:block;width:100%;background:#111;color:#fff;min-height:48px;margin-top:8px;font-size:15px}' +
      '#rx-ov .rx-card.rx-ask{border:2px solid #d4a72c}#rx-ov .rx-count{background:#b42318;color:#fff;border-radius:10px;padding:1px 7px}' +
      '#rx-ov.rx-an .rx-wrap{max-width:1200px}#rx-ov .rx-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}' +
      '#rx-ov .rx-panels{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:10px;align-items:start}' +
      '#rx-ov .rx-tabs button{white-space:nowrap;flex:none}#rx-ov:not(.rx-roomy) .rx-value{grid-column:1/-1}' +
      '#rx-ov .rx-tiles small,#rx-ov .rx-chart small,#rx-ov .rx-panels .rx-row small{color:#5c5648}#rx-ov .rx-tiles small.rx-up{color:#0b5a32;font-weight:700}' +
      '#rx-ov .rx-chart{display:flex;align-items:flex-end;gap:6px;margin-top:8px;text-align:center}#rx-ov .rx-chart>div{flex:1;display:flex;flex-direction:column;justify-content:flex-end;min-width:0}' +
      '#rx-ov .rx-chart i{display:block;background:#d4a72c;border-radius:4px;min-height:2px}#rx-ov .rx-chart.rx-month{gap:2px}' +
      '#rx-ov .rx-price{font-size:34px;font-weight:700}#rx-ov .rx-note-box{background:#fff1c9;color:#5a4400;border-radius:14px;padding:12px}#rx-ov .rx-note-box p{color:#5a4400}' +
      '#rx-ov .rx-card.rx-now{border:2px solid #111}' +
      '#rx-ov .rx-card.rx-full-use .rx-num{color:#9b1c12}#rx-ov .rx-card.rx-full-use .rx-meter div{background:#9b1c12}' +
      '#rx-ov .rx-meter{height:10px;border-radius:6px;background:#efe8d6;margin-top:8px;overflow:hidden}#rx-ov .rx-meter div{height:10px;background:#111}' +
      '#rx-ov.rx-full .rx-wrap{min-height:100%;box-sizing:border-box}#rx-ov.rx-full .rx-body{flex:1}#rx-ov.rx-full .rx-bar{margin-top:auto}';
    css.textContent += PREMIUM;
    document.head.appendChild(css);
    var sync = function () {
      var show = ready();
      ['hnd-nav-receptionist', 'more-receptionist-entry'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.style.display = show ? '' : 'none';
      });
      place();
      if (wanted && show) { history.replaceState(null, '', location.pathname); openWanted(); }
      if (returned && show && !reopened) {
        reopened = true;
        history.replaceState(null, '', location.pathname);
        open();
      }
    };
    var reopened = false;
    sync();
    setInterval(sync, 1000);
    window.addEventListener('resize', place);
    /* Choosing anything else in the left menu leaves the receptionist. */
    document.addEventListener('click', function (e) {
      var item = e.target.closest && e.target.closest('.hnd-nav-item');
      if (item && item.id !== 'hnd-nav-receptionist') close();
    }, true);
  }

  /* On desktop the screen opens beside the left menu, not over it. */
  function place() {
    var el = document.getElementById('rx-ov');
    if (!el) return;
    var side = document.querySelector('.hnd-sb');
    el.style.left = side && side.getClientRects().length ? Math.max(0, side.getBoundingClientRect().right) + 'px' : '0px';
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

  window.HNReceptionist = { open: open, close: close };
  if (on) mount();
  /* An alert tapped while the app is already open. */
  if (on && navigator.serviceWorker) {
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.rxchat && ready()) { wanted = String(e.data.rxchat); openWanted(); }
    });
    if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();
  }
})();

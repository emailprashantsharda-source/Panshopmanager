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

  /* ── Chats and knowledge ──────────────────────────────────────────── */
  var ib, kn, au;
  function reset() {
    var id = (shopRec() || {}).shopId;
    ib = { shopId: id, chats: null, filter: 'all', phone: null, thread: null, draft: '', error: '', busy: false, loading: false };
    kn = { shopId: id, data: null, edit: null, error: '', busy: false, loading: false };
    au = { shopId: id, data: null, error: '', busy: false, loading: false };
  }
  function typing() { var el = document.activeElement; return !!el && el.id === 'rx-msg'; }
  function refresh() {
    var box = ib, phone = box.phone;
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

  /* ── Reminders ────────────────────────────────────────────────────── */
  function autoCall(action, extra) {
    var box = au;
    if (box.busy || box.loading) return;
    box[action === 'reminders' ? 'loading' : 'busy'] = true; box.error = '';
    var done = function () { box.loading = false; box.busy = false; };
    call(action, extra).then(function (r) { done(); if (box !== au) return; box.data = r; render(); },
      function (e) { done(); if (box !== au) return; box.error = e.message || 'Please try again.'; render(); });
    if (action !== 'reminders') render();
  }
  function toggle(key, label, on) {
    return '<button type="button" class="rx-row rx-toggle" role="switch" aria-checked="' + on + '" data-act="remToggle" data-v="' + key + '"' +
      (au.busy ? ' disabled' : '') + '><span>' + label + '</span><i class="rx-sw' + (on ? ' on' : '') + '" aria-hidden="true"></i></button>';
  }
  function automations() {
    var d = au.data;
    if (!d) {
      return au.error ? card('<b>Could not load reminders</b>' + problem(au.error) + link('remReload', 'Try again')) : card('<p>Loading…</p>');
    }
    var state = { NOT_SUBMITTED: ['Not sent to Meta yet', 'rx-need'], PENDING: ['Waiting for Meta approval', 'rx-wait'],
      APPROVED: ['Approved by Meta', 'rx-ai'], REJECTED: ['Rejected by Meta', 'rx-need'] }[d.status] || ['Meta status: ' + d.status.toLowerCase(), 'rx-need'];
    var next = !d.connected ? '<p>Connect your WhatsApp number in Settings first.</p>'
      : d.status === 'APPROVED' ? ''
      : '<p>Reminders start only after Meta approves this message.</p>' +
        (d.status === 'NOT_SUBMITTED' ? '<button type="button" class="rx-gold" data-act="remSubmit"' + (au.busy ? ' disabled' : '') + '>' +
          (au.busy ? 'Sending…' : 'Send to Meta for approval') + '</button>' : link('remReload', 'Check again'));
    return card(toggle('day', 'Day before, 6 PM', d.day) + toggle('soon', '2 hours before', d.soon)) +
      card('<b>Message</b><div class="rx-quote">Reminder from [Salon name]: your [service] is on [date] at [time].</div>' +
        '<div><span class="rx-pill ' + state[1] + '">' + esc(state[0]) + '</span></div>' + (d.reason ? '<p>Reason: ' + esc(d.reason) + '</p>' : '') + next) +
      problem(au.error) +
      card('<b>Before reminders can be sent</b><p>Add a payment method with Meta. Meta charges you for each reminder.</p>' +
        '<a href="https://business.facebook.com/wa/manage/home/" target="_blank" rel="noopener">Add payment method</a>') +
      '<p class="rx-note">Reminders go to customers who booked on WhatsApp. Customers who reply STOP get no more.</p>';
  }

  function when(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return d.toDateString() === new Date().toDateString()
      ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
      : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  function who(c) { return esc(c.name || '+' + c.phone); }
  function pill(c) {
    if (c.needsHuman) return '<span class="rx-pill rx-need">Needs you</span>';
    return c.yours ? '<span class="rx-pill rx-you">You are replying</span>' : '<span class="rx-pill rx-ai">AI replying</span>';
  }
  function problem(text) { return text ? '<p class="rx-err" role="alert">' + esc(text) + '</p>' : ''; }
  function head(title, act) {
    return '<div class="rx-row"><h1>' + title + '</h1><button type="button" class="rx-back" data-act="' + act + '">Back</button></div>';
  }

  function chatList() {
    if (!ib.chats) {
      return ib.error ? card('<b>Could not load chats</b>' + problem(ib.error) + link('chatReload', 'Try again')) : card('<p>Loading chats…</p>');
    }
    var need = ib.chats.filter(function (c) { return c.needsHuman; });
    var rows = ib.filter === 'need' ? need : ib.chats;
    var f = function (v, label) { return '<button type="button" class="rx-filter' + (ib.filter === v ? ' on' : '') + '" data-act="filter" data-v="' + v + '">' + label + '</button>'; };
    return '<div class="rx-filters">' + f('all', 'All') + f('need', 'Needs you (' + need.length + ')') + '</div>' +
      (rows.length ? rows.map(function (c) {
        return '<button type="button" class="rx-card rx-chat" data-act="openChat" data-v="' + esc(c.phone) + '"><span class="rx-row"><b>' + who(c) + '</b><span>' + when(c.at) +
          '</span></span><span class="rx-last">' + esc(c.lastText) + '</span>' + pill(c) + '</button>';
      }).join('') : empty(ib.filter === 'need' ? 'Nothing needs you' : 'No chats yet', 'Customer messages will show here.')) +
      '<p class="rx-note">Customers who ask for a person, complain, or want to change a booking less than 2 hours before it show as Needs you.</p>';
  }

  function thread() {
    var t = ib.thread;
    if (!t) return head('Chat', 'chatBack') + (ib.error ? problem(ib.error) : '<p>Loading…</p>');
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
    return head(who(c), 'chatBack') + '<div>' + pill(c) + '</div><div class="rx-msgs">' + msgs + '</div><div class="rx-bar">' + problem(ib.error) + bar + '</div>';
  }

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
    if (name === 'openChat') { ib.phone = v; ib.thread = null; ib.draft = ''; ib.error = ''; render(); return refresh(); }
    if (name === 'chatBack') { ib.phone = null; ib.thread = null; ib.error = ''; render(); return refresh(); }
    if (name === 'chatReload') { ib.error = ''; render(); return refresh(); }
    if (name === 'takeover' || name === 'giveBack') return chatAct(name);
    if (name === 'send') return ib.draft.trim() ? chatAct('send', { text: ib.draft }) : undefined;
    if (name === 'knReload') { loadKnowledge(); return render(); }
    if (name === 'remReload') { autoCall('reminders'); return render(); }
    if (name === 'remSubmit') return autoCall('submitReminder');
    if (name === 'remToggle' && au.data) {
      var want = { day: au.data.day, soon: au.data.soon };
      want[v] = !want[v];
      return autoCall('saveReminders', want);
    }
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
    if (name === 'choose') { wa.step = 'choose'; wa.error = ''; loadSdk(); return render(); }
    if (name === 'addInfo') { tab = 'Knowledge'; render(); return kn.data ? inboxAct('editInfo') : undefined; }
    if (name === 'back') { wa.step = ''; return render(); }
    if (name === 'facebook') return facebook();
    if (name === 'testPhone') return run('testPhone', { phone: (document.getElementById('rx-phone') || {}).value });
    if (name === 'goLive' && window.confirm('Turn on replies for all customers?')) return run('goLive');
    if (name === 'disconnect') return window.confirm('Disconnect WhatsApp? The receptionist will stop replying.') ? run('disconnect') : undefined;
    return inboxAct(name, v);
  }

  var VIEWS = {
    Overview: function () {
      return card('<b>' + waBookings().length + '</b><p>Appointments booked on WhatsApp</p>') +
        empty('No conversations yet', 'Figures appear after your WhatsApp number is connected.');
    },
    Chats: function () { return ib.phone ? thread() : chatList(); },
    Bookings: function () {
      var b = waBookings();
      if (!b.length) return empty('No WhatsApp bookings yet', 'Bookings made by the AI will also appear in Appointments.');
      return b.map(function (a) {
        return card('<b>' + esc(a.svc) + '</b><p>' + esc(a.date) + ' · ' + esc(a.time) + ' · ' + esc(a.name) + '</p>');
      }).join('');
    },
    Knowledge: function () {
      if (!kn.data && !kn.error) loadKnowledge();
      return kn.edit ? editor() : knowledgeList();
    },
    Automations: function () {
      if (!au.data && !au.error) autoCall('reminders');
      return automations();
    },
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

  function render(toEnd) {
    var el = document.getElementById('rx-ov');
    if (!el) return;
    if (ib.shopId !== (shopRec() || {}).shopId) reset();
    var focused = typing(), top = el.scrollTop;
    var full = (tab === 'Chats' && ib.phone) || (tab === 'Knowledge' && kn.edit);
    el.querySelector('.rx-head').style.display = full ? 'none' : '';
    el.querySelector('.rx-tabs').style.display = full ? 'none' : '';
    el.classList.toggle('rx-full', !!full); // bottom buttons sit at the foot of the screen
    el.querySelector('.rx-tabs').innerHTML = TABS.map(function (t) {
      return '<button type="button" data-tab="' + t + '"' + (t === tab ? ' class="on"' : '') + '>' + t + '</button>';
    }).join('');
    el.querySelector('.rx-body').innerHTML = VIEWS[tab]();
    el.scrollTop = toEnd === true ? el.scrollHeight : top;
    var msg = focused && el.querySelector('#rx-msg');
    if (msg) { msg.focus(); msg.setSelectionRange(msg.value.length, msg.value.length); }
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
    el.innerHTML = '<div class="rx-wrap"><div class="rx-row rx-head"><h1>AI Receptionist</h1><button type="button" data-close>Close</button></div><div class="rx-tabs"></div><div class="rx-body"></div></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-close')) return close();
      if (b.dataset.tab) {
        tab = b.dataset.tab; ib.phone = null; ib.thread = null; kn.edit = null; ib.error = '';
        render();
        if (tab === 'Chats') refresh();
      }
      if (b.dataset.act) act(b.dataset.act, b.dataset.v);
    });
    el.addEventListener('change', function (e) {
      if (e.target.name === 'rx-num') wa.existing = e.target.value === 'old';
    });
    el.addEventListener('input', function (e) {
      if (e.target.id === 'rx-msg') ib.draft = e.target.value;
      if (e.target.dataset.f && kn.edit) kn.edit[e.target.dataset.f] = e.target.value;
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.id === 'rx-msg') inboxAct('send');
    });
    document.body.appendChild(el);
    place();
    render();
    var timer = setInterval(function () {
      if (!el.isConnected) return clearInterval(timer);
      if (tab === 'Chats' && !document.hidden) refresh();
    }, 8000);
  }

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
      '#rx-ov.rx-full .rx-wrap{min-height:100%;box-sizing:border-box}#rx-ov.rx-full .rx-body{flex:1}#rx-ov.rx-full .rx-bar{margin-top:auto}';
    document.head.appendChild(css);
    var sync = function () {
      var show = ready();
      ['hnd-nav-receptionist', 'more-receptionist-entry'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.style.display = show ? '' : 'none';
      });
      place();
    };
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

  window.HNReceptionist = { open: open, close: close, plans: PLANS };
  if (on) mount();
})();

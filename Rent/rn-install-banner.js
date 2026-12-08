/* RentalNow — install banner for the PUBLIC pages (guides, software pages, /hi/).
   The app itself (index.html) has its own banner that waits until the shop is logged in;
   this is the same idea for people who arrive from search or WhatsApp and have not
   opened the app yet.

   Android Chrome : Chrome fires `beforeinstallprompt` (needs the manifest link on the page).
                    We hold the event and fire it when the reader taps Install = one tap.
   iPhone Safari  : no such event exists; the banner opens the how-to page instead.
   In-app browsers: (WhatsApp, Instagram, Facebook) cannot install at all; the banner opens
                    the how-to page, which says "open in Chrome / Safari".
   Never shown: when already installed, or for 7 days after a dismiss (same key as the app). */
(function () {
  if (window.__rnInstallBanner) return;
  window.__rnInstallBanner = true;

  var SNOOZE_KEY = 'rn_inst_snooze', SNOOZE_DAYS = 7;
  var ua = navigator.userAgent;
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var inApp = /FBAN|FBAV|Instagram|Line\/|WhatsApp/i.test(ua) || /; wv\)/i.test(ua);
  var isMobile = /android|iphone|ipad|ipod|mobile/i.test(ua) || isIOS;
  var hi = (document.documentElement.lang || '').toLowerCase().indexOf('hi') === 0;
  var slug = (location.pathname.replace(/\/+$/, '').split('/').pop() || 'home').replace(/\.html$/, '').replace(/[^a-z0-9-]/gi, '').slice(0, 60) || 'home';
  var evt = null, shown = false;

  function standalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }
  function snoozed() {
    try {
      var t = Number(localStorage.getItem(SNOOZE_KEY) || 0);
      return !!t && (Date.now() - t) < SNOOZE_DAYS * 86400000;
    } catch (e) { return false; }
  }
  function snooze() {
    try { localStorage.setItem(SNOOZE_KEY, String(Date.now())); } catch (e) {}
    remove();
  }
  function track(name) {
    try { if (window.gtag) window.gtag('event', name, { src: slug, mode: evt ? 'prompt' : (isIOS ? 'ios' : (inApp ? 'inapp' : 'other')) }); } catch (e) {}
  }
  function remove() {
    var b = document.getElementById('rn-ib');
    if (!b) return;
    b.style.maxHeight = '0'; b.style.opacity = '0';
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 260);
  }
  function howTo() { return './install.html?src=' + encodeURIComponent(slug); }

  var T = hi
    ? { head: 'RentalNow ऐप इंस्टॉल करें', sub: 'फुल स्क्रीन में खुलता है, बिना सिग्नल भी चलता है।',
        iosHead: 'RentalNow को होम स्क्रीन पर जोड़ें', iosSub: 'Safari में Share दबाएँ, फिर "Add to Home Screen"।',
        btn: 'इंस्टॉल', how: 'कैसे', later: 'अभी नहीं' }
    : { head: 'Install the RentalNow app', sub: 'Opens full screen and works without signal.',
        iosHead: 'Add RentalNow to your home screen', iosSub: 'In Safari tap Share, then "Add to Home Screen".',
        btn: 'Install', how: 'How', later: 'Not now' };

  function css() {
    if (document.getElementById('rn-ib-css')) return;
    var s = document.createElement('style');
    s.id = 'rn-ib-css';
    s.textContent =
      '#rn-ib{background:#0F3D5C;color:#fff;overflow:hidden;max-height:0;opacity:0;transition:max-height .25s ease,opacity .25s ease;' +
      'font-family:inherit;position:relative;z-index:50}' +
      '#rn-ib.on{max-height:90px;opacity:1}' +
      '#rn-ib .w{max-width:1100px;margin:0 auto;padding:9px 14px;display:flex;align-items:center;gap:11px}' +
      '#rn-ib img{width:34px;height:34px;border-radius:9px;flex-shrink:0}' +
      '#rn-ib .t{flex:1;min-width:0}' +
      '#rn-ib .t b{display:block;font-size:13.5px;font-weight:800;line-height:1.25}' +
      '#rn-ib .t span{display:block;font-size:11.5px;color:#BFD4E2;line-height:1.35;margin-top:1px}' +
      '#rn-ib .go{border:0;background:#F5A623;color:#0A0A0A;font:inherit;font-size:13px;font-weight:800;padding:9px 15px;' +
      'border-radius:10px;cursor:pointer;flex-shrink:0;text-decoration:none;display:inline-block;line-height:1.2}' +
      '#rn-ib .x{border:0;background:rgba(255,255,255,.14);color:#fff;width:28px;height:28px;border-radius:99px;cursor:pointer;' +
      'font-size:16px;line-height:1;flex-shrink:0;font-family:inherit}' +
      '@media (prefers-reduced-motion:reduce){#rn-ib{transition:none}}';
    document.head.appendChild(s);
  }

  function show() {
    if (shown || standalone() || snoozed() || !document.body) return;
    /* Desktop without an install event cannot install, so say nothing. */
    var mode = evt ? 'prompt' : (isMobile ? 'howto' : null);
    if (!mode) return;
    shown = true;
    css();
    var manual = mode === 'howto';
    var el = document.createElement('div');
    el.id = 'rn-ib';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Install RentalNow');
    el.innerHTML =
      '<div class="w"><img src="/Rent/icon-192.png" alt="" width="34" height="34">' +
      '<div class="t"><b>' + (isIOS && manual ? T.iosHead : T.head) + '</b>' +
      '<span>' + (isIOS && manual ? T.iosSub : T.sub) + '</span></div>' +
      (manual ? '<a class="go" id="rn-ib-go" href="' + howTo() + '">' + T.how + '</a>'
              : '<button class="go" id="rn-ib-go" type="button">' + T.btn + '</button>') +
      '<button class="x" id="rn-ib-x" type="button" aria-label="' + T.later + '">&times;</button></div>';
    document.body.insertBefore(el, document.body.firstChild);
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.className = 'on'; }); });
    track('install_banner_shown');
    document.getElementById('rn-ib-x').addEventListener('click', function () { track('install_banner_dismiss'); snooze(); });
    document.getElementById('rn-ib-go').addEventListener('click', function () {
      track('install_banner_click');
      if (!manual) fire();
    });
  }

  function fire() {
    var e = evt;
    if (!e) { location.href = howTo(); return; }
    evt = null;                                   /* single use, by spec */
    remove();
    try {
      e.prompt();
      e.userChoice.then(function (c) {
        track(c && c.outcome === 'accepted' ? 'install_accepted' : 'install_declined');
        if (!(c && c.outcome === 'accepted')) snooze();
      }).catch(function () {});
    } catch (err) { location.href = howTo(); }
  }

  /* Chrome fires this once and never replays it, so hold on to it. */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    evt = e;
    var b = document.getElementById('rn-ib');
    if (b && b.querySelector('a.go')) { b.parentNode.removeChild(b); shown = false; }   /* upgrade a how-to banner to the one-tap one */
    setTimeout(show, 1500);
  });
  window.addEventListener('appinstalled', function () {
    evt = null;
    try { localStorage.removeItem(SNOOZE_KEY); } catch (e) {}
    track('pwa_installed');
    remove();
  });

  /* Chrome only offers install on a page whose scope has a worker registered. */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('/Rent/rentalnow-sw.js', { scope: '/Rent/' }).catch(function () {});
    });
  }

  /* iPhone Safari and in-app browsers never get the event: show the how-to banner. */
  if (isMobile && (isIOS || inApp)) setTimeout(show, 4000);
})();

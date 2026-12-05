/* RentalNow — save the mobile number a reader types into a sign-up box as a lead.
   window.rnSaveLead(phone10, source, kind) -> Promise that always resolves within
   ~900 ms, so the caller can go on to the app without waiting on a slow network.
   Same saveChatLead endpoint as the chat widget; the lead shows in Admin → Chat Leads
   as "rentalnow · <source>". Never throws. */
(function () {
  var ENDPOINT = 'https://us-central1-panshopmanager.cloudfunctions.net/saveChatLead';
  function attr() {
    var o = {};
    try {
      var p = new URLSearchParams(location.search);
      var m = { gclid: 'gclid', utmSource: 'utm_source', utmMedium: 'utm_medium', utmCampaign: 'utm_campaign', utmTerm: 'utm_term', utmContent: 'utm_content' };
      var any = false;
      Object.keys(m).forEach(function (k) { var v = p.get(m[k]); if (v) { o[k] = v; any = true; } });
      if (any) { try { sessionStorage.setItem('rn_lp_attr', JSON.stringify(o)); } catch (e) {} return o; }
      var s = sessionStorage.getItem('rn_lp_attr'); if (s) return JSON.parse(s) || {};
    } catch (e) {}
    return o;
  }
  window.rnSaveLead = function (phone, source, kind) {
    var done = new Promise(function (resolve) { setTimeout(resolve, 900); });
    try {
      var digits = String(phone || '').replace(/\D/g, '').slice(-10);
      if (digits.length !== 10 || !window.fetch) return done;
      var slug = String(source || 'unknown').replace(/[^a-z0-9-]/gi, '').slice(0, 80) || 'unknown';
      var k = String(kind || 'trial');
      var a = attr(), paid = !!a.gclid;
      var lead = {
        phone: digits, category: 'other', categoryLabel: 'RentalNow', intent: 'demo',
        lang: /\/hi\//.test(location.pathname) ? 'hi' : 'en', timing: 'today',
        name: '', shopName: '', city: '',
        chatSummary: '[rentalnow · ' + slug + ' · ' + k + (paid ? ' · PAID' : '') + '] Typed number in the ' + k + ' box',
        source: 'rentalnow · ' + slug, ts: new Date().toISOString(), userAgent: navigator.userAgent,
        referrer: document.referrer || 'direct', status: 'new',
        lpVariant: 'rentalnow', cta: slug, paidClick: paid,
        gclid: a.gclid || null, utmSource: a.utmSource || null, utmMedium: a.utmMedium || null,
        utmCampaign: a.utmCampaign || null, utmTerm: a.utmTerm || null, utmContent: a.utmContent || null,
        landingPath: location.pathname, pageUrl: location.href, articleSlug: slug
      };
      var req = fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead), keepalive: true })
        .then(function () {}, function () {});
      return Promise.race([req, done]);
    } catch (e) { return done; }
  };
})();

/* RentalNow Assistant for rental guide and product pages — ONE shared file.
   Add to a page with:  <script src="/Rent/rn-chat.js" defer></script>
   Same widget and saveChatLead endpoint as hisaabnow.com; leads carry source 'rentalnow · <slug>'.
   Generated from the HisaabNow widget + RentalNow copy. */
(function () {
  'use strict';
  if (document.getElementById('hn-bot')) return;
  if (document.querySelector('meta[http-equiv="refresh" i]')) return; // redirect stub pages

/* ═══ RentalNow article context: what the reader came for → how the bot greets them ═══ */
var RES = {
  invoice: { url: '/Rent/car-rental-invoice-format.xlsx', en: '📄 Free car rental invoice (Excel)', hi: '📄 Free car rental invoice (Excel)' }
};
var ARTICLES = {
  'bike-rental-software': { cat: 'bike',
    en: { hook: "👋 Looking at <strong>bike & scooty rental software</strong>? RentalNow tracks bookings, your fleet list, deposits and overtime — and sends the bill on WhatsApp the moment the vehicle comes back.",
          teaser: "Run your bike rentals from one phone. Try it free for 14 days 👇" },
    hi: { hook: "👋 <strong>Bike aur scooty rental software</strong> dhundh rahe hain? RentalNow booking, fleet list, deposit aur overtime track karta hai, aur vehicle wapas aate hi bill WhatsApp pe bhej deta hai.",
          teaser: "Bike rental ek phone se chalaiye. 14 din free try kariye 👇" } },
  'car-rental-software': { cat: 'car',
    en: { hook: "👋 Looking at <strong>car rental software</strong>? RentalNow handles km-based rates, odometer in and out, a driving-licence check before handover, and permit, fitness, insurance and PUC expiry alerts.",
          teaser: "Km-based billing and expiry alerts for every car. Try free for 14 days 👇" },
    hi: { hook: "👋 <strong>Car rental software</strong> dekh rahe hain? RentalNow mein km-based rate, odometer in/out, handover se pehle driving licence check aur permit, fitness, insurance, PUC expiry alert milte hain.",
          teaser: "Har car ka km billing aur expiry alert. 14 din free try kariye 👇" } },
  'vehicle-rental-software': { cat: 'fleet',
    en: { hook: "👋 Looking at <strong>rental software for bikes, scooties and cars</strong>? RentalNow keeps them all in one fleet list with bookings, deposits and the day's earnings on one phone.",
          teaser: "Bikes, scooties and cars in one app. Try free for 14 days 👇" },
    hi: { hook: "👋 <strong>Bike, scooty aur car rental software</strong> dekh rahe hain? RentalNow sabko ek fleet list mein rakhta hai — booking, deposit aur din ki kamaai ek phone pe.",
          teaser: "Bike, scooty, car — sab ek app mein. 14 din free try kariye 👇" } },
  'guides': { cat: 'fleet',
    en: { hook: "👋 Reading our <strong>rental business guides</strong>? RentalNow puts bookings, deposits and your daily earnings on one phone, built for bike, scooty and car rental counters.",
          teaser: "Run your rental shop from one phone. Try free for 14 days 👇" },
    hi: { hook: "👋 <strong>Rental business guides</strong> padh rahe hain? RentalNow booking, deposit aur roz ki kamaai ek phone pe dikhata hai — bike, scooty aur car rental counter ke liye.",
          teaser: "Rental shop ek phone se chalaiye. 14 din free try kariye 👇" } },
  'bike-rental-business': { cat: 'bike',
    en: { hook: "👋 Planning a <strong>bike rental business</strong>? RentalNow keeps your bookings, fleet list, deposits and overtime in one place from day one.",
          teaser: "Starting bike rentals? Set up your fleet free for 14 days 👇" },
    hi: { hook: "👋 <strong>Bike rental business</strong> shuru karne ka plan hai? RentalNow pehle din se booking, fleet list, deposit aur overtime ek jagah rakhta hai.",
          teaser: "Bike rental shuru kar rahe hain? 14 din free fleet set kariye 👇" } },
  'bike-rental-license': { cat: 'bike',
    en: { hook: "👋 Sorting out your <strong>bike rental licence</strong>? Once you're set up, RentalNow tracks insurance and PUC dates and blocks any bike with expired papers from going out.",
          teaser: "Licence done? Set up your fleet and papers tracking next 👇" },
    hi: { hook: "👋 <strong>Bike rental licence</strong> ka kaam chal raha hai? Set up ke baad RentalNow insurance aur PUC dates track karta hai aur expired papers wali bike ko rent hone se rokta hai.",
          teaser: "Licence ho gaya? Ab fleet aur papers track kariye 👇" } },
  'best-scooty-for-rental-business': { cat: 'bike',
    en: { hook: "👋 Choosing <strong>scooties and bikes to rent out</strong>? Once they're on the road, RentalNow shows which are out, free or blocked, and the day's earnings.",
          teaser: "Know which scooty is out, free or blocked. Try free 👇" },
    hi: { hook: "👋 <strong>Rent ke liye scooty / bike</strong> chun rahe hain? Road pe aane ke baad RentalNow dikhata hai kaun si out hai, free hai ya blocked, aur din ki kamaai.",
          teaser: "Kaun si scooty out, free ya blocked — sab dekhiye. Free try kariye 👇" } },
  'best-car-for-rental-business-india': { cat: 'car',
    en: { hook: "👋 Picking <strong>cars for your rental business</strong>? RentalNow tracks km-based rates, odometer and the permit, fitness, insurance and PUC dates of every car.",
          teaser: "Track every car's rates, odometer and papers. Try free 👇" },
    hi: { hook: "👋 <strong>Rental business ke liye car</strong> chun rahe hain? RentalNow har car ke km-based rate, odometer aur permit, fitness, insurance, PUC dates track karta hai.",
          teaser: "Har car ke rate, odometer aur papers track kariye. Free try 👇" } },
  'car-rental-business-india': { cat: 'car',
    en: { hook: "👋 Starting a <strong>car rental business</strong>? RentalNow handles bookings, km-based billing and deposits kept apart from your earnings.",
          teaser: "Starting car rentals? Try RentalNow free for 14 days 👇" },
    hi: { hook: "👋 <strong>Car rental business</strong> shuru kar rahe hain? RentalNow booking, km-based billing aur kamaai se alag rakhe deposit sambhalta hai.",
          teaser: "Car rental shuru kar rahe hain? 14 din free try kariye 👇" } },
  'car-lease-agreement-template': { cat: 'car',
    en: { hook: "👋 Working on a <strong>car lease agreement</strong>? RentalNow won't hand a car over without the customer's driving licence number, and keeps the deposit tracked separately.",
          teaser: "Licence and deposit recorded on every rental. Try free 👇" },
    hi: { hook: "👋 <strong>Car lease agreement</strong> bana rahe hain? RentalNow customer ka driving licence number liye bina car handover nahi hone deta, aur deposit alag track karta hai.",
          teaser: "Har rental pe licence aur deposit record. Free try kariye 👇" } },
  'car-rental-invoice-format': { cat: 'car', resource: RES.invoice,
    en: { hook: "👋 Making a <strong>car rental invoice</strong>? RentalNow counts extra kilometres from the odometer into the bill and sends it on WhatsApp when the car returns.",
          teaser: "Grab a free car rental invoice template 👇" },
    hi: { hook: "👋 <strong>Car rental invoice</strong> bana rahe hain? RentalNow odometer se extra km bill mein jodta hai aur car wapas aate hi WhatsApp pe bhej deta hai.",
          teaser: "Free car rental invoice template lijiye 👇" } },
  'how-to-increase-utilisation-of-rental-vehicles': { cat: 'fleet',
    en: { hook: "👋 Want higher <strong>vehicle utilisation</strong>? RentalNow's fleet list shows at a glance which vehicles are out, free or blocked.",
          teaser: "See which vehicles are out, free or blocked at a glance 👇" },
    hi: { hook: "👋 <strong>Vehicle utilisation</strong> badhana hai? RentalNow ki fleet list ek nazar mein dikhati hai kaun si gaadi out hai, free hai ya blocked.",
          teaser: "Kaun si gaadi out, free ya blocked — ek nazar mein 👇" } },
  'how-to-track-rental-fleet-yield': { cat: 'fleet',
    en: { hook: "👋 Tracking <strong>fleet yield</strong>? RentalNow shows the day's earnings with deposits kept apart, so money you are holding never looks like income.",
          teaser: "Know your real daily earnings, deposits kept apart 👇" },
    hi: { hook: "👋 <strong>Fleet yield</strong> track kar rahe hain? RentalNow din ki kamaai dikhata hai, deposit alag rakhkar — jo paisa aapke paas rakha hai woh income nahi lagta.",
          teaser: "Asli roz ki kamaai dekhiye, deposit alag 👇" } },
  'how-to-verify-customers-before-renting-vehicle': { cat: 'fleet',
    en: { hook: "👋 Verifying <strong>customers before renting</strong>? RentalNow won't let a car be handed over without the customer's driving licence number.",
          teaser: "Licence checked before every car goes out. Try free 👇" },
    hi: { hook: "👋 <strong>Rent dene se pehle customer verify</strong> kar rahe hain? RentalNow driving licence number ke bina car handover nahi hone deta.",
          teaser: "Har car se pehle licence check. Free try kariye 👇" } },
  'navigate-rent-a-motorcycle-scheme': { cat: 'bike',
    en: { hook: "👋 Reading about the <strong>Rent a Motorcycle scheme</strong>? If you run a rental shop, RentalNow handles bookings, deposits and bills for bikes and scooties.",
          teaser: "Run a rental shop? Try RentalNow free for 14 days 👇" },
    hi: { hook: "👋 <strong>Rent a Motorcycle scheme</strong> padh rahe hain? Rental shop hai to RentalNow bike aur scooty ki booking, deposit aur bill sambhalta hai.",
          teaser: "Rental shop hai? 14 din free try kariye 👇" } },
  'rental-agreement-generator': { cat: 'fleet',
    en: { hook: "👋 Made your <strong>rental agreement</strong>? RentalNow also tracks bookings, deposits and returns for every rental.",
          teaser: "Track bookings and deposits too. Try free for 14 days 👇" },
    hi: { hook: "👋 <strong>Rental agreement</strong> ban gaya? RentalNow har rental ki booking, deposit aur return bhi track karta hai.",
          teaser: "Booking aur deposit bhi track kariye. 14 din free 👇" } },
  'rental-vehicle-damage-policy': { cat: 'fleet',
    en: { hook: "👋 Writing a <strong>damage policy</strong>? RentalNow tracks deposits on their own, so you always know what you are holding.",
          teaser: "Always know which deposits you are holding 👇" },
    hi: { hook: "👋 <strong>Damage policy</strong> bana rahe hain? RentalNow deposit alag track karta hai, taaki hamesha pata rahe kitna aapke paas rakha hai.",
          teaser: "Kaun sa deposit aapke paas hai — hamesha pata rahe 👇" } },
  'security-deposit-for-bike-rental': { cat: 'bike',
    en: { hook: "👋 Managing <strong>security deposits</strong>? RentalNow tracks them on their own, so the money you are holding never looks like income.",
          teaser: "Keep deposits apart from your earnings. Try free 👇" },
    hi: { hook: "👋 <strong>Security deposit</strong> sambhal rahe hain? RentalNow unhe alag track karta hai, taaki rakha hua paisa income na lage.",
          teaser: "Deposit ko kamaai se alag rakhiye. Free try kariye 👇" } },
  'self-drive-car-rental-documents-checklist': { cat: 'car',
    en: { hook: "👋 Getting your <strong>rental documents</strong> in order? RentalNow requires the driving licence number before a car goes out, and tracks permit, fitness, insurance and PUC expiry for every car.",
          teaser: "Licence and car papers tracked automatically 👇" },
    hi: { hook: "👋 <strong>Rental documents</strong> theek kar rahe hain? RentalNow car dene se pehle driving licence number leta hai, aur har car ke permit, fitness, insurance, PUC expiry track karta hai.",
          teaser: "Licence aur car ke papers apne aap track 👇" } },
  'business-vehicle-rental': { cat: 'fleet',
    en: { hook: "👋 Running <strong>bikes, scooties and cars together</strong>? RentalNow keeps one fleet list and one day's earnings for all of them.",
          teaser: "One fleet list for bikes, scooties and cars 👇" },
    hi: { hook: "👋 <strong>Bike, scooty aur car saath</strong> chalate hain? RentalNow sabke liye ek fleet list aur ek din ki kamaai rakhta hai.",
          teaser: "Bike, scooty, car — ek fleet list 👇" } }
};

function buildContext() {
  // /Rent/<slug>  or  /Rent/hi/<slug>
  var path = location.pathname.replace(/\.html$/, '').replace(/\/+$/, '');
  var parts = path.split('/').filter(Boolean);
  if (parts[0] && parts[0].toLowerCase() === 'rent') parts.shift(); else return null;
  var pageLang = 'en';
  if (parts[0] === 'hi') { parts.shift(); pageLang = 'hi'; }
  var slug = parts[0];
  if (!slug || slug === 'index' || slug === 'install' || slug === 'rentalnow') return null; // the app and its install pages are not content pages
  var h1 = document.querySelector('h1');
  var title = ((h1 && h1.textContent) || document.title || '').replace(/\s*\|\s*RentalNow\s*$/i, '').trim();
  return { slug: slug, key: pageLang + ':' + slug, pageLang: pageLang, title: title, def: ARTICLES[slug] || null };
}

  var CTX = buildContext();
  if (!CTX) return;

  function boot() {
    if (document.getElementById('hn-bot')) return;
    var vp = document.querySelector('meta[name="viewport"]');
    if (vp && !/interactive-widget/.test(vp.content)) vp.content += ', interactive-widget=resizes-content';
    var st = document.createElement('style');
    st.id = 'hn-chat-css';
    st.textContent = ' + <div> + <script>. No build step.\n\n  PUBLIC API (use these to wire any button on your page):\n    window.HisaabNowChat.open()         // open chat\n    window.HisaabNowChat.openDemo()     // open chat + jump to demo step\n    window.HisaabNowChat.openPricing()  // open chat + jump to pricing\n    window.HisaabNowChat.close()        // minimize\n    window.HisaabNowChat.toggle()       // open/close\n\n  OPTIONAL CONFIG (set BEFORE this snippet runs):\n\n    // Override the default lead-save endpoint\n    window.HISAABNOW_CHAT_CONFIG = {\n      saveLeadEndpoint: \'https://us-central1-panshopmanager.cloudfunctions.net/saveChatLead\',\n      waNumber: \'917838361200\',\n      autoOpenDelaySec: 0,  // 0 = never auto-open\n    };\n\n    // Custom lead-save function (overrides endpoint above)\n    window.HISAABNOW_SAVE_LEAD = async (lead) => { ... return true; };\n\n    // AI free-text fallback\n    window.HISAABNOW_AI = {\n      enabled: true,\n      endpoint: \'https://.../chatbotReply\'\n    };\n  ════════════════════════════════════════════════════════════════════\n-->\n\n<style>\n#hn-bot, #hn-bot * { box-sizing: border-box; }\n#hn-bot {\n  --hn-gold: #F5A623;\n  --hn-gold-2: #F5A623;\n  --hn-gold-deep: #D98B05;\n  --hn-orange: #D98B05;\n  --hn-cream: #FBF7F0;\n  --hn-paper: #FFFFFF;\n  --hn-text: #18181B;\n  --hn-text-2: #545454;\n  --hn-text-3: #8A8A8A;\n  --hn-line: #EDE7DC;\n  --hn-bot-bubble: #FFFFFF;\n  --hn-user-bubble: #FDEFD2;\n  --hn-wa: #25D366;\n  --hn-shadow: 0 12px 40px rgba(24, 24, 27, .14), 0 4px 12px rgba(24, 24, 27, .08);\n  --hn-shadow-fab: 0 10px 28px rgba(217, 139, 5, .42), 0 4px 12px rgba(24, 24, 27, .12);\n  font-family: \'Inter\', system-ui, -apple-system, sans-serif;\n  color: var(--hn-text);\n  position: fixed;\n  z-index: 999999;\n  font-size: 14px;\n  line-height: 1.45;\n}\n#hn-bot[data-lang="hi"] { font-family: \'Inter\', \'Noto Sans Devanagari\', system-ui, sans-serif; }\n\n/* ─── FAB ────────────────────────────────────────────────────────── */\n#hn-bot .hn-fab {\n  position: fixed; bottom: 20px; right: 20px;\n  width: 60px; height: 60px; border-radius: 50%;\n  background: linear-gradient(135deg, var(--hn-gold) 0%, var(--hn-orange) 100%);\n  box-shadow: var(--hn-shadow-fab);\n  display: flex; align-items: center; justify-content: center;\n  cursor: pointer; border: none; z-index: 999999;\n  transition: transform .25s cubic-bezier(.34, 1.56, .64, 1), box-shadow .25s;\n}\n#hn-bot .hn-fab:hover { transform: scale(1.06); }\n#hn-bot .hn-fab:active { transform: scale(0.94); }\n#hn-bot .hn-fab svg { width: 28px; height: 28px; color: #fff; }\n#hn-bot .hn-fab .hn-fab-close { display: none; }\n#hn-bot.hn-open .hn-fab .hn-fab-chat { display: none; }\n#hn-bot.hn-open .hn-fab .hn-fab-close { display: block; }\n#hn-bot .hn-fab::before {\n  content: \'\'; position: absolute; inset: -4px;\n  border-radius: 50%; border: 2px solid var(--hn-gold);\n  opacity: 0; animation: hn-pulse 2.4s ease-out infinite;\n}\n#hn-bot.hn-engaged .hn-fab::before { animation: none; }\n@keyframes hn-pulse {\n  0%   { transform: scale(.85); opacity: .8; }\n  100% { transform: scale(1.45); opacity: 0; }\n}\n#hn-bot .hn-badge {\n  position: absolute; top: -2px; right: -2px;\n  min-width: 18px; height: 18px; border-radius: 9px;\n  background: var(--hn-wa); color: #fff; font-size: 11px;\n  font-weight: 700; display: flex; align-items: center;\n  justify-content: center; padding: 0 5px;\n  border: 2px solid #fff;\n}\n#hn-bot.hn-engaged .hn-badge { display: none; }\n\n/* ─── Panel ──────────────────────────────────────────────────────── */\n#hn-bot .hn-panel {\n  position: fixed; bottom: 92px; right: 20px;\n  width: 380px; height: min(640px, calc(100vh - 120px));\n  background: var(--hn-cream);\n  border-radius: 18px;\n  box-shadow: var(--hn-shadow);\n  display: flex; flex-direction: column; overflow: hidden;\n  transform: translateY(20px) scale(.96); opacity: 0; pointer-events: none;\n  transition: transform .28s cubic-bezier(.34, 1.56, .64, 1), opacity .22s ease;\n}\n#hn-bot.hn-open .hn-panel {\n  transform: translateY(0) scale(1); opacity: 1; pointer-events: auto;\n}\n@media (max-width: 520px) {\n  #hn-bot .hn-panel {\n    bottom: 0; right: 0; left: 0;\n    width: 100%;\n    /* Full-screen on mobile. With interactive-widget=resizes-content in the\n       viewport meta, 100dvh automatically becomes the area above the\n       on-screen keyboard, so the panel stays "full" and the input stays\n       visible without any JS resize gymnastics. */\n    height: 100dvh;\n    height: 100vh; /* fallback for browsers without dvh */\n    border-radius: 0;\n    padding-bottom: env(safe-area-inset-bottom, 0);\n  }\n  #hn-bot .hn-fab { bottom: 16px; right: 16px; }\n  /* On mobile the panel goes edge-to-edge, so the FAB would overlap the\n     Send button at bottom-right. Hide it when chat is open — the header\n     X gives users the close affordance. */\n  #hn-bot.hn-open .hn-fab { display: none; }\n}\n\n/* ─── Header ─────────────────────────────────────────────────────── */\n#hn-bot .hn-header {\n  background: linear-gradient(135deg, #0A2C43 0%, #0F3D5C 100%);\n  padding: 14px 16px;\n  display: flex; align-items: center; gap: 12px;\n  color: #fff; flex-shrink: 0;\n}\n#hn-bot .hn-avatar {\n  width: 40px; height: 40px; border-radius: 50%;\n  background: linear-gradient(135deg, var(--hn-gold) 0%, var(--hn-orange) 100%);\n  display: flex; align-items: center; justify-content: center;\n  font-family: \'Bricolage Grotesque\', \'Inter\', sans-serif;\n  font-weight: 800; font-size: 16px; color: #fff;\n  flex-shrink: 0; position: relative;\n  letter-spacing: -0.02em;\n}\n#hn-bot .hn-avatar::after {\n  content: \'\'; position: absolute; bottom: 1px; right: 1px;\n  width: 10px; height: 10px; border-radius: 50%;\n  background: var(--hn-wa); border: 2px solid #0A2C43;\n}\n#hn-bot .hn-h-text { flex: 1; min-width: 0; }\n#hn-bot .hn-h-name {\n  font-family: \'Bricolage Grotesque\', \'Inter\', sans-serif;\n  font-weight: 700; font-size: 15.5px;\n  letter-spacing: -0.01em;\n}\n#hn-bot .hn-h-sub {\n  font-size: 11.5px; opacity: .8;\n  display: flex; align-items: center; gap: 5px;\n}\n#hn-bot .hn-h-sub::before {\n  content: \'\'; width: 6px; height: 6px; border-radius: 50%;\n  background: var(--hn-wa); display: inline-block;\n}\n#hn-bot .hn-h-actions { display: flex; gap: 4px; align-items: center; }\n#hn-bot .hn-lang {\n  font-size: 11px; font-weight: 600;\n  padding: 5px 9px; border-radius: 8px;\n  background: rgba(255, 255, 255, .12);\n  color: #fff; cursor: pointer;\n  border: 1px solid rgba(255, 255, 255, .15);\n  transition: background .15s;\n}\n#hn-bot .hn-lang:hover { background: rgba(255, 255, 255, .2); }\n#hn-bot .hn-close {\n  width: 32px; height: 32px; border-radius: 8px;\n  display: flex; align-items: center; justify-content: center;\n  cursor: pointer; color: #fff; opacity: .85;\n  transition: opacity .15s, background .15s;\n}\n#hn-bot .hn-close:hover { opacity: 1; background: rgba(255, 255, 255, .1); }\n#hn-bot .hn-close svg { width: 18px; height: 18px; }\n\n/* ─── Messages ───────────────────────────────────────────────────── */\n#hn-bot .hn-messages {\n  flex: 1; overflow-y: auto; padding: 16px 14px 8px;\n  background:\n    radial-gradient(circle at 20% 10%, rgba(245, 166, 35, .06) 0%, transparent 40%),\n    radial-gradient(circle at 80% 90%, rgba(245, 166, 35, .04) 0%, transparent 40%),\n    var(--hn-cream);\n  display: flex; flex-direction: column; gap: 8px;\n  scroll-behavior: smooth;\n}\n#hn-bot .hn-messages::-webkit-scrollbar { width: 6px; }\n#hn-bot .hn-messages::-webkit-scrollbar-track { background: transparent; }\n#hn-bot .hn-messages::-webkit-scrollbar-thumb { background: rgba(24,24,27,.12); border-radius: 3px; }\n\n#hn-bot .hn-msg {\n  max-width: 86%; padding: 9px 13px; border-radius: 16px;\n  font-size: 14px; line-height: 1.5; word-wrap: break-word;\n  animation: hn-msg-in .25s cubic-bezier(.34, 1.56, .64, 1);\n}\n@keyframes hn-msg-in {\n  from { opacity: 0; transform: translateY(6px) scale(.96); }\n  to   { opacity: 1; transform: translateY(0) scale(1); }\n}\n#hn-bot .hn-msg-bot {\n  align-self: flex-start; background: var(--hn-bot-bubble);\n  border-bottom-left-radius: 4px;\n  box-shadow: 0 1px 2px rgba(24,24,27,.06);\n}\n#hn-bot .hn-msg-user {\n  align-self: flex-end; background: var(--hn-user-bubble);\n  border-bottom-right-radius: 4px;\n}\n#hn-bot .hn-msg strong { font-weight: 700; }\n#hn-bot .hn-msg ul { margin: 6px 0 0; padding-left: 18px; }\n#hn-bot .hn-msg li { margin: 2px 0; }\n\n/* Typing */\n#hn-bot .hn-typing {\n  align-self: flex-start; background: var(--hn-bot-bubble);\n  padding: 12px 16px; border-radius: 16px;\n  border-bottom-left-radius: 4px;\n  box-shadow: 0 1px 2px rgba(24,24,27,.06);\n  display: flex; gap: 4px; width: max-content;\n  animation: hn-msg-in .2s ease;\n}\n#hn-bot .hn-typing span {\n  width: 7px; height: 7px; background: var(--hn-text-3);\n  border-radius: 50%; animation: hn-typing 1.2s ease-in-out infinite;\n}\n#hn-bot .hn-typing span:nth-child(2) { animation-delay: .15s; }\n#hn-bot .hn-typing span:nth-child(3) { animation-delay: .3s; }\n@keyframes hn-typing {\n  0%, 60%, 100% { transform: translateY(0); opacity: .4; }\n  30%           { transform: translateY(-5px); opacity: 1; }\n}\n\n/* ─── Quick replies ──────────────────────────────────────────────── */\n#hn-bot .hn-quick {\n  padding: 4px 14px 12px; display: flex; flex-wrap: wrap; gap: 6px;\n  flex-shrink: 0;\n}\n#hn-bot .hn-quick-btn {\n  padding: 8px 14px; border-radius: 18px;\n  background: #fff; border: 1.5px solid var(--hn-gold);\n  color: var(--hn-gold-deep); font-size: 13px; font-weight: 600;\n  cursor: pointer; font-family: inherit; white-space: nowrap;\n  animation: hn-msg-in .3s ease;\n  transition: transform .12s, background .15s, color .15s;\n}\n#hn-bot .hn-quick-btn:hover {\n  background: var(--hn-gold); color: #0A2C43;\n}\n#hn-bot .hn-quick-btn:active { transform: scale(0.96); }\n#hn-bot .hn-quick-btn.hn-primary {\n  background: linear-gradient(135deg, var(--hn-gold) 0%, var(--hn-orange) 100%);\n  border-color: transparent; color: #fff;\n}\n\n/* ─── Pricing widget (inside chat bubble) ────────────────────────── */\n#hn-bot .hn-price-widget {\n  margin-top: 8px;\n}\n#hn-bot .hn-price-toggle {\n  display: inline-flex; background: rgba(0,0,0,.04);\n  border-radius: 10px; padding: 3px; margin-bottom: 10px;\n}\n#hn-bot .hn-price-toggle button {\n  border: none; background: transparent; cursor: pointer;\n  padding: 5px 12px; font-size: 12px; font-weight: 600;\n  color: var(--hn-text-2); border-radius: 7px;\n  font-family: inherit;\n  transition: background .15s, color .15s;\n}\n#hn-bot .hn-price-toggle button.active {\n  background: #fff; color: var(--hn-text);\n  box-shadow: 0 1px 3px rgba(0,0,0,.08);\n}\n#hn-bot .hn-price-toggle .hn-save-pill {\n  font-size: 9.5px; color: var(--hn-gold-deep);\n  font-weight: 700; margin-left: 4px;\n  padding: 1px 5px; background: #FFF7E0;\n  border-radius: 4px;\n}\n#hn-bot .hn-price-cards {\n  display: flex; flex-direction: column; gap: 8px;\n}\n#hn-bot .hn-price-card {\n  padding: 12px 14px; border-radius: 12px;\n  background: #fff; border: 1px solid var(--hn-line);\n  display: flex; justify-content: space-between; align-items: center;\n  gap: 10px;\n}\n#hn-bot .hn-price-card.hn-featured {\n  border-color: var(--hn-gold);\n  background: linear-gradient(180deg, #FFFBEE 0%, #fff 100%);\n  position: relative;\n}\n#hn-bot .hn-price-card.hn-featured::after {\n  content: \'POPULAR\';\n  position: absolute; top: -8px; right: 12px;\n  background: var(--hn-orange); color: #fff;\n  font-size: 9px; font-weight: 700;\n  padding: 2px 7px; border-radius: 4px;\n  letter-spacing: .04em;\n}\n#hn-bot .hn-pc-left .hn-pc-name {\n  font-weight: 700; font-size: 14px; color: var(--hn-text);\n}\n#hn-bot .hn-pc-left .hn-pc-tag {\n  font-size: 11px; color: var(--hn-text-3); margin-top: 1px;\n}\n#hn-bot .hn-pc-right { text-align: right; flex-shrink: 0; }\n#hn-bot .hn-pc-right .hn-pc-amt {\n  font-family: \'Bricolage Grotesque\', sans-serif;\n  font-weight: 700; font-size: 18px;\n  color: var(--hn-gold-deep); line-height: 1;\n}\n#hn-bot .hn-pc-right .hn-pc-cycle {\n  font-size: 10.5px; color: var(--hn-text-3); margin-top: 2px;\n}\n#hn-bot .hn-pc-right .hn-pc-strike {\n  font-size: 10.5px; color: var(--hn-text-3);\n  text-decoration: line-through;\n}\n\n/* ─── Input ──────────────────────────────────────────────────────── */\n#hn-bot .hn-input-bar {\n  display: flex; align-items: center; gap: 6px;\n  padding: 10px 12px; background: #fff;\n  border-top: 1px solid var(--hn-line); flex-shrink: 0;\n}\n#hn-bot .hn-input {\n  flex: 1; border: none; outline: none;\n  padding: 10px 14px; font-size: 14px;\n  border-radius: 22px; background: var(--hn-cream);\n  font-family: inherit; color: var(--hn-text); min-width: 0;\n}\n#hn-bot .hn-input::placeholder { color: var(--hn-text-3); }\n#hn-bot .hn-send, #hn-bot .hn-mic, #hn-bot .hn-wa-link {\n  width: 38px; height: 38px; border-radius: 50%;\n  display: flex; align-items: center; justify-content: center;\n  cursor: pointer; flex-shrink: 0; border: none;\n  background: transparent;\n  transition: transform .12s, background .15s;\n}\n#hn-bot .hn-send {\n  background: linear-gradient(135deg, var(--hn-gold) 0%, var(--hn-orange) 100%);\n  color: #fff;\n}\n#hn-bot .hn-send svg { width: 18px; height: 18px; }\n#hn-bot .hn-send:active { transform: scale(0.92); }\n#hn-bot .hn-mic { color: var(--hn-text-2); }\n#hn-bot .hn-mic:hover { background: var(--hn-cream); }\n#hn-bot .hn-mic.hn-listening {\n  background: var(--hn-orange); color: #fff;\n  animation: hn-mic-pulse 1.2s ease-in-out infinite;\n}\n@keyframes hn-mic-pulse {\n  0%, 100% { box-shadow: 0 0 0 0 rgba(245,166,35,.5); }\n  50%      { box-shadow: 0 0 0 8px rgba(245,166,35,0); }\n}\n#hn-bot .hn-wa-link { color: var(--hn-wa); text-decoration: none; }\n#hn-bot .hn-wa-link:hover { background: rgba(37,211,102,.1); }\n#hn-bot .hn-mic svg, #hn-bot .hn-wa-link svg { width: 20px; height: 20px; }\n\n#hn-bot .hn-footer {\n  text-align: center; font-size: 10.5px;\n  color: var(--hn-text-3); padding: 0 0 6px;\n  background: #fff; flex-shrink: 0;\n}\n#hn-bot .hn-footer a {\n  color: var(--hn-gold-deep);\n  text-decoration: none; font-weight: 600;\n}\n\n/* ─── Blog teaser bubble ─────────────────────────────────────────── */\n#hn-bot .hn-teaser {\n  position: fixed; bottom: 92px; right: 20px; max-width: 250px;\n  background: #fff; color: var(--hn-text); border-radius: 14px 14px 4px 14px;\n  padding: 12px 30px 12px 14px; font-size: 13.5px; line-height: 1.4; font-weight: 500;\n  box-shadow: var(--hn-shadow); border: 1px solid var(--hn-line); cursor: pointer;\n  opacity: 0; transform: translateY(8px); transition: opacity .25s, transform .25s;\n}\n#hn-bot .hn-teaser.hn-teaser-in { opacity: 1; transform: none; }\n#hn-bot .hn-teaser-x {\n  position: absolute; top: 2px; right: 4px; border: 0; background: none; cursor: pointer;\n  font-size: 18px; line-height: 1; color: var(--hn-text-3); padding: 4px 6px;\n}\n@media (max-width: 480px) { #hn-bot .hn-teaser { right: 14px; bottom: 88px; max-width: calc(100vw - 100px); } }\n';
    document.head.appendChild(st);
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div id="hn-bot" data-lang="en">\n  <button class="hn-fab" id="hn-fab" aria-label="Open RentalNow Assistant">\n    <span class="hn-badge">1</span>\n    <svg class="hn-fab-chat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>\n    <svg class="hn-fab-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>\n  </button>\n\n  <div class="hn-panel" role="dialog" aria-label="RentalNow Assistant">\n    <div class="hn-header">\n      <div class="hn-avatar">RN</div>\n      <div class="hn-h-text">\n        <div class="hn-h-name">RentalNow Assistant</div>\n        <div class="hn-h-sub" id="hn-status">Online · replies instantly</div>\n      </div>\n      <div class="hn-h-actions">\n        <button class="hn-lang" id="hn-lang-toggle" aria-label="Toggle language">EN</button>\n        <button class="hn-close" id="hn-close" aria-label="Close chat">\n          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="5" x2="5" y2="19"/><line x1="5" y1="5" x2="19" y2="19"/></svg>\n        </button>\n      </div>\n    </div>\n\n    <div class="hn-messages" id="hn-messages" aria-live="polite"></div>\n    <div class="hn-quick" id="hn-quick"></div>\n\n    <div class="hn-input-bar">\n      <button class="hn-mic" id="hn-mic" aria-label="Voice input" title="Speak (Hindi / English)">\n        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>\n      </button>\n      <input class="hn-input" id="hn-input" placeholder="Type your message…" autocomplete="off" />\n      <a class="hn-wa-link" id="hn-wa-link" href="https://wa.me/917838361200" target="_blank" rel="noopener" aria-label="Chat on WhatsApp" title="Talk to a human on WhatsApp">\n        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.2-.7.1-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-1.7-.9-2.9-1.6-4-3.5-.3-.5.3-.5.8-1.6.1-.2 0-.4 0-.5s-.7-1.6-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.3 5.2 4.6 2 .9 2.7.9 3.7.8.6-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2C6.5 2 2 6.5 2 12c0 1.7.5 3.4 1.3 4.8L2 22l5.4-1.4c1.4.8 3 1.2 4.6 1.2 5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18.3c-1.5 0-3-.4-4.3-1.2l-.3-.2-3.2.8.9-3.1-.2-.3C4.1 14.9 3.7 13.5 3.7 12c0-4.6 3.7-8.3 8.3-8.3s8.3 3.7 8.3 8.3-3.7 8.3-8.3 8.3z"/></svg>\n      </a>\n      <button class="hn-send" id="hn-send" aria-label="Send message">\n        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>\n      </button>\n    </div>\n    <div class="hn-footer">Powered by <a href="/Rent/" target="_blank" rel="noopener">RentalNow</a></div>\n  </div>\n</div>';
    document.body.appendChild(wrap.firstElementChild);
    run();
  }

  function run() {

(function() {
'use strict';

/* ═══════════════════════════════════════════════════════════════════
   HISAABNOW ASSISTANT — CONVERSATION ENGINE
   ═══════════════════════════════════════════════════════════════════ */

const CFG = Object.assign({
  saveLeadEndpoint: 'https://us-central1-panshopmanager.cloudfunctions.net/saveChatLead',
  waNumber: '917838361200',
  autoOpenDelaySec: 0,
}, window.HISAABNOW_CHAT_CONFIG || {});

const WA_NUMBER = CFG.waNumber;
const SESSION_KEY = 'rn_chat_session_v1';
const ARTICLE_MODE = CTX;

/* ─── Language detection ──────────────────────────────────────────── */
const HINDI_REGEX = /[\u0900-\u097F]/;
const HINGLISH_WORDS = /\b(hai|hain|kya|kaise|kitna|kitne|kitni|kaha|chahiye|chahta|chahti|bhai|sir|madam|nahi|nahin|haan|kar|karo|karu|karna|mera|meri|mere|tera|teri|tumhara|aapka|aapki|aapke|kaisi|kab|kyu|kyun|abhi|ho|hoga|hogi|hota|hoti|jata|jati|paisa|paise|rupaye|rupay|dukaan|dukan|grahak|graahak|hisaab|sasta|mehnga|free|trial)\b/i;

function detectLang(text) {
  if (HINDI_REGEX.test(text)) return 'hi';
  if (HINGLISH_WORDS.test(text)) return 'hi';
  return 'en';
}

/* ─── i18n strings ────────────────────────────────────────────────── */
const I = {
  en: {
    welcome: "👋 Hi, welcome to HisaabNow!",
    welcomeSub: "What type of business do you run?",
    categories: ["Salon / Spa", "Café", "Restaurant", "Kirana / Grocery", "Sweet Shop / Bakery", "Clothing / Retail", "Pharmacy", "Electronics", "Other Business"],
    intentMenu: ["📅 Book demo", "💰 See pricing", "✨ Features", "🧾 GST billing", "💬 WhatsApp"],
    pricingTitle: "Our plans — 7-day trial, no card needed:",
    pricingFooter: "Most shops pick Pro. Cancel anytime.",
    seePricing: "Want to see it in action? Our team can show you live in 15 minutes.",
    bookDemoCta: "📅 Book a demo",
    askWhen: "When works best?",
    demoNow: "✅ Call me today",
    demoTomorrow: "📅 Tomorrow",
    demoWA: "💬 WhatsApp first",
    askPhone: "Great! Please share your mobile number 👇",
    phoneInvalid: "Hmm, that doesn't look like a valid Indian mobile. Please send a 10-digit number starting with 6, 7, 8 or 9.",
    askName: "Perfect 👍 What's your name?",
    askShop: "And what's your shop called?",
    askCity: "Last one — which city are you in?",
    skip: "Skip",
    namePh: "Your name",
    shopPh: "Shop name",
    cityPh: "City",
    leadSaved: "🎉 Thanks! Our team will call you within 2 hours.\n\nNeed something urgent? Reach us on WhatsApp:",
    waContact: "💬 Open WhatsApp",
    objVyapar: "Many businesses switch from Vyapar because HisaabNow tracks REAL profit — not just sales. Worth a quick demo?",
    objExpensive: "₹499/month works out to ~₹17/day. Most salons make that back in a day or two through better stock & profit tracking.",
    objHindi: "Full Hindi support + Hindi voice billing available 👍 Type or speak in Hindi anytime.",
    gst: "Yes — proper GST invoices with HSN codes, plus non-GST bills if you prefer. Both modes can run in the same shop.",
    fallback: "I'm not sure I caught that — our team can help in 2 mins. Want a quick demo call?",
    placeholder: "Type your message…",
    status: "Online · replies instantly",
    statusTyping: "typing…",
    monthly: "Monthly",
    annual: "Annual",
    save30: "Save 17%",
    perMonth: "per month",
    perYear: "per year",
    freeTrial: "7-day trial",
    forever: "No card needed",
    upTo5Shops: "Up to 5 outlets",
    singleShop: "One salon, all features",
    backToMenu: "↶ Back to menu",
  },
  hi: {
    welcome: "👋 Namaste, HisaabNow mein swagat hai!",
    welcomeSub: "Aap kaunsa business chalate hain?",
    categories: ["Salon / Spa", "Café", "Restaurant", "Kirana / Grocery", "Sweet Shop / Bakery", "Kapde / Retail", "Pharmacy", "Electronics", "Doosra business"],
    intentMenu: ["📅 Demo book", "💰 Price dekhein", "✨ Features", "🧾 GST billing", "💬 WhatsApp"],
    pricingTitle: "Humare plans — 7 din trial, koi card nahi:",
    pricingFooter: "Zyadatar dukaanein Pro lete hain. Kabhi bhi cancel.",
    seePricing: "Live dekhna chahenge? Humari team 15 minute mein dikha degi.",
    bookDemoCta: "📅 Demo book kariye",
    askWhen: "Kab call karein?",
    demoNow: "✅ Aaj call kariye",
    demoTomorrow: "📅 Kal call kariye",
    demoWA: "💬 Pehle WhatsApp",
    askPhone: "Bahut achha! Apna mobile number bhejiye 👇",
    phoneInvalid: "Yeh number sahi nahi lag raha. 10 digit ka mobile number bhejiye (6, 7, 8 ya 9 se shuru).",
    askName: "Bahut badhiya 👍 Aapka naam?",
    askShop: "Aur aapki dukaan ka naam kya hai?",
    askCity: "Aakhri sawaal — aap kaun se shehar mein hain?",
    skip: "Skip",
    namePh: "Aapka naam",
    shopPh: "Dukaan ka naam",
    cityPh: "Shehar",
    leadSaved: "🎉 Dhanyawaad! Humari team 2 ghante mein call karegi.\n\nUrgent ho toh WhatsApp pe seedha message kariye:",
    waContact: "💬 WhatsApp kholiye",
    objVyapar: "Bahut log Vyapar se HisaabNow pe shift kar rahe hain kyunki yeh ASLI profit track karta hai — sirf sales nahi. Demo dekhenge?",
    objExpensive: "₹499/mahina matlab sirf ₹17/din. Zyadatar salon ek-do din mein wo kharcha nikaal lete hain stock aur profit tracking se.",
    objHindi: "Pura Hindi support + Hindi voice billing available hai 👍 Aap Hindi mein type ya bol sakte hain.",
    gst: "Bilkul — proper GST invoice HSN code ke saath, aur non-GST bill bhi. Ek hi dukaan mein dono mode chal sakte hain.",
    fallback: "Yeh samajh nahi aaya — humari team 2 minute mein madad kar degi. Quick demo call lijiye?",
    placeholder: "Yahan likhiye…",
    status: "Online · turant jawab",
    statusTyping: "type kar raha hai…",
    monthly: "Mahina",
    annual: "Saal",
    save30: "17% bachat",
    perMonth: "per mahina",
    perYear: "per saal",
    freeTrial: "7 din trial",
    forever: "Koi card nahi",
    upTo5Shops: "5 outlet tak",
    singleShop: "Ek salon, sab features",
    backToMenu: "↶ Menu pe wapas",
  }
};


Object.assign(I.en, {
  welcome: "👋 Hi, welcome to RentalNow!", welcomeSub: "What do you rent out?",
  categories: ["Bikes / Scooties", "Cars", "Mixed fleet / Other"],
  seePricing: "Want to see it on your own fleet? Our team can show you live in 15 minutes.",
  objVyapar: "Happy to show how RentalNow handles your own bookings and deposits. Worth a quick demo?",
  objExpensive: "Start with the 14-day free trial — no card — and judge it on your own bookings.",
  leadSaved: "🎉 Thanks! Our team will call you soon.\n\nNeed something urgent? Reach us on WhatsApp:",
  fallback: "I'm not sure I caught that — our team can help in 2 mins. Want a quick demo call?",
  trialBtn: "🚀 Start free trial", featuresBtn: "✨ What it does", demoBtn: "📅 Book a demo call", waBtn: "💬 WhatsApp",
  trialAsk: "Great! Share your mobile number — we'll send a one-time code to start your 14-day free trial 👇",
  trialReady: "✅ Got it! Tap below to start your 14-day free trial. No card needed.",
  trialGo: "🚀 Start free trial →",
  trialInfo: "RentalNow starts with a 14-day free trial — no card needed. Our team can walk you through plans on a quick call.",
  resourceDone: "🎉 Thanks! Your download link is above. If you'd like help setting up RentalNow for your shop, our team may reach out on WhatsApp.",
});
Object.assign(I.hi, {
  welcome: "👋 Namaste, RentalNow mein swagat hai!", welcomeSub: "Aap kya rent pe dete hain?",
  categories: ["Bike / Scooty", "Car", "Mixed fleet / Doosra"],
  seePricing: "Apni fleet pe live dekhna chahenge? Humari team 15 minute mein dikha degi.",
  objVyapar: "Aapki apni booking aur deposit pe RentalNow dikhane mein khushi hogi. Ek chhota demo?",
  objExpensive: "14 din ka free trial shuru kariye — card nahi — apni booking pe parakhiye.",
  leadSaved: "🎉 Shukriya! Humari team jaldi call karegi.\n\nJaldi hai? WhatsApp pe baat kariye:",
  fallback: "Samajh nahi aaya — humari team 2 minute mein madad kar degi. Ek chhota demo call?",
  trialBtn: "🚀 Free trial shuru", featuresBtn: "✨ Kya karta hai", demoBtn: "📅 Demo call book", waBtn: "💬 WhatsApp",
  trialAsk: "Bahut achha! Apna mobile number bhejiye — 14 din ka free trial shuru karne ke liye one-time code bhejenge 👇",
  trialReady: "✅ Mil gaya! 14 din ka free trial shuru karne ke liye neeche tap kariye. Card nahi chahiye.",
  trialGo: "🚀 Free trial shuru kariye →",
  trialInfo: "RentalNow 14 din ke free trial se shuru hota hai — card nahi. Plans humari team call pe samjha degi.",
  resourceDone: "🎉 Shukriya! Download link upar hai. RentalNow set up mein madad chahiye to humari team WhatsApp pe sampark kar sakti hai.",
});

/* ─── Category copy ───────────────────────────────────────────────── */
const CATEGORIES = {
  bike: {
    matches: /bike|scooty|scooter|motorcycle|two[- ]?wheeler|moped/i,
    en: { label: "Bike / Scooty rental",
          value: "<strong>Perfect 👍</strong> RentalNow helps bike and scooty rental shops with:<ul><li>✅ Bookings held before the customer arrives</li><li>✅ Fleet list: out, free or blocked</li><li>✅ Deposits tracked apart from earnings</li><li>✅ Overtime and fuel added at take-back, bill on WhatsApp</li></ul>",
          cta: "Start the 14-day free trial and put your fleet in tonight." },
    hi: { label: "Bike / Scooty rental",
          value: "<strong>Bahut badhiya 👍</strong> Bike aur scooty rental ke liye RentalNow:<ul><li>✅ Customer aane se pehle booking</li><li>✅ Fleet list: out, free ya blocked</li><li>✅ Deposit kamaai se alag</li><li>✅ Overtime aur fuel bill mein, bill WhatsApp pe</li></ul>",
          cta: "14 din ka free trial shuru kariye, aaj raat hi fleet daaliye." }
  },
  car: {
    matches: /\bcar|cars|self[- ]?drive|cab|taxi|suv|sedan/i,
    en: { label: "Car rental",
          value: "<strong>Perfect 👍</strong> RentalNow helps car rental businesses with:<ul><li>✅ Km-based rates and odometer in/out</li><li>✅ Driving licence required before handover</li><li>✅ Permit, fitness, insurance and PUC expiry tracked</li><li>✅ Deposits kept apart, bill on WhatsApp at return</li></ul>",
          cta: "Start the 14-day free trial and see km-based billing on your own cars." },
    hi: { label: "Car rental",
          value: "<strong>Bahut badhiya 👍</strong> Car rental ke liye RentalNow:<ul><li>✅ Km-based rate aur odometer in/out</li><li>✅ Handover se pehle driving licence zaroori</li><li>✅ Permit, fitness, insurance, PUC expiry track</li><li>✅ Deposit alag, bill WhatsApp pe</li></ul>",
          cta: "14 din ka free trial shuru kariye, apni cars pe km billing dekhiye." }
  },
  fleet: {
    matches: /.*/,
    en: { label: "Vehicle rental (mixed fleet)",
          value: "<strong>Perfect 👍</strong> RentalNow runs bikes, scooties and cars together:<ul><li>✅ One fleet list for every vehicle</li><li>✅ Bookings, deposits and the day's earnings on one phone</li><li>✅ Papers that expire are tracked and block a vehicle from going out</li><li>✅ Bill on WhatsApp when the vehicle returns</li></ul>",
          cta: "Start the 14-day free trial — no card needed." },
    hi: { label: "Vehicle rental (mixed fleet)",
          value: "<strong>Bahut badhiya 👍</strong> RentalNow bike, scooty aur car ek saath chalata hai:<ul><li>✅ Har gaadi ki ek fleet list</li><li>✅ Booking, deposit aur din ki kamaai ek phone pe</li><li>✅ Expire hone wale papers track, gaadi rent hone se ruk jaati hai</li><li>✅ Gaadi wapas aate hi bill WhatsApp pe</li></ul>",
          cta: "14 din ka free trial shuru kariye — card nahi chahiye." }
  }
};

function matchCategory(text) {
  for (const k of Object.keys(CATEGORIES)) {
    if (k === 'other') continue;
    if (CATEGORIES[k].matches.test(text)) return k;
  }
  return null;
}
function labelToKey(label) {
  return matchCategory(label) || 'fleet';
}

/* ─── Pricing data (single source of truth) ───────────────────────── */
const PLANS = {
  free: {
    name: 'Trial',
    monthly: 0, annual: 0,
    monthlyDisplay: '₹0', annualDisplay: '₹0',
    monthlyWas: null, annualWas: null,
  },
  pro: {
    name: 'Pro',
    monthly: 499, annual: 4990,
    monthlyDisplay: '₹499', annualDisplay: '₹4,990',
    monthlyWas: null, annualWas: '₹5,988',
    featured: true,
  },
  business: {
    name: 'King',
    monthly: 799, annual: 7990,
    monthlyDisplay: '₹799', annualDisplay: '₹7,990',
    monthlyWas: null, annualWas: '₹9,588',
  }
};

function pricingWidgetHtml(cycle) {
  const L = I[state.lang];
  const monthlyActive = cycle === 'monthly' ? 'active' : '';
  const annualActive = cycle === 'annual' ? 'active' : '';
  const proCycleLbl = cycle === 'monthly' ? L.perMonth : L.perYear;
  const bizCycleLbl = cycle === 'monthly' ? L.perMonth : L.perYear;
  const proAmt = cycle === 'monthly' ? PLANS.pro.monthlyDisplay : PLANS.pro.annualDisplay;
  const bizAmt = cycle === 'monthly' ? PLANS.business.monthlyDisplay : PLANS.business.annualDisplay;
  const proStrike = (cycle === 'annual' && PLANS.pro.annualWas)
    ? `<div class="hn-pc-strike">${PLANS.pro.annualWas}</div>` : '';
  const bizStrike = (cycle === 'annual' && PLANS.business.annualWas)
    ? `<div class="hn-pc-strike">${PLANS.business.annualWas}</div>` : '';

  return `
    <div class="hn-price-widget">
      <div class="hn-price-toggle">
        <button data-cycle="monthly" class="${monthlyActive}">${L.monthly}</button>
        <button data-cycle="annual" class="${annualActive}">${L.annual}<span class="hn-save-pill">${L.save30}</span></button>
      </div>
      <div class="hn-price-cards">
        <div class="hn-price-card">
          <div class="hn-pc-left">
            <div class="hn-pc-name">${PLANS.free.name}</div>
            <div class="hn-pc-tag">${L.freeTrial} · ${L.forever}</div>
          </div>
          <div class="hn-pc-right">
            <div class="hn-pc-amt">₹0</div>
            <div class="hn-pc-cycle">7 days</div>
          </div>
        </div>
        <div class="hn-price-card hn-featured">
          <div class="hn-pc-left">
            <div class="hn-pc-name">${PLANS.pro.name}</div>
            <div class="hn-pc-tag">${L.singleShop}</div>
          </div>
          <div class="hn-pc-right">
            ${proStrike}
            <div class="hn-pc-amt">${proAmt}</div>
            <div class="hn-pc-cycle">${proCycleLbl}</div>
          </div>
        </div>
        <div class="hn-price-card">
          <div class="hn-pc-left">
            <div class="hn-pc-name">${PLANS.business.name}</div>
            <div class="hn-pc-tag">${L.upTo5Shops}</div>
          </div>
          <div class="hn-pc-right">
            ${bizStrike}
            <div class="hn-pc-amt">${bizAmt}</div>
            <div class="hn-pc-cycle">${bizCycleLbl}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ─── Intent matchers ─────────────────────────────────────────────── */
const INTENTS = [
  { name: 'pricing',      re: /price|cost|kitn[ae]|fees|charges?|paisa|paise|monthly|yearly|kharcha|plan\b/i },
  { name: 'demo',         re: /demo|trial|try|test|dikhao|dekhna|show me/i },
  { name: 'features',     re: /feature|kaam|kya kar|what can|capabilit|kya karta/i },
  { name: 'gst',          re: /gst|hsn|tax|invoice/i },
  { name: 'whatsapp',     re: /whatsapp|whats app|wa|call me|baat/i },
  { name: 'language',     re: /hindi|hinglish|language|bhasha|english/i },
  { name: 'objVyapar',    re: /vyapar|already (using|have)|pehle se|mera (already|abhi)|khatabook|mybill/i },
  { name: 'objExpensive', re: /expensive|mehnga|costly|sasta|cheaper|bahut zyada/i },
  { name: 'hello',        re: /^(hi|hello|hey|namaste|namaskar|salaam|ram ram)\b/i },
  { name: 'thanks',       re: /thank|thx|dhanyawaad|shukriya/i },
  { name: 'human',        re: /human|insaan|aadmi|real person|talk to (someone|person)/i },
];
function detectIntent(text) {
  for (const it of INTENTS) if (it.re.test(text)) return it.name;
  return null;
}

/* ─── State ───────────────────────────────────────────────────────── */
const state = {
  lang: 'en',
  category: null,
  phase: 'intro',
  messages: [],
  intent: null,
  greeted: false,
  pendingDemo: false,
  priceCycle: 'monthly',
  // Collected lead fields
  phone: null,
  name: '',
  shopName: '',
  city: '',
};

function saveSession() {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      lang: state.lang, category: state.category, phase: state.phase,
      messages: state.messages.slice(-30), intent: state.intent,
      greeted: state.greeted, priceCycle: state.priceCycle,
      phone: state.phone, name: state.name,
      shopName: state.shopName, city: state.city,
      ctxKey: state.ctxKey,
    }));
  } catch (e) {}
}
function loadSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    Object.assign(state, JSON.parse(raw));
    return true;
  } catch (e) { return false; }
}

/* ─── DOM refs ────────────────────────────────────────────────────── */
const root      = document.getElementById('hn-bot');
const fab       = document.getElementById('hn-fab');
const closeBtn  = document.getElementById('hn-close');
const langBtn   = document.getElementById('hn-lang-toggle');
const messagesEl= document.getElementById('hn-messages');
const quickEl   = document.getElementById('hn-quick');
const inputEl   = document.getElementById('hn-input');
const sendBtn   = document.getElementById('hn-send');
const micBtn    = document.getElementById('hn-mic');
const waLink    = document.getElementById('hn-wa-link');
const statusEl  = document.getElementById('hn-status');

/* ─── Render helpers ──────────────────────────────────────────────── */
function scrollBottom() {
  setTimeout(() => { messagesEl.scrollTop = messagesEl.scrollHeight; }, 30);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
}
function stripHtml(html) {
  const d = document.createElement('div'); d.innerHTML = html;
  return d.textContent || '';
}
function addMessage(role, html, opts = {}) {
  const div = document.createElement('div');
  div.className = 'hn-msg ' + (role === 'bot' ? 'hn-msg-bot' : 'hn-msg-user');
  div.innerHTML = html;
  messagesEl.appendChild(div);
  scrollBottom();
  if (!opts.skipPersist) {
    state.messages.push({ role, text: stripHtml(html), ts: Date.now() });
    saveSession();
  }
  return div;
}
function showTyping() {
  hideTyping();
  const t = document.createElement('div');
  t.className = 'hn-typing'; t.id = 'hn-typing';
  t.innerHTML = '<span></span><span></span><span></span>';
  messagesEl.appendChild(t); scrollBottom();
  statusEl.textContent = I[state.lang].statusTyping;
}
function hideTyping() {
  const t = document.getElementById('hn-typing');
  if (t) t.remove();
  statusEl.textContent = I[state.lang].status;
}
function setQuickReplies(replies) {
  quickEl.innerHTML = '';
  replies.forEach(r => {
    const b = document.createElement('button');
    b.className = 'hn-quick-btn' + (r.primary ? ' hn-primary' : '');
    b.textContent = r.label;
    b.onclick = () => {
      if (r.userText !== false) addMessage('user', escapeHtml(r.label));
      quickEl.innerHTML = '';
      if (typeof r.action === 'function') r.action();
    };
    quickEl.appendChild(b);
  });
}
async function botSay(html, delay = 600) {
  showTyping();
  await new Promise(r => setTimeout(r, delay));
  hideTyping();
  addMessage('bot', html);
}

/* ─── Flow ────────────────────────────────────────────────────────── */
async function startConversation(opts = {}) {
  if (ARTICLE_MODE && !(state.greeted && state.messages.length > 0 && !opts.fresh)) return startArticleConversation(opts);
  if (state.greeted && state.messages.length > 0 && !opts.fresh) {
    // Restore prior conversation
    messagesEl.innerHTML = '';
    state.messages.forEach(m => {
      const div = document.createElement('div');
      div.className = 'hn-msg ' + (m.role === 'bot' ? 'hn-msg-bot' : 'hn-msg-user');
      div.textContent = m.text;
      messagesEl.appendChild(div);
    });
    scrollBottom();
    if (state.phase === 'awaiting_phone')      await askPhone(state.pendingDemo || 'today');
    else if (state.phase === 'awaiting_name')  await askName();
    else if (state.phase === 'awaiting_shop')  await askShop();
    else if (state.phase === 'awaiting_city')  await askCity();
    else if (state.category) showIntentMenu();
    else await askCategory();
    return;
  }
  await askCategory();
}

async function askCategory() {
  state.phase = 'category';
  const L = I[state.lang];
  await botSay(`<strong>${L.welcome}</strong><br>${L.welcomeSub}`, 400);
  saveSession();
  setQuickReplies(L.categories.map(label => ({
    label,
    action: () => onCategorySelect(labelToKey(label))
  })));
}

async function onCategorySelect(key) {
  state.category = key;
  state.phase = 'menu';
  state.greeted = true;
  saveSession();
  track('category_select', { category: key });
  const cat = CATEGORIES[key];
  const content = cat[state.lang];
  await botSay(content.value, 700);
  await botSay(`<em>${content.cta}</em>`, 500);
  showIntentMenu();
}

function showIntentMenu() {
  if (ARTICLE_MODE) return showArticleMenu();
  state.phase = 'menu';
  saveSession();
  const L = I[state.lang];
  setQuickReplies(L.intentMenu.map(label => ({
    label,
    primary: label.toLowerCase().includes('demo'),
    action: () => handleMenuClick(label)
  })));
}

async function handleMenuClick(label) {
  const lower = label.toLowerCase();
  if (lower.includes('demo')) return askDemoTime();
  if (lower.includes('pric') || lower.includes('price')) return showPricing();
  if (lower.includes('feature')) return showFeatures();
  if (lower.includes('gst')) return showGst();
  if (lower.includes('whatsapp')) return openWhatsApp();
  showIntentMenu();
}

async function showPricing() {
  state.intent = 'pricing';
  saveSession();
  track('intent_pricing', { category: state.category });
  const L = I[state.lang];

  // First bubble: text intro
  await botSay(`<strong>${L.pricingTitle}</strong>`, 500);

  // Second bubble: pricing widget (rendered as HTML)
  showTyping();
  await new Promise(r => setTimeout(r, 600));
  hideTyping();
  const wrap = document.createElement('div');
  wrap.className = 'hn-msg hn-msg-bot';
  wrap.style.maxWidth = '94%';
  wrap.innerHTML = pricingWidgetHtml(state.priceCycle) +
    `<div style="font-size:12px;color:#777;margin-top:8px">${L.pricingFooter}</div>`;
  messagesEl.appendChild(wrap);
  // Wire toggle
  wrap.querySelectorAll('.hn-price-toggle button').forEach(b => {
    b.onclick = () => {
      state.priceCycle = b.getAttribute('data-cycle');
      saveSession();
      wrap.innerHTML = pricingWidgetHtml(state.priceCycle) +
        `<div style="font-size:12px;color:#777;margin-top:8px">${L.pricingFooter}</div>`;
      // Re-bind toggle
      wrap.querySelectorAll('.hn-price-toggle button').forEach(bb => {
        bb.onclick = () => { state.priceCycle = bb.getAttribute('data-cycle'); saveSession(); showPricingToggle(wrap); };
      });
      track('price_toggle', { cycle: state.priceCycle });
    };
  });
  scrollBottom();
  state.messages.push({ role: 'bot', text: '[pricing cards]', ts: Date.now() });
  saveSession();

  // Third bubble: CTA
  await botSay(L.seePricing, 700);
  setQuickReplies([
    { label: L.bookDemoCta, primary: true, action: askDemoTime },
    { label: L.demoWA, action: openWhatsApp },
  ]);
}

function showPricingToggle(wrap) {
  const L = I[state.lang];
  wrap.innerHTML = pricingWidgetHtml(state.priceCycle) +
    `<div style="font-size:12px;color:#777;margin-top:8px">${L.pricingFooter}</div>`;
  wrap.querySelectorAll('.hn-price-toggle button').forEach(b => {
    b.onclick = () => {
      state.priceCycle = b.getAttribute('data-cycle');
      saveSession();
      showPricingToggle(wrap);
      track('price_toggle', { cycle: state.priceCycle });
    };
  });
}

async function askDemoTime() {
  state.intent = 'demo';
  state.phase = 'demo_when';
  saveSession();
  track('intent_demo', { category: state.category });
  const L = I[state.lang];
  await botSay(L.askWhen, 400);
  setQuickReplies([
    { label: L.demoNow, primary: true, action: () => askPhone('today') },
    { label: L.demoTomorrow, action: () => askPhone('tomorrow') },
    { label: L.demoWA, action: openWhatsApp },
  ]);
}

async function showFeatures() {
  state.intent = 'features';
  saveSession();
  track('intent_features', { category: state.category });
  const cat = CATEGORIES[state.category || 'other'];
  await botSay(cat[state.lang].value, 600);
  await botSay(cat[state.lang].cta, 500);
  setQuickReplies([
    { label: I[state.lang].bookDemoCta, primary: true, action: askDemoTime },
    { label: I[state.lang].demoWA, action: openWhatsApp },
  ]);
}

async function showGst() {
  state.intent = 'gst';
  saveSession();
  track('intent_gst', { category: state.category });
  await botSay(I[state.lang].gst, 600);
  await botSay(I[state.lang].seePricing, 400);
  setQuickReplies([
    { label: I[state.lang].bookDemoCta, primary: true, action: askDemoTime },
    { label: I[state.lang].demoWA, action: openWhatsApp },
  ]);
}

function openWhatsApp() {
  track('whatsapp_open', { category: state.category, intent: state.intent });
  const cat = CATEGORIES[state.category || 'other'];
  const msg = state.lang === 'hi'
    ? `Namaste! Main RentalNow try karna chahta hoon.\nBusiness: ${cat[state.lang].label}`
    : `Hi! I'd like to try RentalNow.\nBusiness: ${cat.en.label}`;
  window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`, '_blank');
}

async function askPhone(timing) {
  state.phase = 'awaiting_phone';
  state.pendingDemo = timing;
  saveSession();
  track('demo_phone_prompt', { category: state.category, timing });
  await botSay(I[state.lang].askPhone, 300);
  inputEl.focus();
  inputEl.setAttribute('inputmode', 'tel');
  inputEl.setAttribute('placeholder', state.lang === 'hi' ? 'Mobile number…' : 'Mobile number…');
  quickEl.innerHTML = '';
}

function isValidIndianPhone(raw) {
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  if (digits.length === 11 && /^0[6-9]/.test(digits)) return digits.slice(1);
  if (digits.length === 12 && /^91[6-9]/.test(digits)) return digits.slice(2);
  return null;
}

async function handlePhoneSubmission(raw) {
  const valid = isValidIndianPhone(raw);
  if (!valid) {
    await botSay(I[state.lang].phoneInvalid, 300);
    return;
  }
  state.phone = '+91' + valid;
  saveSession();

  // Fire the partial lead save in the BACKGROUND. Do NOT await it — the CF
  // can cold-start for several seconds, and blocking here causes a dead
  // silence between the user's phone bubble and the next bot prompt.
  // saveChatLead dedupes by phoneDigits, so the later finalize call will
  // UPDATE the same doc with name/shop/city.
  saveLeadToBackend({ partial: true }).catch(e => {
    console.warn('[hn-bot] partial save bg failed (will retry on finalize):', e);
  });

  if (state.pendingDemo === 'resource') await showResource();
  if (state.pendingDemo === 'trial') return trialReady();
  // Immediately ask for name (optional, skippable) — no awkward pause.
  await askName();
}

async function askName() {
  state.phase = 'awaiting_name';
  saveSession();
  const L = I[state.lang];
  await botSay(L.askName, 400);
  inputEl.setAttribute('inputmode', 'text');
  inputEl.setAttribute('placeholder', L.namePh);
  inputEl.focus();
  setQuickReplies([
    { label: L.skip, userText: false, action: () => onFieldEntered('name', '') },
  ]);
}

async function askShop() {
  state.phase = 'awaiting_shop';
  saveSession();
  const L = I[state.lang];
  await botSay(L.askShop, 400);
  inputEl.setAttribute('placeholder', L.shopPh);
  inputEl.focus();
  setQuickReplies([
    { label: L.skip, userText: false, action: () => onFieldEntered('shopName', '') },
  ]);
}

async function askCity() {
  state.phase = 'awaiting_city';
  saveSession();
  const L = I[state.lang];
  await botSay(L.askCity, 400);
  inputEl.setAttribute('placeholder', L.cityPh);
  inputEl.focus();
  setQuickReplies([
    { label: L.skip, userText: false, action: () => onFieldEntered('city', '') },
  ]);
}

async function onFieldEntered(fieldName, value) {
  state[fieldName] = value;
  saveSession();
  track('lead_field_captured', { field: fieldName, hasValue: !!value });

  // Move to next prompt in the chain, or finish.
  if (fieldName === 'name') return askShop();
  if (fieldName === 'shopName') return askCity();
  if (fieldName === 'city') return finalizeLead();
}

async function finalizeLead() {
  state.phase = 'done';
  saveSession();

  // Final save with all fields. saveChatLead merges with existing doc.
  await saveLeadToBackend({ partial: false });

  inputEl.setAttribute('inputmode', 'text');
  inputEl.setAttribute('placeholder', I[state.lang].placeholder);

  const waMsg = buildCustomerWaMessage();
  await botSay((state.pendingDemo === 'resource' ? I[state.lang].resourceDone : I[state.lang].leadSaved).replace(/\n/g, '<br>'), 500);
  setQuickReplies([
    { label: I[state.lang].waContact, userText: false, primary: true,
      action: () => window.open(`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waMsg)}`, '_blank') },
  ]);
}

function buildCustomerWaMessage() {
  const sign = state.name ? `\n— ${state.name}` : '';
  if (state.lang === 'hi') return `Namaste, main vehicle rental business chalata hoon aur RentalNow ke baare mein jaanna chahta hoon. Kya aap madad kar sakte hain?${sign}`;
  return `Hi, I run a vehicle rental business and I'd like to know more about RentalNow. Could you help me get started?${sign}`;
}

async function saveLeadToBackend({ partial }) {
  const cat = CATEGORIES[state.category || 'other'];
  const lead = {
    phone: state.phone,
    category: state.category || 'unknown',
    categoryLabel: cat.en.label,
    intent: hnSafeIntent(),
    lang: state.lang,
    timing: (state.pendingDemo === 'resource' || state.pendingDemo === 'trial') ? 'today' : (state.pendingDemo || 'today'),
    name: state.name || '',
    shopName: state.shopName || '',
    city: state.city || '',
    chatSummary: state.messages.slice(-12).map(m => `${m.role}: ${m.text}`).join(' | '),
    source: 'hisaabnow.com chatbot',
    ts: new Date().toISOString(),
    userAgent: navigator.userAgent,
    referrer: document.referrer || 'direct',
    status: 'new',
  };
  Object.assign(lead, blogLeadFields(lead));

  let saved = false;
  let leadId = null;
  try {
    if (typeof window.HISAABNOW_SAVE_LEAD === 'function') {
      const r = await window.HISAABNOW_SAVE_LEAD(lead);
      saved = r !== false;
    } else if (CFG.saveLeadEndpoint) {
      const body = JSON.stringify(lead);
      // Send as application/json so the Firebase Functions Express body-parser
      // actually parses it into a JS object. Earlier this used text/plain to
      // skip the CORS preflight, but Firebase's parser treats text/plain as a
      // raw STRING — the CF then saw req.body.phone as undefined and rejected
      // every lead with "Invalid phone number" (400). The CF allows the
      // hisaabnow.com origin, so the preflight succeeds. credentials:'omit'
      // means no cookies cross the boundary, so the ITP concern that
      // originally motivated text/plain doesn't apply here.
      const r = await fetch(CFG.saveLeadEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
        credentials: 'omit',
        mode: 'cors',
        cache: 'no-store',
      });
      if (r.ok) {
        const data = await r.json().catch(() => ({}));
        saved = true;
        leadId = data.leadId || null;
      } else {
        // Surface the actual server error so admin testing isn't blind.
        const errText = await r.text().catch(() => '');
        console.error('[hn-bot] save lead non-OK:', r.status, errText);
      }
    }
  } catch (e) {
    console.error('[hn-bot] save lead failed (will try sendBeacon):', e);
    // BELT-AND-BRACES: if fetch failed entirely (network, CORS), use
    // sendBeacon. It's fire-and-forget but guarantees delivery on iOS Safari
    // where fetch can fail silently mid-flow. sendBeacon doesn't let us set
    // custom Content-Type headers — it always sends as the Blob's type, and
    // application/json from a Blob triggers preflight (which beacons can't
    // do). So for the beacon path we fall back to text/plain; if the CF
    // can't parse it, at least the raw bytes hit Firestore via the beacon
    // logger, and the next finalize call (with proper JSON) overwrites the
    // same doc (saveChatLead dedupes by phoneDigits).
    try {
      if (navigator.sendBeacon && CFG.saveLeadEndpoint) {
        const blob = new Blob([JSON.stringify(lead)], { type: 'text/plain;charset=UTF-8' });
        const beaconOk = navigator.sendBeacon(CFG.saveLeadEndpoint, blob);
        if (beaconOk) saved = true;
        console.info('[hn-bot] sendBeacon fallback:', beaconOk);
      }
    } catch (e2) { console.warn('[hn-bot] sendBeacon also failed:', e2); }
  }

  track(partial ? 'lead_captured_partial' : 'lead_captured', {
    category: state.category, intent: state.intent,
    timing: lead.timing, saved,
    hasName: !!state.name, hasShop: !!state.shopName, hasCity: !!state.city,
  });
  return { saved, leadId };
}

/* ─── Free-text router ────────────────────────────────────────────── */
async function handleUserText(text) {
  const trimmed = text.trim();
  if (!trimmed) return;
  addMessage('user', escapeHtml(trimmed));

  // Digits only (a phone number) says nothing about language — keep the page's language.
  const detected = detectLang(trimmed);
  if (/[A-Za-z\u0900-\u097F]/.test(trimmed) && detected !== state.lang) setLang(detected, true);

  if (state.phase === 'awaiting_phone') return handlePhoneSubmission(trimmed);
  if (state.phase === 'awaiting_name')  return onFieldEntered('name', trimmed.slice(0, 100));
  if (state.phase === 'awaiting_shop')  return onFieldEntered('shopName', trimmed.slice(0, 120));
  if (state.phase === 'awaiting_city')  return onFieldEntered('city', trimmed.slice(0, 80));

  if (!state.category) {
    const cat = matchCategory(trimmed);
    if (cat) return onCategorySelect(cat);
  }

  const intent = detectIntent(trimmed);
  if (intent) return routeIntent(intent);

  // AI fallback if configured
  const ai = window.HISAABNOW_AI;
  if (ai && ai.enabled && ai.endpoint) {
    try {
      showTyping();
      const r = await fetch(ai.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: state.messages.slice(-8),
          userMessage: trimmed,
          category: state.category,
          lang: state.lang,
        }),
      });
      const data = await r.json();
      hideTyping();
      if (data && data.reply) {
        addMessage('bot', escapeHtml(data.reply).replace(/\n/g, '<br>'));
        showIntentMenu();
        return;
      }
    } catch (e) {
      hideTyping();
      console.warn('[hn-bot] AI fallback failed', e);
    }
  }

  await botSay(I[state.lang].fallback, 500);
  setQuickReplies([
    { label: I[state.lang].bookDemoCta, primary: true, action: askDemoTime },
    { label: I[state.lang].demoWA, action: openWhatsApp },
  ]);
}

async function routeIntent(intent) {
  state.intent = intent;
  switch (intent) {
    case 'pricing': return showTrialInfo();
    case 'demo': return askDemoTime();
    case 'features': return showFeatures();
    case 'gst': return showFeatures();
    case 'whatsapp': return openWhatsApp();
    case 'objVyapar':
      await botSay(I[state.lang].objVyapar, 600);
      return askDemoTime();
    case 'objExpensive':
      await botSay(I[state.lang].objExpensive, 600);
      return askDemoTime();
    case 'language':
      await botSay(I[state.lang].objHindi, 500);
      return showIntentMenu();
    case 'hello':
      if (!state.category) return askCategory();
      await botSay(state.lang === 'hi' ? "Namaste! 👋 Aage kya help chahiye?" : "Hi there! 👋 What would you like to know?", 400);
      return showIntentMenu();
    case 'thanks':
      await botSay(state.lang === 'hi' ? "Aapka swagat hai 🙏" : "You're welcome 🙏", 400);
      return showIntentMenu();
    case 'human':
      return openWhatsApp();
  }
  return showIntentMenu();
}

/* ─── GA4 tracking ────────────────────────────────────────────────── */
function track(eventName, params = {}) {
  try {
    if (typeof window.gtag === 'function') {
      window.gtag('event', 'rn_chatbot_' + eventName, Object.assign({ article: CTX ? CTX.slug : undefined }, params));
    }
  } catch (e) {}
}

/* ─── Language ────────────────────────────────────────────────────── */
function setLang(lang, silent) {
  if (lang !== 'en' && lang !== 'hi') return;
  state.lang = lang;
  root.setAttribute('data-lang', lang);
  langBtn.textContent = lang === 'en' ? 'EN' : 'हि';
  inputEl.setAttribute('placeholder', I[lang].placeholder);
  statusEl.textContent = I[lang].status;
  saveSession();
  if (!silent) track('lang_toggle', { lang });
}

/* ─── Voice ───────────────────────────────────────────────────────── */
let recognition = null;
function setupVoice() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { micBtn.style.display = 'none'; return; }
  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = false;
  micBtn.addEventListener('click', () => {
    if (micBtn.classList.contains('hn-listening')) { recognition.stop(); return; }
    recognition.lang = state.lang === 'hi' ? 'hi-IN' : 'en-IN';
    try { recognition.start(); micBtn.classList.add('hn-listening'); track('voice_start', { lang: state.lang }); }
    catch (e) {}
  });
  recognition.onresult = (e) => {
    inputEl.value = e.results[0][0].transcript;
    micBtn.classList.remove('hn-listening');
    handleSend();
  };
  recognition.onerror = recognition.onend = () => micBtn.classList.remove('hn-listening');
}

/* ─── Send ────────────────────────────────────────────────────────── */
function handleSend() {
  const v = inputEl.value;
  if (!v.trim()) return;
  inputEl.value = '';
  handleUserText(v);
}

/* ─── Open / close ────────────────────────────────────────────────── */
function openChat(opts = {}) {
  root.classList.add('hn-open', 'hn-engaged');
  track('chat_open', { entry: opts.entry || 'fab' });
  if (!state.greeted) setTimeout(() => startConversation(opts), 200);
  else startConversation(opts);
}
function closeChat() {
  root.classList.remove('hn-open');
  track('chat_close', { phase: state.phase });
}

/* ─── Public API ──────────────────────────────────────────────────── */
window.HisaabNowChat = {
  open: () => openChat({ entry: 'api' }),
  openDemo: async () => {
    openChat({ entry: 'cta_demo' });
    // Wait for initial render, then jump to demo step if user has chosen category;
    // otherwise let them pick category first — demo step will be the next prompt.
    setTimeout(async () => {
      if (state.greeted && state.category && state.phase !== 'awaiting_phone') {
        await askDemoTime();
      }
    }, 700);
  },
  openPricing: async () => {
    openChat({ entry: 'cta_pricing' });
    setTimeout(async () => {
      if (state.greeted && state.category) await showPricing();
    }, 700);
  },
  close: closeChat,
  toggle: () => root.classList.contains('hn-open') ? closeChat() : openChat({ entry: 'api_toggle' }),
};

/* ─── Wire events ─────────────────────────────────────────────────── */
fab.addEventListener('click', () => {
  if (root.classList.contains('hn-open')) closeChat();
  else openChat({ entry: 'fab' });
});
closeBtn.addEventListener('click', closeChat);
langBtn.addEventListener('click', () => setLang(state.lang === 'en' ? 'hi' : 'en'));
sendBtn.addEventListener('click', handleSend);
inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); handleSend(); } });
waLink.addEventListener('click', () => track('header_wa_click', { phase: state.phase }));

// Wire any page element with [data-hn-chat] attribute
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-hn-chat]');
  if (!trigger) return;
  e.preventDefault();
  const action = trigger.getAttribute('data-hn-chat');
  if (action === 'demo') window.HisaabNowChat.openDemo();
  else if (action === 'pricing') window.HisaabNowChat.openPricing();
  else window.HisaabNowChat.open();
});

/* ─── Mobile keyboard handling ────────────────────────────────────── */
/* With `interactive-widget=resizes-content` in the viewport meta + 100dvh
   on .hn-panel, the browser handles keyboard layout automatically: the
   layout viewport shrinks to the area above the keyboard, so the panel
   stays full-height and the input stays visible.

   We DROPPED the old visualViewport-based --hn-vh resize because the
   `vv.resize` + `vv.scroll` listeners were racing on Android Chrome
   (keyboard animation + URL-bar collapse fire both events out of order),
   which made the panel snap between half-screen and full-screen
   unpredictably during keyboard show/hide.

   All that's left is to make sure the input + latest bot message are
   scrolled into view when the user taps the input. */
function setupMobileKeyboard() {
  if (!inputEl) return;
  inputEl.addEventListener('focus', () => {
    // Wait for the keyboard to finish opening before measuring/scrolling.
    setTimeout(() => {
      try { inputEl.scrollIntoView({ block: 'end', behavior: 'smooth' }); } catch (e) {}
      scrollBottom();
    }, 300);
  });
}

/* ═══ BLOG LAYER — article-aware greeting, lead attribution, teaser, CTA ═══ */
function hnAttribution() {
  var out = { gclid: null, utmSource: null, utmMedium: null, utmCampaign: null, utmTerm: null, utmContent: null };
  try {
    var p = new URLSearchParams(location.search);
    var fromUrl = { gclid: p.get('gclid'), utmSource: p.get('utm_source'), utmMedium: p.get('utm_medium'),
                    utmCampaign: p.get('utm_campaign'), utmTerm: p.get('utm_term'), utmContent: p.get('utm_content') };
    if (Object.keys(fromUrl).some(function (k) { return fromUrl[k]; })) {
      try { sessionStorage.setItem('hn_lp_attribution', JSON.stringify(fromUrl)); } catch (e) {}
      return fromUrl;
    }
    var st = sessionStorage.getItem('hn_lp_attribution');
    if (st) return Object.assign(out, JSON.parse(st));
  } catch (e) {}
  return out;
}

// saveChatLead rejects (HTTP 400) any intent outside this list.
var HN_OK_INTENTS = ['demo', 'pricing', 'features', 'gst', 'whatsapp', 'objVyapar', 'objExpensive', 'language', 'unknown'];
function hnSafeIntent() {
  if (state.pendingDemo === 'resource') return 'unknown';
  return HN_OK_INTENTS.indexOf(state.intent) >= 0 ? state.intent : 'demo';
}

function articleDef() {
  if (!CTX) return null;
  if (CTX.def) return CTX.def;
  var key = matchCategory(CTX.title + ' ' + CTX.slug.replace(/-/g, ' ')) || 'fleet';
  var t = escapeHtml(CTX.title);
  return { cat: key, generated: true,
    en: { hook: "👋 Reading <strong>" + t + "</strong>? RentalNow helps bike, scooty and car rental shops with bookings, deposits and the day's earnings on one phone.",
          teaser: "Run your rental shop from one phone. Try free for 14 days 👇" },
    hi: { hook: "👋 <strong>" + t + "</strong> padh rahe hain? RentalNow bike, scooty aur car rental shops ki booking, deposit aur din ki kamaai ek phone pe dikhata hai.",
          teaser: "Rental shop ek phone se chalaiye. 14 din free try kariye 👇" } };
}

function blogLeadFields(lead) {
  var a = hnAttribution();
  var paid = !!a.gclid;
  var kind = state.pendingDemo === 'resource' ? 'template' : (state.pendingDemo === 'trial' ? 'trial' : (lead.intent || 'chat'));
  return {
    source: 'rentalnow · ' + CTX.slug,
    lpVariant: 'rentalnow',
    category: 'other',
    categoryLabel: CATEGORIES[state.category || 'fleet'].en.label,
    cta: CTX.slug,
    paidClick: paid,
    gclid: a.gclid, utmSource: a.utmSource, utmMedium: a.utmMedium,
    utmCampaign: a.utmCampaign, utmTerm: a.utmTerm, utmContent: a.utmContent,
    landingPath: location.pathname,
    pageUrl: location.href,
    articleSlug: CTX.slug,
    articleTitle: CTX.title,
    articleLang: CTX.pageLang,
    chatSummary: '[rentalnow · ' + CTX.slug + ' · ' + kind + (paid ? ' · PAID' : '') + '] ' + lead.chatSummary,
  };
}

async function startArticleConversation(opts) {
  var d = articleDef();
  state.ctxKey = CTX.key;
  state.category = d.cat;
  state.greeted = true;
  state.phase = 'menu';
  saveSession();
  track('article_open', { entry: opts.entry || 'fab', category: d.cat });
  var hook = (d[state.lang] || d.en).hook;
  // A "Book demo" / "Pricing" click that opened the chat: show the hook instantly, no menu —
  // openDemo()/openPricing() move the conversation on by themselves.
  if (opts.entry && String(opts.entry).indexOf('cta_') === 0) { addMessage('bot', hook); return; }
  await botSay(hook, 500);
  showArticleMenu();
}

function showArticleMenu() {
  state.phase = 'menu';
  saveSession();
  var L = I[state.lang];
  var d = articleDef();
  var replies = [];
  if (d.resource) replies.push({ label: d.resource[state.lang] || d.resource.en, primary: true, action: askResource });
  replies.push({ label: L.trialBtn, primary: !d.resource, action: askTrial });
  replies.push({ label: L.featuresBtn, action: showFeatures });
  replies.push({ label: L.demoBtn, action: askDemoTime });
  replies.push({ label: L.waBtn, action: openWhatsApp });
  setQuickReplies(replies);
}

async function askTrial() {
  state.intent = 'demo';
  track('trial_click', { article: CTX.slug });
  await botSay(I[state.lang].trialAsk, 400);
  state.phase = 'awaiting_phone';
  state.pendingDemo = 'trial';
  saveSession();
  inputEl.setAttribute('inputmode', 'tel');
  inputEl.setAttribute('placeholder', 'Mobile number…');
  inputEl.focus();
  quickEl.innerHTML = '';
}

async function trialReady() {
  state.phase = 'done';
  saveSession();
  await botSay(I[state.lang].trialReady, 400);
  setQuickReplies([
    { label: I[state.lang].trialGo, userText: false, primary: true, action: goTrial },
    { label: I[state.lang].waBtn, userText: false, action: openWhatsApp },
  ]);
}

function goTrial() {
  var v = String(state.phone || '').replace(/\D/g, '').slice(-10);
  var src = 'chat-' + CTX.slug;
  track('trial_go', { article: CTX.slug });
  // Same hand-off as the page's own sign-up form: the app gets the number and sends the OTP.
  try { sessionStorage.setItem('rn_intent', JSON.stringify({ ph: v, t: Date.now(), src: src })); } catch (e) {}
  location.href = '/Rent/?ph=' + v + '&src=' + encodeURIComponent(src);
}

async function showTrialInfo() {
  state.intent = 'pricing';
  saveSession();
  await botSay(I[state.lang].trialInfo, 500);
  showArticleMenu();
}

async function askResource() {
  state.intent = 'resource';
  track('resource_click', { article: CTX.slug });
  await botSay(state.lang === 'hi'
    ? "Zaroor! Apna mobile number bhejiye — template ka link turant yahin mil jayega 👇"
    : "Sure! Share your mobile number and I'll give you the download link right here 👇", 400);
  state.phase = 'awaiting_phone';
  state.pendingDemo = 'resource';
  saveSession();
  inputEl.setAttribute('inputmode', 'tel');
  inputEl.setAttribute('placeholder', 'Mobile number…');
  inputEl.focus();
  quickEl.innerHTML = '';
}

async function showResource() {
  var d = articleDef();
  if (!d || !d.resource) return;
  var url = d.resource.url;
  var name = (d.resource[state.lang] || d.resource.en).replace(/^📄\s*/, '');
  track('resource_unlocked', { article: CTX.slug });
  await botSay('✅ ' + (state.lang === 'hi' ? 'Yeh raha aapka' : "Here's your") + ' <strong>' + escapeHtml(name) + '</strong>:<br><a href="' + url +
    '" target="_blank" rel="noopener" download style="color:#D98B05;font-weight:700">⬇️ ' + (state.lang === 'hi' ? 'Download kariye' : 'Download now') + '</a>', 500);
}

function setupTeaser() {
  if (!ARTICLE_MODE) return;
  var seenKey = 'hn_teaser_' + CTX.key;
  try { if (sessionStorage.getItem(seenKey)) return; } catch (e) {}
  var shown = false;
  function show() {
    if (shown || root.classList.contains('hn-open')) return;
    shown = true;
    try { sessionStorage.setItem(seenKey, '1'); } catch (e) {}
    var d = articleDef();
    var t = document.createElement('div');
    t.className = 'hn-teaser';
    t.innerHTML = '<button class="hn-teaser-x" aria-label="Dismiss">×</button><span></span>';
    t.querySelector('span').textContent = (d[state.lang] || d.en).teaser;
    root.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('hn-teaser-in'); });
    t.addEventListener('click', function (e) {
      if (e.target.closest('.hn-teaser-x')) { t.remove(); track('teaser_dismiss'); return; }
      t.remove(); track('teaser_click'); openChat({ entry: 'teaser' });
    });
    var obs = new MutationObserver(function () { if (root.classList.contains('hn-open')) { t.remove(); obs.disconnect(); } });
    obs.observe(root, { attributes: true, attributeFilter: ['class'] });
    setTimeout(function () { if (t.parentNode) t.remove(); }, 20000);
    track('teaser_show');
  }
  setTimeout(show, 8000);
  window.addEventListener('scroll', function onScroll() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    if (h > 0 && window.scrollY / h > 0.4) { window.removeEventListener('scroll', onScroll); show(); }
  }, { passive: true });
}

function setupArticleCta() {
  // A "book a demo call" button under each page's own free-trial form.
  var box = document.querySelector('.band .wrap');
  if (!box || box.querySelector('[data-hn-chat]')) return;
  var b = document.createElement('a');
  b.href = '#';
  b.setAttribute('data-hn-chat', 'demo');
  b.textContent = state.lang === 'hi' ? '📅 Pehle demo dekhna hai? Chat kariye' : '📅 Want a demo first? Chat with us';
  b.style.cssText = 'display:inline-block;margin-top:14px;padding:10px 20px;border:2px solid #F5A623;color:#F5A623;border-radius:12px;font-weight:700;text-decoration:none';
  box.appendChild(b);
}


/* ─── Init ────────────────────────────────────────────────────────── */
(function init() {
  const pageLang = (typeof window.currentLang === 'string') ? window.currentLang
    : (CTX && CTX.pageLang) || 'en';
  setLang(pageLang === 'hi' ? 'hi' : 'en', true);
  loadSession();
  if (CTX && state.ctxKey !== CTX.key) {
    Object.assign(state, { category: null, phase: 'intro', messages: [], intent: null, greeted: false,
      pendingDemo: false, phone: null, name: '', shopName: '', city: '', ctxKey: CTX.key, lang: CTX.pageLang });
  }
  setLang(state.lang, true);
  setupVoice();
  setupMobileKeyboard();

  // Sync language on page changes
  new MutationObserver(() => {
    const newLang = document.documentElement.getAttribute('data-lang');
    if (newLang && newLang !== state.lang) setLang(newLang === 'hi' ? 'hi' : 'en', true);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-lang'] });

  setupTeaser();
  setupArticleCta();

  // Optional auto-open
  if (CFG.autoOpenDelaySec > 0) {
    try {
      if (!localStorage.getItem('hn_chat_auto_seen')) {
        setTimeout(() => {
          if (!root.classList.contains('hn-open')) openChat({ entry: 'auto' });
          localStorage.setItem('hn_chat_auto_seen', '1');
        }, CFG.autoOpenDelaySec * 1000);
      }
    } catch (e) {}
  }
})();

})();

  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

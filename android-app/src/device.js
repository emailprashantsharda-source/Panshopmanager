// Gives the web screens the browser features Android's WebView does not have.
import { registerPlugin } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { FirebaseMessaging } from '@capacitor-firebase/messaging';

const HN = registerPlugin('HNDevice');
const warn = (what, e) => console.warn('[app] ' + what + ':', (e && e.message) || e);
const define = (obj, name, value) => Object.defineProperty(obj, name, { configurable: true, value });

// ---- Printing (bills, KOT, price list, reports) ----
let lastPrint = 0;
function printHtml(html) {
  if (Date.now() - lastPrint < 1500) return; // some screens call print twice
  lastPrint = Date.now();
  HN.print({ html: html ? html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\sonload="[^"]*"/gi, '') : '' })
    .catch((e) => warn('print', e));
}
window.print = () => printHtml('');
const hooked = new WeakSet();
function hook(win) {
  try {
    if (win && !hooked.has(win)) {
      hooked.add(win);
      win.print = () => printHtml(win.document.documentElement.outerHTML);
    }
  } catch (e) {}
  return win;
}
const frameWindow = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', {
  configurable: true,
  get() { return hook(frameWindow.get.call(this)); },
});
// Screens that print through a new blank window get a hidden frame instead.
const realOpen = window.open.bind(window);
window.open = (url, ...rest) => {
  if (url && url !== 'about:blank') return realOpen(url, ...rest);
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(frame);
  setTimeout(() => frame.remove(), 60000);
  return frame.contentWindow;
};

// ---- Sharing and downloading files ----
const safeName = (n) => String(n || 'hisaabnow-file').replace(/[^\w.\- ]+/g, '-');
async function saveToCache(blob, name) {
  const data = await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  return (await Filesystem.writeFile({ path: 'shared/' + safeName(name), data, directory: Directory.Cache, recursive: true })).uri;
}
define(navigator, 'canShare', () => true);
define(navigator, 'share', async (d = {}) => {
  const files = await Promise.all((d.files || []).map((f) => saveToCache(f, f.name)));
  const options = { title: d.title, text: d.text, url: d.url };
  if (files.length) options.files = files;
  try { await Share.share(options); } catch (e) {
    if (/cancel/i.test((e && e.message) || '')) { const a = new Error('cancelled'); a.name = 'AbortError'; throw a; }
    throw e;
  }
});
function download(a) {
  const name = a.getAttribute('download') || 'hisaabnow-file';
  fetch(a.href).then((r) => r.blob()).then((b) => saveToCache(b, name))
    .then((uri) => Share.share({ title: name, files: [uri], dialogTitle: 'Save or send file' }))
    .catch((e) => { if (!/cancel/i.test((e && e.message) || '')) warn('download', e); });
}
const isDownload = (a) => a.hasAttribute('download') && /^(blob|data):/.test(a.href);
const realClick = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () { if (isDownload(this)) download(this); else realClick.call(this); };
document.addEventListener('click', (e) => {
  const a = e.target && e.target.closest && e.target.closest('a[download]');
  if (a && isDownload(a)) { e.preventDefault(); download(a); }
}, true);

// ---- Contact picker (no contacts permission needed: Android shows its own list) ----
define(navigator, 'contacts', {
  select: async () => {
    const c = await HN.pickContact();
    return c && c.tel ? [{ name: [c.name || ''], tel: [c.tel] }] : [];
  },
});

// ---- Voice billing ----
// One utterance per start(), reported like the browser API. Screens that want to keep listening restart on "end".
class Recognition {
  constructor() { this.lang = 'en-IN'; this.continuous = false; this.maxAlternatives = 1; this.silences = 0; this.run = 0; }
  start() { this.listen(++this.run); }
  async listen(run) {
    try {
      if ((await SpeechRecognition.requestPermissions()).speechRecognition !== 'granted') return this.end(run, 'not-allowed');
      const { matches } = await SpeechRecognition.start({ language: this.lang, maxResults: Math.max(this.maxAlternatives || 1, 1), popup: false, partialResults: false });
      if (run !== this.run) return;
      if (matches && matches.length) {
        this.silences = 0;
        const result = Object.assign(matches.map((transcript) => ({ transcript, confidence: 0.9 })), { isFinal: true });
        if (this.onresult) this.onresult({ resultIndex: 0, results: [result] });
      }
      this.end(run);
    } catch (e) {
      const m = String((e && e.message) || e);
      if (/permission/i.test(m)) return this.end(run, 'not-allowed');
      // Silence: a continuous session just listens again, a few times at most.
      if (/no (speech|match)/i.test(m)) return this.end(run, this.continuous && ++this.silences < 3 ? null : 'no-speech');
      this.end(run, m);
    }
  }
  end(run, error) {
    if (run !== this.run) return;
    if (error && this.onerror) this.onerror({ error });
    if (this.onend) this.onend();
  }
  stop() { SpeechRecognition.stop().catch(() => {}); }
  abort() { this.run++; SpeechRecognition.stop().catch(() => {}); }
}
window.SpeechRecognition = window.webkitSpeechRecognition = Recognition;

// ---- Notifications ----
class AppNotification {
  static permission = 'default';
  static async requestPermission() {
    const { receive } = await FirebaseMessaging.requestPermissions();
    AppNotification.permission = receive === 'granted' ? 'granted' : 'denied';
    return AppNotification.permission;
  }
  close() {}
}
window.Notification = AppNotification;
window.PushManager = window.PushManager || function PushManager() {};
FirebaseMessaging.checkPermissions()
  .then(({ receive }) => { if (receive === 'granted') AppNotification.permission = 'granted'; })
  .catch(() => {});
if (navigator.serviceWorker) navigator.serviceWorker.register = async () => ({ active: true });

// Ask once, right after the first sign-in, and switch the daily summary on if allowed.
// A user who has already chosen on or off in Settings is left alone.
const ASKED = 'hn_app_notif_asked';
const askTimer = setInterval(async () => {
  try {
    if (localStorage.getItem(ASKED) || localStorage.getItem('hn_notifications_enabled') !== null) return clearInterval(askTimer);
    if (!(window.kfAuth && window.kfAuth.currentUser && window.kfRequestFCMToken)) return;
    clearInterval(askTimer);
    const res = await window.kfRequestFCMToken();
    // Any other failure (no network, say) is tried again on the next launch.
    if (res && (res.ok || res.reason === 'denied')) localStorage.setItem(ASKED, '1');
    if (window.App && window.App._renderNotificationsToggle) window.App._renderNotificationsToggle();
  } catch (e) {
    console.warn('[app] notification prompt failed', e);
  }
}, 2000);

export const messaging = {
  getMessaging: () => ({}),
  getToken: async () => (await FirebaseMessaging.getToken()).token,
  deleteToken: () => FirebaseMessaging.deleteToken(),
  onMessage: (_m, cb) => {
    FirebaseMessaging.addListener('notificationReceived', ({ notification: n }) =>
      cb({ notification: { title: n.title, body: n.body }, data: n.data || {} }));
  },
};

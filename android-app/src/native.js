// Runs only inside the Android app. Replaces the browser-only parts the web app relies on.
import * as appMod from 'firebase/app';
import * as authMod from 'firebase/auth';
import * as fsMod from 'firebase/firestore';
import * as fnMod from 'firebase/functions';
import * as acMod from 'firebase/app-check';
import * as msgMod from 'firebase/messaging';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { FirebaseAppCheck } from '@capacitor-firebase/app-check';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import services from '../android/app/google-services.json';

const android = services.client.find((c) => c.client_info.android_client_info.package_name === 'com.hisaabnow.pos');
const config = {
  apiKey: android.api_key[0].current_key,
  authDomain: 'panshopmanager.firebaseapp.com',
  projectId: services.project_info.project_id,
  storageBucket: services.project_info.storage_bucket,
  messagingSenderId: services.project_info.project_number,
  appId: android.client_info.mobilesdk_app_id,
};

// ---- Screens should behave like an installed app (no "install" prompts) ----
try { sessionStorage.setItem('hn_play_app', '1'); } catch (e) {}
const realMatchMedia = window.matchMedia.bind(window);
window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? realMatchMedia('all') : realMatchMedia(q));

// ---- App Check: Play Integrity instead of reCAPTCHA ----
let appCheckInit;
function PlayIntegrityProvider() {
  return new acMod.CustomProvider({
    getToken: async () => {
      appCheckInit = appCheckInit || FirebaseAppCheck.initialize();
      await appCheckInit;
      const t = await FirebaseAppCheck.getToken();
      return { token: t.token, expireTimeMillis: t.expireTimeMillis || Date.now() + 30 * 60 * 1000 };
    },
  });
}

// ---- Auth: native OTP instead of the reCAPTCHA web flow ----
let auth;
const getAuth = (app) => (auth = auth || authMod.initializeAuth(app, { persistence: authMod.indexedDBLocalPersistence }));
class RecaptchaVerifier { render() { return Promise.resolve(0); } clear() {} }

const signInWithCode = (verificationId, code) =>
  authMod.signInWithCredential(auth, authMod.PhoneAuthProvider.credential(verificationId, code));

async function signInWithPhoneNumber(_auth, phoneNumber) {
  await FirebaseAuthentication.removeAllListeners();
  return new Promise((resolve, reject) => {
    let verificationId = null;
    const result = { confirm: (code) => signInWithCode(verificationId, code) };
    (async () => {
      await FirebaseAuthentication.addListener('phoneCodeSent', (e) => { verificationId = e.verificationId; resolve(result); });
      await FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => {
        const err = new Error(e.message || 'Phone verification failed');
        err.code = /blocked|unusual|quota|too.many/i.test(err.message) ? 'auth/too-many-requests' : 'auth/phone-verification-failed';
        reject(err);
      });
      // Android can verify the SMS by itself; sign in directly when it does.
      await FirebaseAuthentication.addListener('phoneVerificationCompleted', async (e) => {
        try {
          if (verificationId && e.verificationCode) await signInWithCode(verificationId, e.verificationCode);
          resolve(result);
        } catch (err) { reject(err); }
      });
      await FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber });
    })().catch(reject);
  });
}

// ---- Google Play: the same two browser APIs the web billing code already calls ----
const subs = { productType: PURCHASE_TYPE.SUBS };
const listPurchases = async () =>
  ((await NativePurchases.getPurchases(subs)).purchases || [])
    .filter((p) => p.purchaseToken && (p.purchaseState === undefined || p.purchaseState === '1'))
    .map((p) => ({ itemId: p.productIdentifier, purchaseToken: p.purchaseToken }));

window.getDigitalGoodsService = async () => ({
  listPurchases,
  getDetails: async (skus) =>
    ((await NativePurchases.getProducts({ productIdentifiers: skus, ...subs })).products || []).map((p) => ({
      itemId: p.planIdentifier || p.identifier, title: p.title, price: { currency: p.currencyCode, value: String(p.price) },
    })),
});

async function basePlanFor(sku) {
  const { products } = await NativePurchases.getProducts({ productIdentifiers: [sku], ...subs });
  const plans = (products || []).map((p) => p.identifier).filter(Boolean);
  return plans.includes('monthly') ? 'monthly' : plans[0];
}

window.PaymentRequest = class {
  constructor(methods) { this.data = methods[0].data; }
  async show() {
    const { sku, basePlanId, oldSkuPurchaseToken } = this.data;
    const options = {
      productIdentifier: sku,
      planIdentifier: basePlanId || (await basePlanFor(sku)),
      quantity: 1,
      autoAcknowledgePurchases: false, // the server acknowledges after checking
      ...subs,
    };
    if (oldSkuPurchaseToken) {
      // Upgrading must replace the old plan. Never fall back to a second subscription.
      if (!(await NativePurchases.isSubscriptionReplacementSupported()).supported) throw new Error('upgrade_not_supported');
      const old = (await listPurchases()).find((p) => p.purchaseToken === oldSkuPurchaseToken);
      Object.assign(options, { oldPurchaseToken: oldSkuPurchaseToken, oldProductIdentifier: old && old.itemId, replacementMode: 'WITH_TIME_PRORATION' });
    }
    try {
      const t = await NativePurchases.purchaseProduct(options);
      return { details: { token: t.purchaseToken }, complete: async () => {} };
    } catch (e) {
      if (/cancel/i.test((e && e.message) || '')) { const a = new Error('cancelled'); a.name = 'AbortError'; throw a; }
      throw e;
    }
  }
};

window.HNNative = {
  fb: {
    app: { ...appMod, initializeApp: () => appMod.initializeApp(config) },
    auth: { ...authMod, getAuth, setPersistence: async () => {}, RecaptchaVerifier, signInWithPhoneNumber },
    firestore: fsMod,
    functions: fnMod,
    'app-check': { ...acMod, ReCaptchaV3Provider: PlayIntegrityProvider },
    messaging: msgMod,
  },
};

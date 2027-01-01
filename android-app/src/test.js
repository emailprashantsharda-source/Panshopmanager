// Proof-of-concept screen: native OTP login, Play Integrity App Check and a yearly Play subscription.
// Not part of the website. Uses the same Firebase project and server function as the live app.
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, CustomProvider } from 'firebase/app-check';
import { initializeAuth, indexedDBLocalPersistence, PhoneAuthProvider, signInWithCredential } from 'firebase/auth';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { FirebaseAppCheck } from '@capacitor-firebase/app-check';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';

const app = initializeApp({
  apiKey: 'AIzaSyB8v9gYxCg4qBfLl2J08D9TeUVygKVAqC8',
  authDomain: 'panshopmanager.firebaseapp.com',
  projectId: 'panshopmanager',
  storageBucket: 'panshopmanager.firebasestorage.app',
  messagingSenderId: '448042777087',
  appId: '1:448042777087:web:9b4c4a0bd4dbc425bccfca',
});

const $ = (id) => document.getElementById(id);
const log = (m) => { $('log').textContent += m + '\n'; };
const fail = (where, e) => log(where + ' failed: ' + ((e && (e.code || e.message)) || e));

const appCheckReady = FirebaseAppCheck.initialize().then(() => {
  initializeAppCheck(app, {
    provider: new CustomProvider({
      getToken: async () => {
        const r = await FirebaseAppCheck.getToken();
        return { token: r.token, expireTimeMillis: r.expireTimeMillis || Date.now() + 30 * 60 * 1000 };
      },
    }),
    isTokenAutoRefreshEnabled: true,
  });
});
appCheckReady.catch((e) => fail('App check', e));

const auth = initializeAuth(app, { persistence: indexedDBLocalPersistence });
let verificationId = null;

async function finishLogin(code) {
  await signInWithCredential(auth, PhoneAuthProvider.credential(verificationId, code));
  log('Logged in.');
}

FirebaseAuthentication.addListener('phoneCodeSent', (e) => { verificationId = e.verificationId; log('OTP sent.'); });
FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => log('OTP failed: ' + e.message));
FirebaseAuthentication.addListener('phoneVerificationCompleted', (e) => {
  if (verificationId && e.verificationCode) finishLogin(e.verificationCode).catch((err) => fail('Login', err));
});

$('send').onclick = async () => {
  const n = $('phone').value.replace(/\D/g, '');
  if (n.length !== 10) return log('Enter a 10-digit number.');
  try {
    await FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: '+91' + n });
  } catch (e) { fail('Send OTP', e); }
};

$('verify').onclick = async () => {
  if (!verificationId) return log('Send the OTP first.');
  try { await finishLogin($('code').value.trim()); } catch (e) { fail('Login', e); }
};

async function buy(productId) {
  if (!auth.currentUser) return log('Log in first.');
  const basePlanId = 'annual';
  try {
    await appCheckReady;
    const t = await NativePurchases.purchaseProduct({
      productIdentifier: productId,
      planIdentifier: basePlanId,
      productType: PURCHASE_TYPE.SUBS,
      quantity: 1,
      autoAcknowledgePurchases: false, // the server acknowledges after checking the purchase
    });
    log('Google Play payment done. Checking with server...');
    const verify = httpsCallable(getFunctions(app), 'verifyPlayPurchase');
    const res = await verify({ purchaseToken: t.purchaseToken, productId, basePlanId });
    log(res.data && res.data.ok ? 'SUCCESS: yearly plan verified.' : 'Server said: ' + JSON.stringify(res.data && (res.data.message || res.data.reason)));
  } catch (e) { fail('Purchase', e); }
}
$('pro').onclick = () => buy('hisaab_pro');
$('king').onclick = () => buy('hisaab_king');

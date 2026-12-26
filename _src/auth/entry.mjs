// Sign-in for lyzavo.xyz → bundled to assets/js/auth.js by scripts/build-auth.mjs.
// Loaded when the visitor opens the sign-in popup, or on page load when they are signed in.
//
// One account, website + web app (the web app is served by this site at /web):
//  - The website keeps its own Firebase session (app name "lyzavo-site"), so the header can
//    show "Open app" and the visitor's initial.
//  - session() gives site.js the signed-in user in the Firebase SDK's storage format.
//    site.js sends it only to /web/auth-bridge, which stores it as the web app's session
//    (the web app's "[DEFAULT]" Firebase app).
//  - Fallback when that bridge can't be reached: handoff() asks the Cloud Function
//    createWebHandoff for a one-time code (60 s, single use; only its hash is stored) and
//    continues on <site>/web/handoff#code=…. The destination is fixed here.
import { initializeApp } from 'firebase/app';
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver,
  onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  signInWithPopup, GoogleAuthProvider, sendPasswordResetEmail, signOut,
} from 'firebase/auth';

/* global __FB_CONFIG__ */
const config = {
  ...__FB_CONFIG__,
  apiKey: (typeof globalThis !== 'undefined' && globalThis.__LZ_FB_KEY__) || '',
};
// This site's /web (www.lyzavo.xyz/web), or production when previewed elsewhere.
const APP = /(^|.)lyzavo.xyz$/.test(location.hostname) && location.protocol === 'https:'
  ? location.origin + '/web'
  : 'https://www.lyzavo.xyz/web';
const HANDOFF_FN = `https://us-central1-${config.projectId}.cloudfunctions.net/createWebHandoff`;
const DB = `projects/${config.projectId}/databases/(default)/documents`;
const REST = `https://firestore.googleapis.com/v1/${DB}`;
const CODE_RE = /^[A-Za-z0-9_-]{43}$/;
const REF_RE = /^[A-Z0-9]{3,16}$/;

const app = initializeApp(config, 'lyzavo-site');
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});

function profile(u) {
  if (!u) return null;
  return { uid: u.uid, name: String(u.displayName || '').trim().slice(0, 60), email: String(u.email || '').slice(0, 254) };
}

// Resolves once Firebase has restored (or not) the saved session.
const ready = new Promise((resolve) => {
  const off = onAuthStateChanged(auth, (u) => { off(); resolve(u); });
});

async function withTimeout(promise, ms) {
  let t;
  try {
    return await Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(new Error('timeout')), ms); })]);
  } finally { clearTimeout(t); }
}

// Same profile document the app writes on sign-up (users/{uid}). The rules only let a
// user create their own document, without any protected field (isPro, isAdmin, …).
async function writeProfile(user, name, mobile) {
  const idToken = await user.getIdToken();
  const s = (v) => ({ stringValue: String(v) });
  await fetch(`${REST}:commit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    body: JSON.stringify({
      writes: [{
        update: {
          name: `${DB}/users/${user.uid}`,
          fields: {
            uid: s(user.uid), email: s(user.email || ''), displayName: s(name), phoneNumber: s(mobile),
            provider: s('email'), onboardingCompleted: { booleanValue: false },
          },
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      }],
    }),
  });
}

window.__lzAuth = {
  ready: () => ready.then(profile),
  current: () => profile(auth.currentUser),
  onChange: (cb) => onAuthStateChanged(auth, (u) => cb(profile(u))),

  async email(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return profile(cred.user);
  },

  async signup({ name, mobile, email, password }) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await Promise.all([
      updateProfile(cred.user, { displayName: name }).catch(() => {}),
      withTimeout(writeProfile(cred.user, name, mobile), 8000).catch(() => {}),
    ]);
    return profile(auth.currentUser || cred.user);
  },

  async google() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return profile(cred.user);
  },

  reset(email) {
    return sendPasswordResetEmail(auth, email);
  },

  // Public lookup, same as the app's referral check (referralCodes/{code} allows get).
  async checkReferral(code) {
    if (!REF_RE.test(code)) return { valid: false };
    try {
      const res = await withTimeout(fetch(`${REST}/referralCodes/${code}`, { credentials: 'omit', referrerPolicy: 'no-referrer' }), 8000);
      if (res.status === 404) return { valid: false };
      if (!res.ok) return { valid: null };
      const json = await res.json();
      const owner = json && json.fields && json.fields.ownerName && json.fields.ownerName.stringValue;
      return { valid: true, ownerName: String(owner || 'a friend').slice(0, 40) };
    } catch (e) {
      return { valid: null };
    }
  },

  // → { url } to continue signed in on the web app, or { error: 'signed-out' | 'reauth' | 'denied' | 'unavailable' }
  async handoff(ref) {
    const user = auth.currentUser;
    if (!user) return { error: 'signed-out' };
    let res;
    let json = null;
    try {
      const idToken = await user.getIdToken(true);
      res = await withTimeout(fetch(HANDOFF_FN, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ data: {} }),
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      }), 12000);
      json = await res.json().catch(() => null);
    } catch (e) {
      const code = (e && e.code) || '';
      // The saved session was revoked (password changed, account disabled, …).
      if (/user-token-expired|user-disabled|user-not-found|invalid-user-token/.test(code)) return { error: 'reauth' };
      return { error: 'unavailable' };
    }
    const c = json && json.result && json.result.code;
    if (res.ok && typeof c === 'string' && CODE_RE.test(c)) {
      let url = `${APP}/handoff#code=${c}`;
      if (typeof ref === 'string' && REF_RE.test(ref)) url += `&ref=${ref}`;
      return { url };
    }
    const status = (json && json.error && json.error.status) || '';
    if (status === 'FAILED_PRECONDITION' || status === 'UNAUTHENTICATED') return { error: 'reauth' };
    if (status === 'PERMISSION_DENIED') return { error: 'denied' };
    return { error: 'unavailable' };
  },

  // The signed-in user as the web app's Firebase SDK stores it (its default app), with a
  // fresh ID token. A revoked session or disabled account throws here.
  async session() {
    const user = auth.currentUser;
    if (!user) return null;
    await user.getIdToken();
    return { ...user.toJSON(), appName: '[DEFAULT]' };
  },

  signOut() {
    return signOut(auth);
  },
};
window.dispatchEvent(new Event('lz-auth-ready'));

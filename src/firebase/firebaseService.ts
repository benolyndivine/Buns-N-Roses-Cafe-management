import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore';
import { SaveData } from '../game/storage';

// Exact Firebase configuration provided by the user
const firebaseConfig = {
  apiKey: 'AIzaSyADNReZ3ciuKqcYK2_g89FfNPo5yFAJ8xs',
  authDomain: 'buns-n-roses.firebaseapp.com',
  projectId: 'buns-n-roses',
  storageBucket: 'buns-n-roses.firebasestorage.app',
  messagingSenderId: '767011919256',
  appId: '1:767011919256:web:55ac4467e69bf0b41ec7ed',
  measurementId: 'G-E9X0787VGQ',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Safely initialize analytics only when supported (prevents errors in headless/offline webviews)
isSupported()
  .then((ok) => {
    if (ok) getAnalytics(app);
  })
  .catch(() => {});

export interface CloudUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}

function toCloudUser(u: User | null): CloudUser | null {
  if (!u) return null;
  return {
    uid: u.uid,
    displayName: u.displayName || 'Cafe Owner',
    email: u.email || '',
    photoURL: u.photoURL,
  };
}

export function subscribeAuth(cb: (user: CloudUser | null) => void): () => void {
  return onAuthStateChanged(auth, (u) => cb(toCloudUser(u)));
}

export function getCurrentUser(): CloudUser | null {
  return toCloudUser(auth.currentUser);
}

export async function signInWithGoogle(): Promise<{ ok: boolean; user?: CloudUser; error?: string }> {
  try {
    const res = await signInWithPopup(auth, googleProvider);
    return { ok: true, user: toCloudUser(res.user) ?? undefined };
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code ?? '';
    let msg = 'Google sign-in failed. Enable Google Auth in Firebase Console → Authentication.';
    if (code === 'auth/popup-closed-by-user') msg = 'Sign-in cancelled.';
    else if (code === 'auth/configuration-not-found')
      msg = 'Open Firebase Console → Build → Authentication → click "Get started" → Enable Google Sign-In → Save.';
    else if (code === 'auth/unauthorized-domain')
      msg = 'Add this domain to Firebase Console → Authentication → Settings → Authorized domains.';
    else if (code === 'auth/popup-blocked') msg = 'Popup blocked by browser. Allow popups to sign in.';
    return { ok: false, error: msg };
  }
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}

export async function saveGameToCloud(
  uid: string,
  data: SaveData
): Promise<{ ok: boolean; error?: string }> {
  try {
    const ref = doc(db, 'buns_n_roses_saves', uid);
    // Strip any undefined values so Firestore never throws invalid-argument
    const cleanData = JSON.parse(JSON.stringify(data)) as SaveData;
    await setDoc(
      ref,
      {
        ...cleanData,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return { ok: true };
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    const code = e?.code ?? '';
    if (code === 'permission-denied') {
      return {
        ok: false,
        error: 'Firestore permission denied. Update Rules in Firebase Console → Firestore → Rules.',
      };
    }
    if (code === 'not-found' || code === 'failed-precondition') {
      return {
        ok: false,
        error: 'Firestore Database not created yet. Open Firebase Console → Build → Firestore Database → Create.',
      };
    }
    return {
      ok: false,
      error: `Cloud save failed (${code || e?.message || 'unknown'}). Check Firestore Database & Rules.`,
    };
  }
}

export async function loadGameFromCloud(
  uid: string
): Promise<{ ok: boolean; data?: SaveData; error?: string }> {
  try {
    const ref = doc(db, 'buns_n_roses_saves', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      return { ok: false, error: 'No cloud save found for this Google account yet.' };
    }
    const raw = snap.data() as SaveData;
    return { ok: true, data: raw };
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    const code = e?.code ?? '';
    if (code === 'permission-denied') {
      return {
        ok: false,
        error: 'Firestore permission denied. Update Rules in Firebase Console → Firestore → Rules.',
      };
    }
    return {
      ok: false,
      error: `Cloud load failed (${code || e?.message || 'unknown'}). Check Firestore Database & Rules.`,
    };
  }
}

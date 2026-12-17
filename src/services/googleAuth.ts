import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  FIREBASE_APP_CONFIG,
  GOOGLE_CLIENT_ID,
  GOOGLE_DRIVE_SCOPES,
} from '../config/google';

const app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_APP_CONFIG);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of GOOGLE_DRIVE_SCOPES) {
  provider.addScope(scope);
}

// Keep OAuth access token strictly in memory (never in localStorage/sessionStorage)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

export interface GoogleAuthState {
  user: User | null;
  hasToken: boolean;
}

export function initGoogleAuth(
  onChange: (state: GoogleAuthState) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onChange({ user, hasToken: Boolean(cachedAccessToken) });
    } else {
      cachedAccessToken = null;
      if (!isSigningIn) {
        onChange({ user: null, hasToken: false });
      }
    }
  });
}

export function getCachedAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearCachedAccessToken(): void {
  cachedAccessToken = null;
}

function loadGisScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    const w = window as unknown as {
      google?: { accounts?: { oauth2?: { initTokenClient: Function } } };
    };
    if (w.google?.accounts?.oauth2) {
      resolve();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google Identity Services')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Identity Services'));
    document.head.appendChild(script);
  });
}

export async function signInWithGoogle(): Promise<{
  user: User;
  accessToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google Drive access token was not returned.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function requestGisAccessToken(): Promise<string> {
  await loadGisScript();
  const w = window as unknown as {
    google: {
      accounts: {
        oauth2: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
            error_callback?: (err: { message?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  };

  return new Promise<string>((resolve, reject) => {
    const client = w.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: GOOGLE_DRIVE_SCOPES.join(' '),
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || 'Could not obtain Google Drive token'));
          return;
        }
        cachedAccessToken = resp.access_token;
        resolve(resp.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || 'Google token popup was closed'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

export async function ensureAccessToken(): Promise<string | null> {
  if (cachedAccessToken) return cachedAccessToken;
  if (!auth.currentUser) return null;
  try {
    const token = await requestGisAccessToken();
    return token;
  } catch {
    return null;
  }
}

export async function signOutGoogle(): Promise<void> {
  cachedAccessToken = null;
  await signOut(auth);
}

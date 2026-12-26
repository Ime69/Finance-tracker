import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}

export type GoogleSignInResult =
  | { status: 'success'; user: User; accessToken: string }
  | { status: 'cancelled' }
  | { status: 'blocked' }
  | { status: 'error'; message: string };

// Track whether an interactive sign-in popup is in progress.
let isSigningIn = false;
// Keep OAuth access token strictly in memory (never in localStorage or sessionStorage).
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onSignedOut?: () => void,
  onNeedsSheetsReconnect?: (user: User) => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // User remains signed in via Firebase Auth persistence; prompt to refresh in-memory Google Sheets access.
        cachedAccessToken = null;
        if (onNeedsSheetsReconnect) {
          onNeedsSheetsReconnect(user);
        } else {
          onSignedOut?.();
        }
      }
    } else {
      cachedAccessToken = null;
      onSignedOut?.();
    }
  });
};

export const googleSignIn = async (): Promise<GoogleSignInResult> => {
  if (isSigningIn) {
    return { status: 'cancelled' };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        status: 'error',
        message:
          'Google sign-in completed, but Google Sheets access was not granted. Please try again and allow spreadsheet access.',
      };
    }

    cachedAccessToken = credential.accessToken;
    return {
      status: 'success',
      user: result.user,
      accessToken: cachedAccessToken,
    };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return { status: 'cancelled' };
    }

    if (code === 'auth/popup-blocked') {
      return { status: 'blocked' };
    }

    if (code === 'auth/unauthorized-domain') {
      return {
        status: 'error',
        message:
          'This domain is not authorized for Google sign-in yet. Open the app from its published URL or authorized preview link.',
      };
    }

    const message =
      err instanceof Error
        ? err.message
        : 'Unable to complete Google sign-in. Please try again.';
    return { status: 'error', message };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken;
};

export const clearAccessToken = () => {
  cachedAccessToken = null;
};

export const logout = async () => {
  cachedAccessToken = null;
  await auth.signOut();
};

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithRedirect,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

let cachedAccessToken: string | null = sessionStorage.getItem('church_google_access_token');

// Resolve the OAuth redirect before attaching the auth listener so the Sheets
// access token is available when the signed-in user is first reported.
const redirectResultPromise = getRedirectResult(auth)
  .then((result) => {
    if (!result) return;
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in completed without a Google Sheets access token.');
    }
    cachedAccessToken = credential.accessToken;
    sessionStorage.setItem('church_google_access_token', cachedAccessToken);
  })
  .catch((error: unknown) => {
    console.error('Google redirect sign-in error:', error);
  });

export const initAuth = (
  onAuthSuccess?: (user: User, token: string | null) => void,
  onAuthFailure?: () => void
) => {
  let unsubscribe: (() => void) | undefined;
  let isActive = true;

  void redirectResultPromise.finally(() => {
    if (!isActive) return;
    unsubscribe = onAuthStateChanged(auth, (user: User | null) => {
      if (user) {
        cachedAccessToken = sessionStorage.getItem('church_google_access_token');
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else {
        cachedAccessToken = null;
        sessionStorage.removeItem('church_google_access_token');
        if (onAuthFailure) onAuthFailure();
      }
    });
  });

  return () => {
    isActive = false;
    unsubscribe?.();
  };
};

export const googleSignIn = async (): Promise<void> => {
  try {
    // Redirect avoids popup window.closed / COOP messaging issues and works
    // consistently across browsers that restrict third-party popup behavior.
    await signInWithRedirect(auth, provider);
  } catch (error: unknown) {
    console.error('Google sign-in redirect error:', error);
    throw error;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  if (!cachedAccessToken) {
    cachedAccessToken = sessionStorage.getItem('church_google_access_token');
  }
  return cachedAccessToken;
};

export const logout = async (): Promise<void> => {
  await signOut(auth);
  cachedAccessToken = null;
  sessionStorage.removeItem('church_google_access_token');
};

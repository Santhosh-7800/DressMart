import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  connectFirestoreEmulator,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  memoryLocalCache,
} from 'firebase/firestore';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions';
import type { Messaging } from 'firebase/messaging';
import { env } from './env';

// Firebase Authentication always talks to the real Firebase project — it never connects to a local
// emulator, in any environment, so signInWithPopup() always opens Google's real accounts.google.com
// account chooser instead of the emulator's mock consent screen. Real VITE_FIREBASE_API_KEY /
// VITE_FIREBASE_PROJECT_ID are therefore required unconditionally; main.tsx's bootstrap() catches
// this throw and shows a generic, user-friendly message instead of a blank page (the real message,
// including exactly which var names are missing, still reaches the console for debugging — see
// main.tsx's console.error before it swaps in the generic UI).
if (!(env.firebase.apiKey && env.firebase.projectId)) {
  throw new Error(
    'Firebase is misconfigured: VITE_FIREBASE_API_KEY / VITE_FIREBASE_PROJECT_ID are missing. ' +
      'Firebase Authentication requires real project credentials in every environment (see ' +
      '.env.example) — Firestore/Storage/Functions may still use the local emulator via ' +
      'VITE_USE_FIREBASE_EMULATOR=true, but Authentication does not.',
  );
}

// A production build must never fall back to an emulator/demo value for ANY of these (see the
// storageBucket/messagingSenderId/appId fallbacks below, which only apply under env.useEmulators) —
// unlike apiKey/projectId above, a missing storageBucket/messagingSenderId/appId in production
// wouldn't throw on its own (initializeApp accepts empty strings) and would instead surface later as
// a confusing runtime failure in Storage/Messaging/Functions. Fail loudly at boot with the exact
// missing variable names instead, so a Vercel/hosting misconfiguration is obvious immediately.
if (import.meta.env.PROD) {
  const missing = (
    [
      ['VITE_FIREBASE_AUTH_DOMAIN', env.firebase.authDomain],
      ['VITE_FIREBASE_STORAGE_BUCKET', env.firebase.storageBucket],
      ['VITE_FIREBASE_MESSAGING_SENDER_ID', env.firebase.messagingSenderId],
      ['VITE_FIREBASE_APP_ID', env.firebase.appId],
    ] as const
  )
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(
      `Firebase is misconfigured: ${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} missing. ` +
        'A production build requires every VITE_FIREBASE_* variable to be set on the hosting ' +
        "provider's environment variables (see .env.example) — none of them may be left unset in " +
        'production, unlike local dev.',
    );
  }
}

// Hard stop for the exact misconfiguration that silently resets every customer's cart/orders/
// profile in production: VITE_USE_FIREBASE_EMULATOR=true leaking into a deployed build (e.g. left
// on in a hosting provider's env vars). A real visitor's browser can't reach `localhost:8081` —
// every Firestore/Storage/Functions call would fail against a project that doesn't actually exist
// for them, while Auth (always real, see above) keeps working, which is exactly what makes this
// look like "the account has no data" instead of an obvious outage. Fail loudly at boot instead.
if (import.meta.env.PROD && env.useEmulators) {
  throw new Error(
    'Firebase is misconfigured: VITE_USE_FIREBASE_EMULATOR=true in a production build. ' +
      'Remove that env var (or set it to false) in your hosting provider’s configuration — a ' +
      'deployed app must never point Firestore/Storage/Functions at a local emulator.',
  );
}

const app = initializeApp({
  apiKey: env.firebase.apiKey,
  authDomain: env.firebase.authDomain,
  projectId: env.firebase.projectId,
  // The 'demo-*' fallbacks below are ONLY ever used when actually talking to the local Firestore/
  // Storage/Functions emulators (env.useEmulators — see env.ts) — the emulator doesn't validate
  // these, so any value works. Authentication (above) never takes this fallback path.
  storageBucket: env.firebase.storageBucket || (env.useEmulators ? 'demo-dressmart.appspot.com' : ''),
  messagingSenderId: env.firebase.messagingSenderId || (env.useEmulators ? '0' : ''),
  appId: env.firebase.appId || (env.useEmulators ? 'demo-app-id' : ''),
});

/** Always the real Firebase project — Authentication never connects to a local emulator. */
export const auth = getAuth(app);
/**
 * Offline persistence via IndexedDB, shared across tabs — browsing cached products/cart/orders
 * keeps working offline, and writes queue up and sync automatically once connectivity returns.
 * Must be set at Firestore creation time (initializeFirestore), not after getFirestore().
 *
 * Deliberately NOT used against the emulator: IndexedDB persists in the browser across emulator
 * restarts, but the local emulator's own data does not (it's recreated from scratch every time it
 * restarts in this dev setup). A stale persistent cache pointed at a since-wiped-and-reseeded
 * emulator is exactly what triggers the Firestore SDK's "INTERNAL ASSERTION FAILED: Unexpected
 * state" crash — the watch-stream state machine can't reconcile old cached resume tokens/documents
 * against a completely different server dataset. Plain in-memory cache resets on every page load,
 * so it never accumulates that kind of stale state. Real production users keep full persistence.
 *
 * `persistentMultipleTabManager` coordinates the cache across several *browser tabs* sharing one
 * IndexedDB origin — meaningless inside the Capacitor Android shell, which is always exactly one
 * WebView instance, so it gets the plain single-tab manager there instead.
 *
 * `experimentalAutoDetectLongPolling`: Firestore's default realtime transport (WebChannel/gRPC
 * streaming) is well documented to silently fail to establish inside embedded Android WebViews —
 * the initial `getDocs()`/one-shot reads still work (plain HTTPS), but a live `onSnapshot()`
 * listener never receives the "from server" update and quietly keeps serving whatever was already
 * in the local cache, with no error surfaced (Firestore treats "can't reach the realtime backend"
 * as an offline condition, not a failure) — indistinguishable from "genuinely zero results" to
 * anyone watching the UI. This auto-detects whether streaming actually works and falls back to
 * long-polling (plain repeated HTTPS requests) only when it doesn't; the initial probe adds a
 * negligible delay and web behavior is unaffected when streaming already works fine there.
 */
export const db = initializeFirestore(app, {
  localCache: env.useEmulators
    ? memoryLocalCache()
    : persistentLocalCache({ tabManager: Capacitor.isNativePlatform() ? persistentSingleTabManager({}) : persistentMultipleTabManager() }),
  experimentalAutoDetectLongPolling: true,
});
export const storage = getStorage(app);
export const functions = getFunctions(app);

if (env.useEmulators) {
  // 10.0.2.2 is the standard Android Emulator's alias for the host machine's localhost (AVD-only —
  // a real physical device needs `adb reverse` + VITE_EMULATOR_HOST=localhost instead, since
  // 10.0.2.2 isn't routable from real hardware). Only matters for local dev/testing against the
  // emulator suite from inside the native Android shell; production builds point at a real Firebase
  // project and never take this branch at all.
  //
  // Authentication is deliberately absent here — it always uses the real Firebase project (see the
  // guard + `auth` above), regardless of VITE_USE_FIREBASE_EMULATOR.
  const emulatorHost = env.emulatorHost ?? (Capacitor.isNativePlatform() ? '10.0.2.2' : 'localhost');
  connectFirestoreEmulator(db, emulatorHost, 8081);
  connectStorageEmulator(storage, emulatorHost, 9199);
  connectFunctionsEmulator(functions, emulatorHost, 5001);
}

if (import.meta.env.DEV) {
  console.info(
    env.useEmulators
      ? `[firebase] Authentication → live Firebase project "${env.firebase.projectId}". Firestore/Storage/Functions → local emulators (:8081/:9199/:5001).`
      : `[firebase] Using live Firebase project "${env.firebase.projectId}".`,
  );
}

/** Lazily resolved — FCM requires browser support (no SSR, needs a service worker) and is unavailable
 *  in most emulator/test contexts. `isSupported` is imported here too (not at module top-level) so
 *  the whole firebase/messaging SDK stays out of the always-loaded main bundle, only fetched when a
 *  caller (e.g. requesting push-notification permission) actually needs it. */
export async function getMessagingIfSupported(): Promise<Messaging | null> {
  const { getMessaging, isSupported } = await import('firebase/messaging');
  if (!(await isSupported())) return null;
  return getMessaging(app);
}

export { app };

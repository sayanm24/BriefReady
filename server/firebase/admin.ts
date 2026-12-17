// firebase-admin for the API. Locally it talks to the emulators (no keys needed); with
// FIREBASE_SERVICE_ACCOUNT set (base64 JSON, server only) it talks to the real project.
import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export const EMULATOR_PROJECT_ID = 'demo-briefready';

function serviceAccount(): Record<string, string> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  // Accept base64 or the raw JSON pasted straight into the host's env settings.
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  return JSON.parse(text) as Record<string, string>;
}

function app(): App {
  const existing = getApps()[0];
  if (existing) return existing;
  const account = serviceAccount();
  if (account) return initializeApp({ credential: cert(account) });
  // No service account: use the local emulators.
  process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8085';
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
  return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID ?? EMULATOR_PROJECT_ID });
}

let firestore: Firestore | null = null;

export function db(): Firestore {
  if (!firestore) {
    firestore = getFirestore(app());
    // Optional fields (such as a point's vague term) are left out instead of failing the write.
    firestore.settings({ ignoreUndefinedProperties: true });
  }
  return firestore;
}
export const adminAuth = () => getAuth(app());

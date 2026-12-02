import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';

const env = import.meta.env;

const isPlaceholder = (val) =>
  !val ||
  val.trim() === '' ||
  val.includes('your_firebase') ||
  val.includes('your_project_id') ||
  val.includes('your_google_maps');

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

export const googleMapsApiKey = isPlaceholder(env.VITE_GOOGLE_MAPS_API_KEY)
  ? ''
  : env.VITE_GOOGLE_MAPS_API_KEY;

export const forceDemoMode = env.VITE_FORCE_DEMO_MODE === 'true';

export const isFirebaseConfigured =
  !forceDemoMode &&
  !isPlaceholder(firebaseConfig.apiKey) &&
  !isPlaceholder(firebaseConfig.projectId) &&
  !isPlaceholder(firebaseConfig.appId);

export const isGoogleMapsConfigured = Boolean(googleMapsApiKey);

let app = null;
let auth = null;
let db = null;
let rtdb = null;

if (isFirebaseConfigured) {
  try {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    if (!isPlaceholder(firebaseConfig.databaseURL)) {
      rtdb = getDatabase(app);
    }
  } catch (error) {
    console.warn('Firebase initialization failed, falling back to Demo Mode:', error);
  }
}

export { app, auth, db, rtdb };

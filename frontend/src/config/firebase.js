// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
// Without env vars (no .env.local) we fall back to placeholder values so the
// app still boots and public pages like /landing render. Sign-in, Firestore
// and storage will not work until real values are provided.
const isFirebaseConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

const firebaseConfig = isFirebaseConfigured
  ? {
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
    }
  : {
      apiKey: 'placeholder-no-env',
      authDomain: 'placeholder.firebaseapp.com',
      projectId: 'placeholder-no-env',
      storageBucket: 'placeholder-no-env.appspot.com',
      appId: 'placeholder-no-env'
    };

if (!isFirebaseConfigured && typeof window !== 'undefined') {
  console.warn('[firebase] No NEXT_PUBLIC_FIREBASE_* env vars found; running with placeholder config. Only public pages will work.');
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// Initialize Analytics (only in browser environment)
let analytics = null;
if (typeof window !== 'undefined' && isFirebaseConfigured) {
  analytics = getAnalytics(app);
}

// Configure Google Auth Provider (basic configuration)
// Note: Custom providers with specific scopes and prompts are created
// in AuthContext for sign-in vs sign-up flows
const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');

export { auth, db, googleProvider, analytics, storage };

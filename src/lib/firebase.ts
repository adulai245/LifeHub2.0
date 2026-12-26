import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const authDomainOverride = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim();
const app = initializeApp(
  authDomainOverride ? { ...firebaseConfig, authDomain: authDomainOverride } : firebaseConfig
);
export const auth = getAuth(app);
// Explicitly persist login session across browser/WebView restarts (Firebase manages tokens securely)
setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('Auth persistence fallback:', err);
});
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

/**
 * Optional Firestore Seed Script for Firebase Spark Plan
 * Usage:
 *   VITE_FIREBASE_API_KEY=... VITE_FIREBASE_PROJECT_ID=... npm run seed:firestore
 * Note: Remember to temporarily allow writes in firestore.rules during initial seeding,
 * or run via Firebase Admin SDK with a service account.
 */
import { initializeApp } from 'firebase/app';
import { doc, getFirestore, setDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.VITE_FIREBASE_API_KEY,
  projectId: process.env.VITE_FIREBASE_PROJECT_ID,
  authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Set VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID before running seed:firestore.');
  process.exit(1);
}

console.log(`Initialized Firestore target project: ${firebaseConfig.projectId}`);
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function seedMetadata() {
  await setDoc(doc(db, 'metadata', 'catalog'), {
    appName: 'JanSetu AI',
    version: '1.0.0',
    seededAt: new Date().toISOString(),
  });
  console.log('Seeded metadata/catalog document. Copy src/data/schemes.ts records via Admin SDK or Firebase console.');
}

seedMetadata().catch((err) => {
  console.error('Firestore seed failed:', err);
  process.exit(1);
});

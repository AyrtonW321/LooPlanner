import { initializeApp } from "firebase/app"
import { connectAuthEmulator, getAuth } from "firebase/auth"
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore"
import { connectStorageEmulator, getStorage } from "firebase/storage"
import { getAI, GoogleAIBackend } from "firebase/ai"

const useEmulator = import.meta.env.VITE_USE_EMULATOR === "true"

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  // demo- project ids are emulator-only, so emulator runs can never reach prod.
  projectId: useEmulator ? "demo-uw-planner" : import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: "uw-course-planner-b2e70.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
export const storage = getStorage(app)

if (useEmulator) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true })
  connectFirestoreEmulator(db, "127.0.0.1", 8080)
  connectStorageEmulator(storage, "127.0.0.1", 9199)
}

// Firebase AI Logic via the Gemini Developer API backend — runs on the free
// Spark plan (no Blaze/billing). The Gemini key is managed by Firebase, not
// exposed in the client bundle.
export const ai = getAI(app, { backend: new GoogleAIBackend() })

import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
  disableNetwork,
  enableNetwork,
} from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth, setPersistence, browserLocalPersistence } from "firebase/auth";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);

export const db = (() => {
  try {
    if (typeof window !== "undefined") {
      return initializeFirestore(
        app,
        {
          localCache: memoryLocalCache(),
          experimentalForceLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    }
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();

export const storage = getStorage(app);
export const auth = getAuth(app);

// Enable browserLocalPersistence and align Firestore network state with browser connectivity
if (typeof window !== "undefined") {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn("Failed to set auth persistence:", err);
  });

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    void disableNetwork(db).catch(() => {});
  }

  window.addEventListener("offline", () => {
    void disableNetwork(db).catch(() => {});
  });

  window.addEventListener("online", () => {
    void enableNetwork(db).catch(() => {});
  });

  // Startup Firestore connectivity validation per Firebase integration guidelines
  void (async function testConnection() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      return;
    }
    try {
      await getDocFromServer(doc(db, "test", "connection"));
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("the client is offline")
      ) {
        console.error("Please check your Firebase configuration.");
      }
    }
  })();
}


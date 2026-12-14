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
          experimentalForceLongPolling: true,
          localCache: memoryLocalCache(),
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

  // Pause Firestore network attempts cleanly while device is known offline, and resume on reconnect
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
      if (typeof auth.authStateReady === "function") {
        await auth.authStateReady();
      }
      await getDocFromServer(doc(db, "test", "connection"));
    } catch (error: any) {
      if (error?.code === "not-found" || error?.code === "permission-denied") {
        return;
      }
      if (
        error?.code === "unavailable" ||
        error?.code === "deadline-exceeded" ||
        (error instanceof Error &&
          (error.message.includes("the client is offline") ||
            error.message.includes("unavailable") ||
            error.message.includes("The operation could not be completed")))
      ) {
        console.warn("[Firestore] Operating in offline mode / backend unreachable temporarily.");
        return;
      }
      console.warn("[Firestore Connection Notice]:", error?.message || error);
    }
  })();
}


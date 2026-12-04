import { initializeApp } from "firebase/app";
import {
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  doc,
  getDocFromServer,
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
          experimentalAutoDetectLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 5 },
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

// Enable browserLocalPersistence so auth persists across sessions and reloads
if (typeof window !== "undefined") {
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn("Failed to set auth persistence:", err);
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
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes("the client is offline")
      ) {
        try {
          const restUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
            firebaseConfig.projectId
          )}/databases/${encodeURIComponent(
            firebaseConfig.firestoreDatabaseId || "(default)"
          )}/documents/videos?pageSize=1&key=${encodeURIComponent(firebaseConfig.apiKey)}`;
          const probe = await fetch(restUrl, {
            method: "GET",
            signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(4000) : undefined,
          });
          if (probe.ok || probe.status === 403) {
            console.warn(
              "[Firestore] Real-time stream is waiting on network recovery; Firebase configuration verified."
            );
            return;
          }
        } catch {
          // Network unreachable or aborted
        }
        console.error("Please check your Firebase configuration.");
      }
    }
  })();
}


import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyAEO6lTcmpqBrMHfdweAYBgVy9WW5cDfmQ",
  authDomain: "bestdress-739e1.firebaseapp.com",
  projectId: "bestdress-739e1",
  storageBucket: "bestdress-739e1.firebasestorage.app",
  messagingSenderId: "1039365998014",
  appId: "1:1039365998014:web:dfddca264ef782c84665ef",
  measurementId: "G-FQHBV29L1T"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, db, storage };

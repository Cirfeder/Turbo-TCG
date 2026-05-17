// src/firebase.js
// ─── REMPLACEZ CES VALEURS par celles de votre projet Firebase ───────────────
// Firebase Console → Paramètres du projet → Vos applications → Config SDK

import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyBqa29ouqNf09EL-4NntlI8Krr4e04_N4E",
  authDomain: "turbo-tcg.firebaseapp.com",
  projectId: "turbo-tcg",
  storageBucket: "turbo-tcg.firebasestorage.app",
  messagingSenderId: "26280176952",
  appId: "1:26280176952:web:77bc7cba4688b41b1e25cd",
  measurementId: "G-N1NY7BK8DF"
};

const app        = initializeApp(firebaseConfig);
export const auth      = getAuth(app);
export const db        = getFirestore(app);      // collection / deck
export const rtdb      = getDatabase(app);        // matchmaking temps-réel
export const googleProvider = new GoogleAuthProvider();

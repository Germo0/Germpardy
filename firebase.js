
// GERMPARDY – Firebase-Verbindung und anonyme Anmeldung

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getDatabase,
  ref,
  onValue,
  get,
  set,
  update,
  remove,
  push,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDHhZZKiKP01BxE5TMMD8A3L1j1BzU1b40",
  authDomain: "germpardy.firebaseapp.com",
  projectId: "germpardy",
  storageBucket: "germpardy.firebasestorage.app",
  messagingSenderId: "766121979710",
  appId: "1:766121979710:web:232569b3f831df1ece466f",
  databaseURL: "https://germpardy-default-rtdb.europe-west1.firebasedatabase.app/"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const auth = getAuth(app);

// Verbindung zur Realtime Database prüfen
onValue(ref(database, ".info/connected"), snapshot => {
  console.info(
    snapshot.val() === true
      ? "[GERMPARDY] Firebase Realtime Database verbunden."
      : "[GERMPARDY] Firebase Realtime Database nicht verbunden."
  );
}, error => {
  console.error("[GERMPARDY] Datenbankverbindung:", error);
});

// Anonyme Firebase-Anmeldung
const authReady = signInAnonymously(auth)
  .then(credential => {
    console.info("[GERMPARDY] Anonym angemeldet:", credential.user.uid);
    return credential.user;
  })
  .catch(error => {
    console.error("[GERMPARDY] Anmeldung fehlgeschlagen:", error);
    return null;
  });

// Firebase-Funktionen für die Spiellogik bereitstellen
window.GERMPARDY_FIREBASE = {
  app,
  database,
  auth,
  authReady,
  onAuthStateChanged,
  ref,
  onValue,
  get,
  set,
  update,
  remove,
  push,
  runTransaction,
  serverTimestamp
};

export {
  app,
  database,
  auth,
  authReady,
  onAuthStateChanged,
  ref,
  onValue,
  get,
  set,
  update,
  remove,
  push,
  runTransaction,
  serverTimestamp
};

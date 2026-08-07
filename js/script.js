import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getDatabase, ref, set, get, onValue, push, child, query, orderByChild, equalTo, update, onChildAdded, remove, onDisconnect } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-database.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, deleteUser } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBo8lsddL5BAJsJ_O6XZ2RUf5k1WLdPrkM",
  authDomain: "project-mindx-11f19.firebaseapp.com",
  databaseURL: "https://project-mindx-11f19-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "project-mindx-11f19",
  storageBucket: "project-mindx-11f19.firebasestorage.app",
  messagingSenderId: "236060685652",
  appId: "1:236060685652:web:d0779f1a4155631a12c4c1",
  measurementId: "G-PHLRN49QBP"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();

export { 
  app, db, auth, storage, provider, 
  signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  ref, set, get, onValue, push, child, query, orderByChild, equalTo, update, onChildAdded, remove, onDisconnect,
  storageRef, uploadBytes, getDownloadURL
};

/**
 * firebase.js - Inicialização e acesso ao Firebase.
 *
 * Diferente da barbearia (LocalStorage + cópia do documento inteiro), aqui cada
 * lançamento é um documento próprio no Firestore e a tela escuta mudanças em tempo real
 * (onSnapshot). Assim os dois celulares nunca sobrescrevem os dados um do outro.
 * O cache offline do Firestore cuida de uso sem internet.
 */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile,
  GoogleAuthProvider, signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, setDoc, getDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot,
  query, arrayUnion
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const configurado = !String(firebaseConfig.apiKey).startsWith("COLE");

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

export {
  onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, updateProfile, GoogleAuthProvider, signInWithPopup,
  doc, setDoc, getDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot, query, arrayUnion
};

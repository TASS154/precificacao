import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDLWFQbzx9cR8-avRx9mjZP--qMWELN30w",
  authDomain: "ak-reis-prime.firebaseapp.com",
  projectId: "ak-reis-prime",
  storageBucket: "ak-reis-prime.firebasestorage.app",
  messagingSenderId: "655390710379",
  appId: "1:655390710379:web:afeae261ee5205dfbf6f2e",
  measurementId: "G-FFRK5FBXGZ",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);

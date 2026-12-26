/**
 * ============================================================================
 * FAYL ADI: services/firebaseAuth.js
 * MƏQSƏDİ: Firebase Authentication + Admin Custom Claim İdarəetməsi
 *
 * QURAŞDIRMA (bir dəfəlik):
 *   1. Firebase Console -> Authentication -> Sign-in method -> Email/Password aktiv edin.
 *   2. Users bölməsində admin hesabı yaradın (məs. admin@tdv.edu.az).
 *   3. Firebase Admin SDK ilə həmin UID-yə custom claim verin:
 *      await admin.auth().setCustomUserClaims(uid, { admin: true });
 *   4. Yalnız bundan sonra yenilənmiş firestore.rules faylını deploy edin.
 * ============================================================================
 */

import { firebaseConfig, useRealFirebase } from './firebase-config.js';
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';

let authInstance = null;

function getFirebaseAuth() {
  if (!useRealFirebase) return null;
  if (authInstance) return authInstance;
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
    authInstance = getAuth(app);
    return authInstance;
  } catch (err) {
    console.error('Firebase Auth başlatma xətası:', err);
    return null;
  }
}

export async function signInAdmin(email, password) {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error('Firebase Auth aktiv deyil.');
  const cleanEmail = (email || '').trim();
  if (!cleanEmail || !password) {
    throw new Error('E-poçt və şifrə daxil edilməlidir.');
  }
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  const tokenResult = await cred.user.getIdTokenResult(true);
  if (tokenResult.claims?.admin !== true) {
    await signOut(auth);
    throw new Error('Bu hesabda admin icazəsi (custom claim: admin=true) yoxdur.');
  }
  return cred.user;
}

export async function signOutAdmin() {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function getCurrentAdminUser() {
  const auth = getFirebaseAuth();
  return auth ? auth.currentUser : null;
}

export async function isCurrentUserAdmin() {
  const user = getCurrentAdminUser();
  if (!user) return false;
  try {
    const tokenResult = await user.getIdTokenResult();
    return tokenResult.claims?.admin === true;
  } catch {
    return false;
  }
}

export async function getAdminIdToken(forceRefresh = false) {
  const user = getCurrentAdminUser();
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export function onAdminAuthStateChange(callback) {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

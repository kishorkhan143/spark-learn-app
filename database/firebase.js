import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

/* Note: Firebase Analytics is intentionally omitted so young children are not tracked. */

function getFirebaseConfig() {
  const procEnv = typeof process !== "undefined" && process.env ? process.env : {};
  const metaEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};

  return {
    apiKey: metaEnv.VITE_FIREBASE_API_KEY || procEnv.VITE_FIREBASE_API_KEY || procEnv.FIREBASE_API_KEY || "",
    authDomain: metaEnv.VITE_FIREBASE_AUTH_DOMAIN || procEnv.VITE_FIREBASE_AUTH_DOMAIN || procEnv.FIREBASE_AUTH_DOMAIN || "",
    projectId: metaEnv.VITE_FIREBASE_PROJECT_ID || procEnv.VITE_FIREBASE_PROJECT_ID || procEnv.FIREBASE_PROJECT_ID || "",
    storageBucket: metaEnv.VITE_FIREBASE_STORAGE_BUCKET || procEnv.VITE_FIREBASE_STORAGE_BUCKET || procEnv.FIREBASE_STORAGE_BUCKET || "",
    messagingSenderId: metaEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || procEnv.VITE_FIREBASE_MESSAGING_SENDER_ID || procEnv.FIREBASE_MESSAGING_SENDER_ID || "",
    appId: metaEnv.VITE_FIREBASE_APP_ID || procEnv.VITE_FIREBASE_APP_ID || procEnv.FIREBASE_APP_ID || "",
  };
}

export const firebaseConfig = getFirebaseConfig();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

export const app = isFirebaseConfigured
  ? getApps().length
    ? getApp()
    : initializeApp(firebaseConfig)
  : null;

export const db = app ? getFirestore(app) : null;

export const COLLECTIONS = {
  students: "students",
  studentProgress: "studentProgress",
  settings: "settings",
};

export const DEFAULT_PROGRESS_DOC = {
  totalPlants: 1,
  completedLevels: {},
  history: [],
  bonusCoins: 0,
  petTreats: 0,
  lastPlayed: { gradeId: "kg", levelId: "kg-colour" },
};

function requireDb() {
  if (!db) {
    throw new Error("Firebase is not configured. Check your .env file.");
  }
  return db;
}

function stripTimestamps(data) {
  if (!data || typeof data !== "object") return data;
  const { updatedAt, createdAt, ...rest } = data;
  return rest;
}

/* ============================================================================
 * STUDENTS COLLECTION
 * ========================================================================== */
export async function fetchStudents() {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, COLLECTIONS.students));
  return snap.docs.map((d) => ({ uid: d.id, ...stripTimestamps(d.data()) }));
}

export async function createStudentRecord(student) {
  const firestore = requireDb();
  const ref = doc(firestore, COLLECTIONS.students, student.uid);
  const record = {
    uid: student.uid,
    role: "student",
    gradeId: student.gradeId,
    gradeLabel: student.gradeLabel,
    id: student.id,
    password: student.password,
    displayName: student.displayName,
    badge: student.badge,
  };
  await setDoc(ref, { ...record, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  const progRef = doc(firestore, COLLECTIONS.studentProgress, student.uid);
  await setDoc(
    progRef,
    { ...DEFAULT_PROGRESS_DOC, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return record;
}

export async function updateStudentRecord(uid, patch) {
  const firestore = requireDb();
  const ref = doc(firestore, COLLECTIONS.students, uid);
  const clean = {};
  for (const key of ["displayName", "gradeId", "gradeLabel", "id", "password", "badge"]) {
    if (patch[key] !== undefined) clean[key] = patch[key];
  }
  await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
  const snap = await getDoc(ref);
  return snap.exists() ? { uid: snap.id, ...stripTimestamps(snap.data()) } : null;
}

export async function deleteStudentRecord(uid) {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, COLLECTIONS.students, uid));
  await deleteDoc(doc(firestore, COLLECTIONS.studentProgress, uid));
  return { deleted: true, uid };
}

export function subscribeStudents(onData, onError) {
  const firestore = requireDb();
  return onSnapshot(
    collection(firestore, COLLECTIONS.students),
    (snap) => {
      const list = snap.docs.map((d) => ({ uid: d.id, ...stripTimestamps(d.data()) }));
      onData(list);
    },
    (err) => onError?.(err)
  );
}

/* ============================================================================
 * STUDENT PROGRESS COLLECTION
 * ========================================================================== */
export async function fetchAllProgress() {
  const firestore = requireDb();
  const snap = await getDocs(collection(firestore, COLLECTIONS.studentProgress));
  const map = {};
  snap.docs.forEach((d) => {
    map[d.id] = { ...DEFAULT_PROGRESS_DOC, ...stripTimestamps(d.data()) };
  });
  return map;
}

export async function fetchStudentProgress(uid) {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, COLLECTIONS.studentProgress, uid));
  if (!snap.exists()) return { ...DEFAULT_PROGRESS_DOC };
  return { ...DEFAULT_PROGRESS_DOC, ...stripTimestamps(snap.data()) };
}

export async function saveStudentProgress(uid, progress) {
  const firestore = requireDb();
  const merged = {
    totalPlants: Number(progress.totalPlants ?? 1),
    completedLevels: progress.completedLevels || {},
    history: Array.isArray(progress.history) ? progress.history.slice(0, 40) : [],
    bonusCoins: Number(progress.bonusCoins || 0),
    petTreats: Number(progress.petTreats || 0),
    lastPlayed: progress.lastPlayed || { gradeId: "kg", levelId: "kg-colour" },
  };
  await setDoc(
    doc(firestore, COLLECTIONS.studentProgress, uid),
    { ...merged, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return merged;
}

export async function recordCompletedLevel(uid, gradeId, gradeLabel, levelId, levelTitle, dateStr) {
  const current = await fetchStudentProgress(uid);
  const alreadyDone = Boolean(current.completedLevels?.[levelId]);
  const today =
    dateStr || new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  const updated = {
    ...current,
    totalPlants: alreadyDone ? current.totalPlants : Number(current.totalPlants || 1) + 1,
    completedLevels: { ...(current.completedLevels || {}), [levelId]: true },
    history: [
      { levelId, gradeLabel, levelTitle, date: today },
      ...(Array.isArray(current.history) ? current.history : []),
    ].slice(0, 40),
    lastPlayed: { gradeId, levelId },
  };
  return saveStudentProgress(uid, updated);
}

export async function resetStudentProgressDoc(uid) {
  return saveStudentProgress(uid, DEFAULT_PROGRESS_DOC);
}

export function subscribeAllProgress(onData, onError) {
  const firestore = requireDb();
  return onSnapshot(
    collection(firestore, COLLECTIONS.studentProgress),
    (snap) => {
      const map = {};
      snap.docs.forEach((d) => {
        map[d.id] = { ...DEFAULT_PROGRESS_DOC, ...stripTimestamps(d.data()) };
      });
      onData(map);
    },
    (err) => onError?.(err)
  );
}

/* ============================================================================
 * SETTINGS COLLECTION (optional cloud sync)
 * ========================================================================== */
export async function fetchAppSettings(docId = "default") {
  const firestore = requireDb();
  const snap = await getDoc(doc(firestore, COLLECTIONS.settings, docId));
  return snap.exists() ? stripTimestamps(snap.data()) : null;
}

export async function saveAppSettings(settingsObj, docId = "default") {
  const firestore = requireDb();
  const { customTtsApiKey, ...safeSettings } = settingsObj || {};
  await setDoc(
    doc(firestore, COLLECTIONS.settings, docId),
    { ...safeSettings, updatedAt: serverTimestamp() },
    { merge: true }
  );
  return safeSettings;
}

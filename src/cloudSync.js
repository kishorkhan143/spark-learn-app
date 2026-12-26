import {
  isFirebaseConfigured,
  fetchStudents as fbFetchStudents,
  createStudentRecord as fbCreateStudent,
  updateStudentRecord as fbUpdateStudent,
  deleteStudentRecord as fbDeleteStudent,
  subscribeStudents as fbSubscribeStudents,
  fetchAllProgress as fbFetchAllProgress,
  saveStudentProgress as fbSaveProgress,
  recordCompletedLevel as fbRecordWin,
  resetStudentProgressDoc as fbResetProgress,
  subscribeAllProgress as fbSubscribeAllProgress,
} from "../database/firebase.js";

const API_BASE = (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function apiRequest(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

export async function connectLiveSync({
  defaultStudents,
  onMode,
  onStudents,
  onProgress,
  onError,
}) {
  let cleanup = () => {};

  /* 1. Prefer the Node.js backend (/api/* + SSE live stream) in local dev or when VITE_API_BASE_URL is set.
   *    On static hosts like Vercel without VITE_API_BASE_URL, skip the /api/health probe and connect straight to Firestore. */
  const shouldProbeBackend = Boolean(API_BASE) || Boolean(import.meta.env?.DEV);
  if (shouldProbeBackend) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      const health = await fetch(`${API_BASE}/api/health`, { signal: controller.signal })
        .then((r) =>
          r.ok && (r.headers.get("content-type") || "").includes("application/json")
            ? r.json()
            : null
        )
        .catch(() => null);
      clearTimeout(timer);

      if (health?.ok && health?.firebaseConfigured) {
        const [stuRes, progRes] = await Promise.all([
          apiRequest("/api/students"),
          apiRequest("/api/progress"),
        ]);
        if (Array.isArray(stuRes.students) && stuRes.students.length > 0) {
          onStudents(stuRes.students);
        }
        if (progRes.progress && typeof progRes.progress === "object") {
          onProgress(progRes.progress);
        }

        const es = new EventSource(`${API_BASE}/api/stream`);
        es.addEventListener("students", (e) => {
          try {
            const list = JSON.parse(e.data);
            if (Array.isArray(list)) onStudents(list);
          } catch {
            /* noop */
          }
        });
        es.addEventListener("progress", (e) => {
          try {
            const map = JSON.parse(e.data);
            if (map && typeof map === "object") onProgress(map);
          } catch {
            /* noop */
          }
        });
        es.addEventListener("status", (e) => {
          try {
            const info = JSON.parse(e.data);
            if (info && info.ok === false && info.error) onError?.(info.error);
          } catch {
            /* noop */
          }
        });
        es.onerror = () => {
          /* Browser EventSource auto-reconnects; keep state alive */
        };

        onMode("backend");
        cleanup = () => es.close();
        return { mode: "backend", cleanup };
      }
    } catch (err) {
      onError?.(err?.message || "");
    }
  }

  /* 2. Fallback to direct Firestore via database/firebase.js (e.g. static Netlify deploy) */
  if (isFirebaseConfigured) {
    try {
      const existing = await fbFetchStudents();
      if (existing.length === 0 && Array.isArray(defaultStudents) && defaultStudents.length > 0) {
        for (const acc of defaultStudents) {
          await fbCreateStudent(acc);
        }
      }
      const [studentsNow, progressNow] = await Promise.all([
        existing.length > 0 ? Promise.resolve(existing) : fbFetchStudents(),
        fbFetchAllProgress(),
      ]);
      if (studentsNow.length > 0) onStudents(studentsNow);
      if (progressNow && typeof progressNow === "object") onProgress(progressNow);

      const unsubStudents = fbSubscribeStudents(
        (list) => {
          onStudents(list);
        },
        (err) => onError?.(err?.message || "Firestore listener error")
      );
      const unsubProgress = fbSubscribeAllProgress(
        (map) => {
          if (map && typeof map === "object") onProgress(map);
        },
        (err) => onError?.(err?.message || "Firestore listener error")
      );

      onMode("firebase");
      cleanup = () => {
        unsubStudents?.();
        unsubProgress?.();
      };
      return { mode: "firebase", cleanup };
    } catch (err) {
      onError?.(err?.message || "Could not connect to Firestore");
    }
  }

  /* 3. Graceful local-only fallback */
  onMode("local");
  return { mode: "local", cleanup };
}

export async function syncAddStudent(mode, student) {
  if (mode === "backend") {
    return apiRequest("/api/students", {
      method: "POST",
      body: JSON.stringify(student),
    });
  }
  if (mode === "firebase") {
    return fbCreateStudent(student);
  }
  return null;
}

export async function syncUpdateStudent(mode, uid, patch) {
  if (mode === "backend") {
    return apiRequest(`/api/students/${encodeURIComponent(uid)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
  }
  if (mode === "firebase") {
    return fbUpdateStudent(uid, patch);
  }
  return null;
}

export async function syncDeleteStudent(mode, uid) {
  if (mode === "backend") {
    return apiRequest(`/api/students/${encodeURIComponent(uid)}`, {
      method: "DELETE",
    });
  }
  if (mode === "firebase") {
    return fbDeleteStudent(uid);
  }
  return null;
}

export async function syncRecordLevelWin(mode, uid, grade, level, dateStr) {
  if (!uid) return null;
  if (mode === "backend") {
    return apiRequest(`/api/progress/${encodeURIComponent(uid)}/complete`, {
      method: "POST",
      body: JSON.stringify({
        gradeId: grade.id,
        gradeLabel: grade.gradeLabel,
        levelId: level.id,
        levelTitle: level.title,
        date: dateStr,
      }),
    });
  }
  if (mode === "firebase") {
    return fbRecordWin(uid, grade.id, grade.gradeLabel, level.id, level.title, dateStr);
  }
  return null;
}

export async function syncSaveStudentProgress(mode, uid, progressObj) {
  if (!uid) return null;
  if (mode === "backend") {
    return apiRequest(`/api/progress/${encodeURIComponent(uid)}`, {
      method: "PUT",
      body: JSON.stringify({ progress: progressObj }),
    });
  }
  if (mode === "firebase") {
    return fbSaveProgress(uid, progressObj);
  }
  return null;
}

export async function syncResetStudentProgress(mode, uid) {
  if (!uid) return null;
  if (mode === "backend") {
    return apiRequest(`/api/progress/${encodeURIComponent(uid)}/reset`, {
      method: "POST",
    });
  }
  if (mode === "firebase") {
    return fbResetProgress(uid);
  }
  return null;
}

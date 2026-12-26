import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* Load sparklearn/.env before importing database/firebase.js (no external dotenv needed) */
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, "..", ".env");
if (fs.existsSync(rootEnvPath)) {
  const raw = fs.readFileSync(rootEnvPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && !(key in process.env)) process.env[key] = val;
  }
}

const {
  firebaseConfig,
  isFirebaseConfigured,
  fetchStudents,
  createStudentRecord,
  updateStudentRecord,
  deleteStudentRecord,
  subscribeStudents,
  fetchAllProgress,
  fetchStudentProgress,
  saveStudentProgress,
  recordCompletedLevel,
  resetStudentProgressDoc,
  subscribeAllProgress,
  fetchAppSettings,
  saveAppSettings,
} = await import("../database/firebase.js");

const PORT = Number(process.env.PORT || 4000);
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB

const GRADE_META = {
  kg: { gradeLabel: "KG", title: "Colour Garden" },
  g1: { gradeLabel: "Grade 1", title: "Shape Detective" },
  g2: { gradeLabel: "Grade 2", title: "Fruit Market" },
  g3: { gradeLabel: "Grade 3", title: "Number Adventure" },
  g4: { gradeLabel: "Grade 4", title: "Fruit Survey" },
  g5: { gradeLabel: "Grade 5", title: "Graph Builder" },
};

const DEFAULT_TEACHER = {
  role: "teacher",
  id: "TCH-2026",
  password: process.env.DEMO_TEACHER_PASSWORD || "teach123",
  displayName: "Ms. Kavya (Demo)",
  badge: "Class Mentor",
  label: "Teacher Login",
};

const DEFAULT_SEED_STUDENTS = [
  { uid: "kg", role: "student", gradeId: "kg", gradeLabel: "KG", id: "KG-2026", password: "learn123", displayName: "KG Explorer", badge: "KG · Colour Garden" },
  { uid: "g1", role: "student", gradeId: "g1", gradeLabel: "Grade 1", id: "G1-2026", password: "learn123", displayName: "Grade 1 Explorer", badge: "Grade 1 · Shape Detective" },
  { uid: "g2", role: "student", gradeId: "g2", gradeLabel: "Grade 2", id: "G2-2026", password: "learn123", displayName: "Grade 2 Explorer", badge: "Grade 2 · Fruit Market" },
  { uid: "g3", role: "student", gradeId: "g3", gradeLabel: "Grade 3", id: "G3-2026", password: "learn123", displayName: "Grade 3 Explorer", badge: "Grade 3 · Number Adventure" },
  { uid: "g4", role: "student", gradeId: "g4", gradeLabel: "Grade 4", id: "G4-2026", password: "learn123", displayName: "Grade 4 Explorer", badge: "Grade 4 · Fruit Survey" },
  { uid: "g5", role: "student", gradeId: "g5", gradeLabel: "Grade 5", id: "G5-2026", password: "learn123", displayName: "Grade 5 Explorer", badge: "Grade 5 · Graph Builder" },
];

const GRADE_ORDER = { kg: 0, g1: 1, g2: 2, g3: 3, g4: 4, g5: 5 };

function sortStudents(list) {
  return [...list].sort((a, b) => {
    const ga = GRADE_ORDER[a.gradeId] ?? 99;
    const gb = GRADE_ORDER[b.gradeId] ?? 99;
    if (ga !== gb) return ga - gb;
    return String(a.displayName || "").localeCompare(String(b.displayName || ""));
  });
}

function makeBadge(gradeId) {
  const g = GRADE_META[gradeId] || GRADE_META.kg;
  return `${g.gradeLabel} · ${g.title}`;
}

/* ============================================================================
 * LIVE SSE BROADCAST (backed by Firestore onSnapshot)
 * ========================================================================== */
const sseClients = new Set();

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

let unsubStudents = null;
let unsubProgress = null;
let lastStudentsCache = null;
let lastProgressCache = null;

function startLiveFirestoreSync() {
  if (!isFirebaseConfigured) return;
  try {
    unsubStudents = subscribeStudents(
      (list) => {
        const sorted = sortStudents(list);
        lastStudentsCache = sorted;
        broadcast("students", sorted);
      },
      (err) => {
        console.error("[Firestore] students stream error:", err?.message || err);
        broadcast("status", { ok: false, error: err?.message || "Firestore stream error" });
      }
    );
    unsubProgress = subscribeAllProgress(
      (map) => {
        lastProgressCache = map;
        broadcast("progress", map);
      },
      (err) => {
        console.error("[Firestore] progress stream error:", err?.message || err);
        broadcast("status", { ok: false, error: err?.message || "Firestore stream error" });
      }
    );
  } catch (err) {
    console.error("[Firestore] Failed to start live listeners:", err?.message || err);
  }
}

async function seedIfEmpty() {
  if (!isFirebaseConfigured) return;
  try {
    const existing = await fetchStudents();
    if (existing.length === 0) {
      console.log("[Firestore] Seeding default grade accounts...");
      for (const acc of DEFAULT_SEED_STUDENTS) {
        await createStudentRecord(acc);
      }
    }
  } catch (err) {
    console.error("[Firestore] Seed check failed:", err?.message || err);
  }
}

/* ============================================================================
 * HTTP HELPERS
 * ========================================================================== */
function setCors(req, res) {
  const origin = req?.headers?.origin || "";
  const allowed = CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean);
  const isLocalDevOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  if (CORS_ORIGIN === "*") {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (origin && (allowed.includes(origin) || isLocalDevOrigin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  } else {
    res.setHeader("Access-Control-Allow-Origin", allowed[0] || "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(req, res, status, data) {
  setCors(req, res);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function cleanUid(raw) {
  return decodeURIComponent(raw || "").trim().replace(/[^a-zA-Z0-9_-]/g, "");
}

/* ============================================================================
 * ROUTES
 * ========================================================================== */
const server = http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = url.pathname;

  try {
    /* Health Check */
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(req, res, 200, {
        ok: true,
        firebaseConfigured: isFirebaseConfigured,
        projectId: firebaseConfig.projectId || null,
      });
    }

    if (!isFirebaseConfigured) {
      return sendJson(req, res, 503, {
        ok: false,
        error: "Firebase is not configured. Add VITE_FIREBASE_* values to sparklearn/.env.",
      });
    }

    /* Server-Sent Events: Live Firestore updates through Node.js */
    if (pathname === "/api/stream" && req.method === "GET") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      });
      res.write(`event: ready\ndata: ${JSON.stringify({ ok: true })}\n\n`);
      sseClients.add(res);

      if (lastStudentsCache) {
        res.write(`event: students\ndata: ${JSON.stringify(lastStudentsCache)}\n\n`);
      }
      if (lastProgressCache) {
        res.write(`event: progress\ndata: ${JSON.stringify(lastProgressCache)}\n\n`);
      }

      const heartbeat = setInterval(() => {
        try {
          res.write(": ping\n\n");
        } catch {
          clearInterval(heartbeat);
          sseClients.delete(res);
        }
      }, 25000);

      req.on("close", () => {
        clearInterval(heartbeat);
        sseClients.delete(res);
      });
      return;
    }

    /* Login Verification */
    if (pathname === "/api/auth/login" && req.method === "POST") {
      const body = await readJsonBody(req);
      const role = body.role === "teacher" ? "teacher" : "student";
      const cleanId = String(body.id || "").trim().toUpperCase();
      const cleanPass = String(body.password || "").trim();

      if (role === "teacher") {
        if (cleanId === DEFAULT_TEACHER.id.toUpperCase() && cleanPass === DEFAULT_TEACHER.password) {
          return sendJson(req, res, 200, { ok: true, account: { ...DEFAULT_TEACHER, password: "" } });
        }
        return sendJson(req, res, 401, { ok: false, error: "Invalid teacher credentials." });
      }

      const students = await fetchStudents();
      const match = students.find(
        (s) => String(s.id || "").trim().toUpperCase() === cleanId && s.password === cleanPass
      );
      if (!match) {
        return sendJson(req, res, 401, { ok: false, error: "Invalid Student ID or Password." });
      }
      return sendJson(req, res, 200, { ok: true, account: match });
    }

    /* Students CRUD */
    if (pathname === "/api/students" && req.method === "GET") {
      const students = sortStudents(await fetchStudents());
      return sendJson(req, res, 200, { ok: true, students });
    }

    if (pathname === "/api/students" && req.method === "POST") {
      const body = await readJsonBody(req);
      const displayName = String(body.displayName || "").trim();
      const id = String(body.id || "").trim();
      const password = String(body.password || "").trim();
      const gradeId = GRADE_META[body.gradeId] ? body.gradeId : "kg";
      const uid =
        cleanUid(body.uid) || `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      if (!displayName || !id || !password) {
        return sendJson(req, res, 400, { ok: false, error: "Name, Student ID, and Password are required." });
      }
      if (id.toUpperCase() === DEFAULT_TEACHER.id.toUpperCase()) {
        return sendJson(req, res, 409, { ok: false, error: "That ID is reserved for the teacher." });
      }
      const existing = await fetchStudents();
      if (existing.some((s) => String(s.id || "").trim().toUpperCase() === id.toUpperCase())) {
        return sendJson(req, res, 409, { ok: false, error: `ID "${id}" is already in use.` });
      }

      const created = await createStudentRecord({
        uid,
        role: "student",
        gradeId,
        gradeLabel: GRADE_META[gradeId].gradeLabel,
        id,
        password,
        displayName,
        badge: makeBadge(gradeId),
      });
      return sendJson(req, res, 201, { ok: true, student: created });
    }

    const studentMatch = pathname.match(/^\/api\/students\/([^/]+)$/);
    if (studentMatch && (req.method === "PATCH" || req.method === "PUT")) {
      const uid = cleanUid(studentMatch[1]);
      if (!uid) return sendJson(req, res, 400, { ok: false, error: "Invalid student UID." });
      const body = await readJsonBody(req);
      const patch = {};

      if (body.displayName !== undefined) {
        const nextName = String(body.displayName).trim();
        if (!nextName) return sendJson(req, res, 400, { ok: false, error: "Student name cannot be empty." });
        patch.displayName = nextName;
      }
      if (body.password !== undefined) {
        const nextPass = String(body.password).trim();
        if (!nextPass) return sendJson(req, res, 400, { ok: false, error: "Password cannot be empty." });
        patch.password = nextPass;
      }
      if (body.gradeId !== undefined && GRADE_META[body.gradeId]) {
        patch.gradeId = body.gradeId;
        patch.gradeLabel = GRADE_META[body.gradeId].gradeLabel;
        patch.badge = makeBadge(body.gradeId);
      }
      if (body.id !== undefined) {
        const nextId = String(body.id).trim();
        if (!nextId) return sendJson(req, res, 400, { ok: false, error: "Student ID cannot be empty." });
        if (nextId.toUpperCase() === DEFAULT_TEACHER.id.toUpperCase()) {
          return sendJson(req, res, 409, { ok: false, error: "That ID is reserved for the teacher." });
        }
        const existing = await fetchStudents();
        if (
          existing.some(
            (s) => s.uid !== uid && String(s.id || "").trim().toUpperCase() === nextId.toUpperCase()
          )
        ) {
          return sendJson(req, res, 409, { ok: false, error: `ID "${nextId}" is already in use.` });
        }
        patch.id = nextId;
      }

      const updated = await updateStudentRecord(uid, patch);
      return sendJson(req, res, 200, { ok: true, student: updated });
    }

    if (studentMatch && req.method === "DELETE") {
      const uid = cleanUid(studentMatch[1]);
      if (!uid) return sendJson(req, res, 400, { ok: false, error: "Invalid student UID." });
      const result = await deleteStudentRecord(uid);
      return sendJson(req, res, 200, { ok: true, ...result });
    }

    /* Progress Endpoints */
    if (pathname === "/api/progress" && req.method === "GET") {
      const progress = await fetchAllProgress();
      return sendJson(req, res, 200, { ok: true, progress });
    }

    const completeMatch = pathname.match(/^\/api\/progress\/([^/]+)\/complete$/);
    if (completeMatch && req.method === "POST") {
      const uid = cleanUid(completeMatch[1]);
      const body = await readJsonBody(req);
      if (!uid || !body.levelId) {
        return sendJson(req, res, 400, { ok: false, error: "Student UID and levelId are required." });
      }
      const updated = await recordCompletedLevel(
        uid,
        body.gradeId || "kg",
        body.gradeLabel || "KG",
        body.levelId,
        body.levelTitle || body.levelId,
        body.date
      );
      return sendJson(req, res, 200, { ok: true, progress: updated });
    }

    const resetMatch = pathname.match(/^\/api\/progress\/([^/]+)\/reset$/);
    if (resetMatch && req.method === "POST") {
      const uid = cleanUid(resetMatch[1]);
      if (!uid) return sendJson(req, res, 400, { ok: false, error: "Invalid student UID." });
      const updated = await resetStudentProgressDoc(uid);
      return sendJson(req, res, 200, { ok: true, progress: updated });
    }

    const progressMatch = pathname.match(/^\/api\/progress\/([^/]+)$/);
    if (progressMatch && req.method === "GET") {
      const uid = cleanUid(progressMatch[1]);
      const data = await fetchStudentProgress(uid);
      return sendJson(req, res, 200, { ok: true, progress: data });
    }

    if (progressMatch && req.method === "PUT") {
      const uid = cleanUid(progressMatch[1]);
      const body = await readJsonBody(req);
      const saved = await saveStudentProgress(uid, body.progress || body);
      return sendJson(req, res, 200, { ok: true, progress: saved });
    }

    /* Settings Endpoints */
    if (pathname === "/api/settings" && req.method === "GET") {
      const data = await fetchAppSettings();
      return sendJson(req, res, 200, { ok: true, settings: data });
    }

    if (pathname === "/api/settings" && req.method === "PUT") {
      const body = await readJsonBody(req);
      const saved = await saveAppSettings(body.settings || body);
      return sendJson(req, res, 200, { ok: true, settings: saved });
    }

    return sendJson(req, res, 404, { ok: false, error: "Endpoint not found." });
  } catch (err) {
    console.error("[API Error]", req.method, pathname, err?.message || err);
    const status = err?.code === "not-found" ? 404 : 500;
    return sendJson(req, res, status, { ok: false, error: err?.message || "Server error" });
  }
});

server.listen(PORT, () => {
  console.log(`SparkLearn Node.js backend running on http://localhost:${PORT}`);
  console.log(`Firebase configured: ${isFirebaseConfigured ? `Yes (${firebaseConfig.projectId})` : "No"}`);
  seedIfEmpty().then(startLiveFirestoreSync);
});

process.on("SIGINT", () => {
  unsubStudents?.();
  unsubProgress?.();
  server.close(() => process.exit(0));
});

# SparkLearn Backend (Node.js + Firebase Firestore)

This folder runs the Node.js REST + live SSE API powered by Cloud Firestore (`../database/firebase.js`).

## Quick Start
1. Ensure `sparklearn/.env` exists with your `VITE_FIREBASE_*` values (see `../.env.example`).
2. In your Firebase Console, make sure **Cloud Firestore** is created and enabled (use `../database/firestore.rules` for classroom testing, and tighten with Firebase Auth before production use).
3. Start the backend from the `sparklearn/` folder:
   ```bash
   npm run server
   ```
4. In another terminal, start the frontend:
   ```bash
   npm run dev
   ```
   Vite proxies `/api/*` requests to `http://localhost:4000`.

## Endpoints
- `GET /api/health` — backend and Firebase config status
- `GET /api/stream` — live Server-Sent Events stream from Firestore `onSnapshot`
- `POST /api/auth/login` — verify student/teacher credentials
- `GET /api/students` — list all students
- `POST /api/students` — add a student + initialize progress doc
- `PATCH /api/students/:uid` — update student name, grade, ID, or password
- `DELETE /api/students/:uid` — remove a student and their progress doc
- `GET /api/progress` — fetch all students' progress
- `GET /api/progress/:uid` — fetch one student's progress
- `PUT /api/progress/:uid` — replace/save one student's progress
- `POST /api/progress/:uid/complete` — record a completed level
- `POST /api/progress/:uid/reset` — reset one student's progress
- `GET /api/settings` / `PUT /api/settings` — read/save app settings

> Note: Firebase Analytics is intentionally disabled so no tracking is added for young children.

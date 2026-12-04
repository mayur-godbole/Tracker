# DEPLOYMENT_GUIDE.md — Local Setup & Production Deployment Guide

## 1. Local Development Setup

### Prerequisites
- **Node.js:** `v24.x` (workspace currently has `v24.21.0` and `npm 11.19.0`)
- **Python:** `3.12+` (workspace uses `3.12.3` via `uv` in `backend/.venv`)
- **Database:** Python built-in `sqlite3` (user-approved override on 2026-12-04; local file stored at `backend/instance/expense_tracker_dev.db`)

### Step 1 — Environment Variables (Never Commit `.env` or `.db`)
1. **Backend (`backend/.env`):** Copy `backend/.env.example` to `backend/.env` and fill in:
   - `FLASK_ENV=development`
   - `FLASK_DEBUG=true`
   - `PORT=5050`
   - `SECRET_KEY` (generate with `python3 -c "import secrets; print(secrets.token_urlsafe(48))"`)
   - `JWT_SECRET_KEY` (different random 48+ byte secret)
   - `JWT_ACCESS_TOKEN_EXPIRES=3600`
   - `DATABASE_PATH=instance/expense_tracker_dev.db`
   - `FRONTEND_ORIGIN=http://localhost:5173`
   - `PASSWORD_RESET_BASE_URL=http://localhost:5173/reset-password`
2. **Frontend (`frontend/.env`):** Copy `frontend/.env.example` to `frontend/.env`:
   - `VITE_API_BASE_URL=/api/v1` (uses Vite proxy to `http://127.0.0.1:5050` in dev)

### Step 2 — Run Backend & Frontend Locally
*(Commands below reflect the `uv` + `frontend/` setup; backend transitions to `uv run python run.py` in M1-T2.)*
- **Backend:**
  ```bash
  cd backend
  uv sync
  uv run python run.py
  ```
- **Frontend:**
  ```bash
  cd frontend
  npm install
  npm run dev
  ```
- **Verify:** Open `http://localhost:5173` and check `GET http://127.0.0.1:5050/api/v1/health`.

---

## 2. Production Deployment Architecture

| Component | Platform | Configuration Summary |
| :--- | :--- | :--- |
| **Database** | SQLite3 (Persistent Disk) | **Caveat:** Render's free tier has an ephemeral filesystem that resets `.db` files on redeploy/sleep. For persistent Render production data, mount a Render Persistent Disk (e.g. `DATABASE_PATH=/var/data/expense_tracker.db`) with WAL mode and scheduled backups. |
| **Backend API** | Render (Web Service) | Root directory `backend`, Gunicorn WSGI server (`gunicorn "app:create_app()"`), `FLASK_ENV=production`, `FLASK_DEBUG=false`, health check path `/api/v1/health`, strict `FRONTEND_ORIGIN` set to Vercel HTTPS URL |
| **Frontend SPA** | Vercel | Connected to GitHub repo (root directory `frontend`), `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1`, SPA fallback rewrite to `/index.html` (`vercel.json`) |

---

## 3. Production Security & Verification Checklist
1. **Separate Credentials:** Production uses completely distinct `SECRET_KEY`, `JWT_SECRET_KEY`, and `DATABASE_PATH` from dev/testing.
2. **No Debug or Secret Leakage:** `FLASK_DEBUG=false`; health endpoint returns only `{ "status": "ok" }` (never DB file paths, env vars, or stack traces).
3. **CORS Allowlist:** `FRONTEND_ORIGIN` matches the exact Vercel production origin (`https://...`), never `*` with credentials.
4. **Post-Deploy E2E Smoke Test:**
   - `GET https://<render-api>/api/v1/health` -> `200`
   - Register new user -> Login -> Create category -> Create transaction -> View dashboard summary -> Check budget utilisation -> Export CSV -> Logout -> Confirm `401` after logout/no-token.
   - Verify no CORS preflight errors or mixed-content warnings in browser DevTools.
5. **Known Platform Notes:** Document Render free-tier cold-start latency honestly in `README.md` if free tier is used.

# PROJECT_CONTEXT.md — Personal Expense Tracker Application

## 1. Project Overview
- **Project Name:** Personal Expense Tracker Application
- **Project Type:** Full-stack authenticated web application
- **Target Audience / Developer Role:** Trainee Software Developer (Beginner to Intermediate), guided by Senior Software Architect & Development Mentor
- **Expected Duration:** 4–6 weeks (Weeks 1–4 core implementation; Weeks 5–6 quality, testing, and release buffer)
- **Status:** Initial Project Setup & Planning (v1.0 PRD, dated 04 December 2026)

### Purpose
Help an individual user record income and expenses, understand cash flow, set monthly budgets with threshold alerts, track savings goals, and export financial reports—while demonstrating clean full-stack architecture, secure authentication, strict data ownership isolation, testing discipline, and cloud deployment.

### Non-Goals / Out of Scope
- Not a banking platform, accounting ledger, tax adviser, or payment processor.
- No bank synchronization, card processing, money transfers, investment tracking, or automated account aggregation.
- No multi-currency FX conversion (currency preference sets display formatting and new-entry defaults; historical transactions keep their snapshot currency).
- No shared household accounts, teams, admin console, subscription billing, or multi-tenant RBAC.
- No native mobile apps, offline-first sync, push notifications, or AI financial advice.

---

## 2. Project Objectives
1. Deliver a complete, usable personal-finance workflow (`Register -> Sign In -> Record Income/Expenses -> Review Dashboard -> Manage Budgets/Goals -> Export Reports`).
2. Demonstrate React component design, client-side routing, reusable forms, API service separation, and predictable state handling.
3. Demonstrate Flask application factory + blueprint architecture, route/controller/service/repository separation, and consistent JSON envelopes.
4. Design SQLite relational tables, foreign keys, `CHECK` constraints, and compound/unique indexes (under the user-approved SQLite3 override replacing MongoDB) for secure per-user queries.
5. Implement Werkzeug password hashing, Flask-JWT-Extended authentication, and strict `owner_id` authorization on every user-owned resource.
6. Present accurate financial summaries and Recharts visualizations calculated using integer minor units (`amount_minor`) so values reconcile across ledger, dashboard, budgets, and reports.
7. Maintain thorough tests (unit, API, integration, security, responsive), Postman collections, Git history, and reproducible deployments.

---

## 3. Workspace Layout (Updated Phase 0 — 04 December 2026)
This repository (`/home/sanskar/Tracker`) uses a split `frontend/` + `backend/` layout matching PRD §19–20:

- **Frontend (`frontend/`):**
  - Vite `^8.4.0`, React `^19.3.1`, Tailwind CSS, React Router, Recharts, `lucide-react`, `oxlint`, Vitest + Testing Library.
  - `frontend/vite.config.js` proxies `/api` to `http://127.0.0.1:5050`.
- **Backend (`backend/`):**
  - Managed via `uv` (`pyproject.toml`, `uv.lock`, `.python-version` = `3.12`, `.venv/`) with `requirements.txt` exported for Render.
  - Approved packages: `flask`, `flask-cors`, `flask-jwt-extended`, `python-dotenv`, `flask-limiter`, `reportlab`, `gunicorn`, `pytest` (using Python built-in `sqlite3` per user-approved 2026-12-04 override).
  - Runs locally on port `5050`.

---

## 4. Approved Technology Stack (With Approved SQLite3 Override)
| Layer | Approved Technology | Role & Constraints |
| :--- | :--- | :--- |
| Frontend | React.js (`react` 19) | Functional components, hooks, component/page separation |
| Styling | Tailwind CSS | Responsive utility-first styling; consistent design tokens |
| Charts | Recharts | Responsive charts with accessible labels, tooltips, and text/table fallback |
| Backend | Python Flask | Application factory (`create_app`), Blueprints, JSON REST API (`/api/v1`) |
| Database | SQLite3 (`sqlite3` stdlib) | **User-approved override (2026-12-04)** replacing MongoDB Atlas/PyMongo; WAL mode + `PRAGMA foreign_keys = ON` |
| DB Access | Explicit parameterized SQL | Built-in `sqlite3` (`?` placeholders, `sqlite3.Row`, no ORM) |
| Auth | Flask-JWT-Extended | Bearer JWT verification, protected endpoints |
| Password Hashing | Werkzeug | `generate_password_hash` / `check_password_hash` |
| API Testing | Postman | Environment variables, positive/negative/IDOR test assertions |
| Version Control | Git & GitHub | Feature branches, PRs, meaningful imperative commits |
| Frontend Hosting | Vercel | Production React SPA build + `VITE_API_BASE_URL` |
| Backend Hosting | Render | Flask WSGI web service + `/api/v1/health` + strict CORS (requires persistent disk for SQLite file) |

**Prohibited substitutions:** Do NOT replace Flask with Django/FastAPI/Node/Express, and do NOT introduce an ORM (use explicit parameterized `sqlite3` SQL).

---

## 5. Mandatory Functional Modules (10 Modules)
1. **Authentication (`FR-01`–`FR-03`):** Registration, login, logout, current user (`/auth/me`), forgot/reset password, change password, protected React routes.
2. **Dashboard (`FR-04`):** Summary cards (income, expenses, net savings, savings rate), recent transactions, Recharts income-vs-expense trend, category spending breakdown, budget summary, period selector.
3. **Transaction Management (`FR-05`, `FR-13`):** Unified ledger CRUD, search, multi-filter (type, category, payment method, inclusive date range), allowlisted sorting, server-side pagination (`page`, `page_size`), delete confirmation.
4. **Income Management (`FR-06`):** Income-filtered ledger, source/category totals, shared transaction service (`type="income"`).
5. **Expense Management (`FR-06`):** Expense-filtered ledger, category totals, quick period filters, budget status indicators, shared transaction service (`type="expense"`).
6. **Category Management (`FR-07`):** User-owned income/expense categories with icon, hex color, unique `(owner_id, type, name)` validation, archive support, reference protection (`409` on delete if referenced).
7. **Budget Management (`FR-08`):** Monthly overall (`category_id=null`) and category budgets, live spent/remaining/utilisation calculations, threshold alerts (e.g., 80%, 100%) without duplicate spam.
8. **Reports & Analytics (`FR-09`):** Daily/weekly/monthly/yearly/custom summaries, category comparisons, escaped CSV export (`export.csv`), optional PDF export (`export.pdf` if dependency approved).
9. **Savings Goals (`FR-10`):** Goal CRUD, target amount/date, controlled contribution action, progress percentage (visual bar capped at 100%, numeric saved may exceed target), completion/archival.
10. **Profile, Settings & Notifications (`FR-11`, `FR-12`, `FR-14`):** Display name, ISO 4217 currency, theme (`light`/`dark`/`system`), notification preferences, password change, persistent in-app notifications (`mark read` / `read-all`), and public `/api/v1/health` check.

---

## 6. Key Financial & Domain Rules
- **Minor Units (`amount_minor`):** All persisted monetary amounts MUST be stored as `Int64`/`int` minor units (e.g., `₹2,450.00` -> `245000` paise). Never use binary floating-point (`float`) for stored amounts or arithmetic.
- **Dates & Timezones:** Persist system timestamps (`created_at`, `updated_at`) as UTC `ISODate`. Financial dates (`date`, `target_date`) use ISO 8601 `YYYY-MM-DD`; budget `month` uses `YYYY-MM`.
- **Single-User Ownership:** Every user-owned row stores `owner_id` (foreign key to `users.id`) derived strictly from the verified JWT identity—never from request bodies. Cross-user or invalid integer ID lookups return `404`.
- **Response Envelope:** All JSON endpoints return `{ success, message, data, meta }` (or `{ success: false, message, errors, data: null }` on error), except `204 No Content` deletes and file exports.

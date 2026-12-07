# PROJECT_PROGRESS.md — Module & Task Checklist

> **Current Phase:** Milestone 1 Complete — Ready for Milestone 2 (`M2-T1`: User Model, Auth Validators & Password Hashing)  
> **Last Updated:** 2026-12-04

---

## Milestone Progress Summary
| Milestone | Status | Progress |
| :--- | :--- | :--- |
| Setup & Documentation | Done | 100% |
| Phase 0 — Decisions & Provisioning | Done | 3 / 3 |
| M1 — Foundation | Done | 5 / 5 |
| M2 — Identity, Categories & Transactions | Pending | 0 / 10 |
| M3 — Dashboard & Analytics | Pending | 0 / 3 |
| M4 — Budgets, Notifications & Savings Goals | Pending | 0 / 5 |
| M5 — Reports, Profile/Settings & QA | Pending | 0 / 8 |
| M6 — Production Deployment & Handover | Pending | 0 / 4 |

---

## Setup & Preparation (Completed)
- [x] Inspect existing workspace (`package.json`, `vite.config.js`, `src/`, `backend/`)
- [x] Analyze complete PRD (v1.0, 04 Dec 2026)
- [x] Create core documentation (`PROJECT_CONTEXT.md`, `PROJECT_RULES.md`, `PROJECT_ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md`, `PROJECT_PROGRESS.md`, `LEARNING_NOTES.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `TESTING_PLAN.md`, `DEPLOYMENT_GUIDE.md`, `OPEN_QUESTIONS.md`)
- [x] Create IDE instruction files (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/project.mdc`, `.github/copilot-instructions.md`, `.windsurfrules`)
- [x] Prepare safe directory skeleton, `.env.example`, and updated `.gitignore`

---

## Phase 0 — Alignment & Provisioning
- [x] `P0-T1` Review and resolve `OPEN_QUESTIONS.md` (frontend moved to `frontend/`, demo removed, port `5050`, SQLite3 override approved, Q7–Q14 finalized)
- [x] `P0-T2` Configure local `.env` (`backend/.env` with `DATABASE_PATH` & secrets, `frontend/.env`, gitignored)
- [x] `P0-T3` Approve & install core dependencies (backend `uv` without `pymongo` + `requirements.txt` export; frontend `npm` + Tailwind v4 + Router + Recharts + Lucide + Vitest)

## M1 — Foundation (Week 1)
- [x] `M1-T1` Backend config (`settings.py`, `extensions.py`, `errors.py`, `utils/response.py`) — 4 pytest unit tests passing
- [x] `M1-T2` Flask `create_app()` factory, `db.py` (`sqlite3`), `run.py`, and `GET /api/v1/health` — 5 pytest integration tests passing (9/9 total)
- [x] `M1-T3` SQLite `schema.sql` & idempotent `init_db()` tables + indexes — 4 pytest integration tests passing (13/13 total)
- [x] `M1-T4` Tailwind CSS, React Router, `AppShell`, and common UI primitives — 6 Vitest tests, `oxlint`, and `vite build` passing
- [x] `M1-T5` Frontend `apiClient.js` & health check verification — 4 Vitest tests (`10/10` frontend, `13/13` backend passing)

## M2 — Identity, Categories & Transactions (Weeks 2–3)
- [ ] `M2-T1` User model, auth validators, Werkzeug password hashing
- [ ] `M2-T2` Auth service & routes (`/register`, `/login`, `/logout`, `/me`)
- [ ] `M2-T3` Password recovery (`/forgot-password`, `/reset-password`, `/change-password`) & rate limits
- [ ] `M2-T4` Frontend `AuthContext`, `ProtectedRoute`, and 4 Auth pages
- [ ] `M2-T5` Backend Category CRUD, uniqueness, archival & `409` delete guard
- [ ] `M2-T6` Frontend `CategoriesPage` & category modal/components
- [ ] `M2-T7` Minor-unit money helpers (`Decimal` <-> `Int64`), date helpers, transaction validators
- [ ] `M2-T8` Backend Transaction/Income/Expense routes, shared service, search/filter/sort/pagination
- [ ] `M2-T9` Frontend `TransactionsPage`, `TransactionForm`, `FilterBar`, `DataTable`, `Pagination`
- [ ] `M2-T10` Frontend `IncomePage` & `ExpensesPage`

## M3 — Financial Overview (Week 3)
- [ ] `M3-T1` Backend Dashboard aggregations (`/summary`, `/trends`, `/category-breakdown`)
- [ ] `M3-T2` Frontend Recharts components (`IncomeExpenseChart`, `CategoryPieChart`) & KPI cards
- [ ] `M3-T3` Assemble `DashboardPage` with period selector & all async states

## M4 — Planning Features (Week 4)
- [ ] `M4-T1` Backend Notifications repository, service & routes (`/notifications`, `read`, `read-all`)
- [ ] `M4-T2` Backend Budgets CRUD, spent/remaining/utilisation math & deduped threshold alerts
- [ ] `M4-T3` Transaction-to-budget alert hook + Frontend `BudgetsPage` & Notifications UI
- [ ] `M4-T4` Backend Savings Goals CRUD, contribution action & completion/deadline alerts
- [ ] `M4-T5` Frontend `SavingsGoalsPage`, `GoalForm` & contribution modal

## M5 — Reporting, Settings & QA (Weeks 4–5)
- [ ] `M5-T1` Backend Reports summaries & CSV export (+ PDF export if approved)
- [ ] `M5-T2` Frontend `ReportsPage` with chart/table views & download states
- [ ] `M5-T3` Backend Profile & Settings endpoints (`/profile`)
- [ ] `M5-T4` Frontend `ProfilePage`, `SettingsPage` & `ThemeContext`
- [ ] `M5-T5` Backend `pytest` unit, integration, and security suite (TC-01..TC-15)
- [ ] `M5-T6` Frontend component/route tests & responsive/a11y audit (TC-16)
- [ ] `M5-T7` Complete Postman collection & environment templates
- [ ] `M5-T8` 10k-transaction performance & MongoDB `explain()` index check

## M6 — Production Release & Handover (Week 6)
- [ ] `M6-T1` Production MongoDB Atlas setup & index verification
- [ ] `M6-T2` Render Flask deployment (Gunicorn, env vars, strict CORS, health check)
- [ ] `M6-T3` Vercel React deployment (`VITE_API_BASE_URL`, SPA rewrite, HTTPS)
- [ ] `M6-T4` Production E2E smoke test, UI screenshots, `README.md`, release tag & demo

# IMPLEMENTATION_PLAN.md — Phased Development Roadmap

This roadmap translates the complete PRD into sequential, dependency-ordered **Phases**, **Milestones (M1–M6)**, **Modules**, and **trainee-sized tasks**. Do not start a task until its dependencies and current task's Definition of Done are satisfied.

---

## Phase 0 — Environment Alignment & Open Questions Approval (Prerequisite)
- **Goal:** Resolve `OPEN_QUESTIONS.md`, confirm repository layout (`frontend/`), approve supporting dependencies, and configure local SQLite3 `.env` settings.
- **Tasks:**
  - `P0-T1`: Review `OPEN_QUESTIONS.md` and confirm architectural decisions (`frontend/` layout, SQLite3 override, JWT storage, budget uniqueness strategy, currency list, PDF/rate-limit scope, port 5050).
  - `P0-T2`: Configure local `.env` files (`backend/.env` with `DATABASE_PATH` & secrets, `frontend/.env`), never committed to Git.
  - `P0-T3`: Approve and install backend dependencies (`flask`, `flask-cors`, `flask-jwt-extended`, `python-dotenv`, `flask-limiter`, `reportlab`, `gunicorn`, `pytest`) and frontend dependencies (`tailwindcss`, `react-router-dom`, `recharts`, `lucide-react`, `vitest`, `@testing-library/react`).

---

## Phase 1 (M1 — Foundation, Week 1)
**Objective:** Establish clean Flask app factory, SQLite3 connection + WAL/FK pragmas, relational schema & indexes, shared response/error utilities, React + Tailwind shell, and verified `/api/v1/health` connectivity.

| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M1-T1` | Configure backend `settings.py`, `extensions.py`, `errors.py`, and `utils/response.py` | P0 | App config, CORS allowlist, standard JSON envelope, error handlers | Missing secrets fail fast or warn clearly; envelope matches PRD §17.1 |
| `M1-T2` | Implement `create_app()` factory, `db.py`, `run.py`, and `GET /api/v1/health` | M1-T1 | `backend/app/__init__.py`, `db.py` (`sqlite3`), health blueprint, `SELECT 1` DB check | `GET /api/v1/health` returns `200 {status: "ok"}` (or `503` if DB unreachable) without leaking paths/secrets |
| `M1-T3` | Implement `schema.sql` & idempotent `init_db()` table/index initialization | M1-T2 | Relational schema + indexes for all tables (`users`..`token_blocklist`) | Schema & indexes created cleanly in SQLite; test verifies tables, FK pragma, and indexes |
| `M1-T4` | Configure Tailwind CSS, design tokens, React Router, and base `AppShell` layout | P0 | Tailwind config, `AppShell`, `Sidebar`, `MobileNav`, `Header`, common UI primitives (`Button`, `Input`, `Modal`, `Loader`, `EmptyState`, `ErrorState`) | Responsive shell renders cleanly at 360px, 768px, 1440px with zero horizontal overflow |
| `M1-T5` | Build `apiClient.js` and verify frontend-to-backend `/api/v1/health` integration | M1-T2, M1-T4 | `frontend/src/services/apiClient.js`, health verification | React app connects to Flask `/api/v1/health` cleanly via Vite proxy / env base URL |

---

## Phase 2 (M2 — Identity & Core Data: Auth, Categories, Transactions, Weeks 2–3)
**Objective:** Implement secure authentication, ownership enforcement, category CRUD, and unified transaction CRUD with pagination/search/filter/sort.

### Module 1: Authentication (`FR-01`–`FR-03`, `FR-13`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M2-T1` | Implement `user_model.py`, `auth_validators.py`, and password hashing utilities | M1-T3 | User repository, email normalization, Werkzeug hash helpers | Duplicate normalized email raises `409`; plaintext password never stored/returned |
| `M2-T2` | Implement `auth_service.py`, `auth_routes.py`: `/auth/register`, `/auth/login`, `/auth/me`, `/auth/logout` | M2-T1 | Registration, JWT login (`access_token`, `expires_in`), current user, optional blocklist logout | TC-01, TC-02, TC-03, TC-04 pass; protected route rejects missing/expired JWT with `401` |
| `M2-T3` | Implement `/auth/forgot-password`, `/auth/reset-password`, `/auth/change-password` + rate limit | M2-T2 | Hashed single-use expiring reset tokens (`password_resets` or user fields), generic forgot response | Reset token expires, is single-use, never returned in prod responses; change-password verifies current password |
| `M2-T4` | Build frontend `AuthContext`, `ProtectedRoute`, `LoginPage`, `RegisterPage`, `ForgotPasswordPage`, `ResetPasswordPage` | M1-T4, M1-T5, M2-T2 | Auth context, central `401` handler, accessible auth forms | Unauthenticated visitor redirected to `/login`; expired JWT clears auth (TC-15); inline & server errors shown |

### Module 6: Category Management (`FR-07`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M2-T5` | Implement `category_model.py`, `category_validators.py`, `category_service.py`, `category_routes.py` | M2-T2 | CRUD `/api/v1/categories`, unique `(owner_id, type, name)`, archival, `409` delete guard | Duplicate name returns `409`; referenced category delete returns `409`; cross-user ID returns `404` (TC-13) |
| `M2-T6` | Build `categoryService.js` and `CategoriesPage` (tabs, modal/form, icon & hex picker, archive/delete confirm) | M2-T4, M2-T5 | Category management UI with loading/empty/error/populated states | Users can create, edit, archive, and safely attempt delete with clear warning |

### Modules 3, 4, 5: Transactions, Income & Expense Management (`FR-05`, `FR-06`, `FR-13`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M2-T7` | Implement `money.py` (`Decimal` <-> `amount_minor`), `date_utils.py`, `transaction_validators.py` | M1-T1 | Strict minor-unit parser, `YYYY-MM-DD` validator, sort/pagination allowlists | `₹1,000.00` -> `100000`; `<=0`, `NaN`, excess decimals, `start > end`, invalid sort rejected (`400`/`422`) |
| `M2-T8` | Implement `transaction_model.py`, `transaction_service.py`, `transaction_routes.py` (`/transactions`, `/income`, `/expenses`) | M2-T5, M2-T7 | Shared service CRUD, category ownership & type match check, search/filter/sort, stable pagination (`id` tiebreak) | TC-05, TC-06, TC-07 (IDOR->404), TC-08 (page_size cap), TC-09 (date order) pass |
| `M2-T9` | Build `transactionService.js`, reusable `TransactionForm`, `FilterBar`, `DataTable`, `Pagination`, and `TransactionsPage` | M2-T6, M2-T8 | Full ledger page + add/edit form + delete confirmation modal | Double-submit prevented; inline errors map to fields; responsive card/table view at 360px |
| `M2-T10` | Build `IncomePage` and `ExpensesPage` reusing transaction components & `/income` / `/expenses` endpoints | M2-T9 | Dedicated Income & Expense views with category/source summaries & quick filters | Creating/editing in either view reflects in main ledger and totals |

---

## Phase 3 (M3 — Financial Overview: Dashboard & Analytics, Week 3)
**Objective:** Build server-side SQLite aggregation summaries and Recharts visualizations that reconcile 100% with stored transactions.

| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M3-T1` | Implement `dashboard_service.py` & `dashboard_routes.py` (`/dashboard/summary`, `/dashboard/trends`, `/dashboard/category-breakdown`) | M2-T8 | Parameterized SQL `SUM`/`GROUP BY` aggregations filtered by `owner_id` & `date` | Totals reconcile exactly with transaction list; zero-income savings rate returns `null` |
| `M3-T2` | Build `dashboardService.js`, summary KPI cards, `IncomeExpenseChart`, `CategoryPieChart` (Recharts) | M1-T4, M3-T1 | Accessible Recharts components (titles, legends, tooltips, tabular/text summaries) | Charts update on period change; accessible non-color-only labels; responsive at 360/768/1440px |
| `M3-T3` | Assemble `DashboardPage` (period selector, 4 KPI cards, charts, recent transactions, budget summary placeholder/hook) | M3-T2 | Complete Dashboard page with loading/empty/error states | First-time empty state guides user to add first transaction; values match ledger |

---

## Phase 4 (M4 — Planning Features: Budgets, Notifications, Savings Goals, Week 4)
**Objective:** Implement monthly budgets with threshold alerts, persistent notifications, and savings goals with contributions.

### Module 7 & 12: Budgets & Notifications (`FR-08`, `FR-12`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M4-T1` | Implement `notification_model.py`, `notification_service.py`, `notification_routes.py` | M2-T2 | `/notifications`, `/notifications/{id}/read`, `/notifications/read-all` | Unread filter, owner isolation, idempotent mark-read |
| `M4-T2` | Implement `budget_model.py`, `budget_validators.py`, `budget_service.py`, `budget_routes.py` | M2-T8, M4-T1 | Monthly overall/category budget CRUD, spent/remaining/utilisation math, deduped threshold alerts | TC-10 (80%), TC-11 (115% overrun, negative remaining) pass; duplicate active budget returns `409` |
| `M4-T3` | Hook budget threshold evaluation into transaction create/update/delete & build `BudgetsPage` + Notification UI | M4-T2 | `BudgetsPage`, `BudgetForm`, header notification bell/drawer, Dashboard budget widget | Adding an expense crossing 80%/100% creates one alert per threshold/period; UI shows over-budget state clearly |

### Module 9: Savings Goals (`FR-10`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M4-T4` | Implement `goal_model.py`, `goal_validators.py`, `goal_service.py`, `goal_routes.py` | M2-T7, M4-T1 | `/savings-goals` CRUD + `POST /savings-goals/{id}/contributions` + completion/deadline notices | TC-12 passes; saved amount never negative; visual progress capped at 100% while preserving over-target amount |
| `M4-T5` | Build `goalService.js`, `GoalForm`, contribution modal, and `SavingsGoalsPage` | M4-T4 | Goal cards, progress bars, days remaining, contribution flow, completed/archived states | All states (loading/empty/error/populated) implemented and responsive |

---

## Phase 5 (M5 — Reporting, Profile/Settings, Quality & Testing, Weeks 4–5)
**Objective:** Complete reports & exports, user preferences, comprehensive automated tests, Postman suite, and security/accessibility/performance audits.

### Module 8: Reports & Exports (`FR-09`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M5-T1` | Implement `report_service.py` & `report_routes.py`: `/reports/summary`, `/reports/categories`, `/reports/export.csv` (+ `export.pdf` if approved) | M2-T8, M3-T1 | Aggregated period reports, properly escaped CSV with export caps (`413` over limit), optional PDF | TC-14 passes; CSV escapes commas/quotes/newlines; only authenticated user's filtered rows exported |
| `M5-T2` | Build `reportService.js` and `ReportsPage` (period type, custom dates, charts/tables, CSV/PDF download) | M5-T1 | Interactive Reports UI with download loading & error handling | Exported CSV matches on-screen totals and filters |

### Module 10: Profile & Settings (`FR-11`)
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M5-T3` | Implement `profile_routes.py` (`GET/PATCH /profile`) & user preference service | M2-T2 | Validated `full_name`, ISO 4217 `currency`, `timezone`, `theme`, `notification_preferences` | Changing currency never alters stored historical transaction amounts/currencies |
| `M5-T4` | Build `ProfilePage`, `SettingsPage`, and `ThemeContext` (light/dark/system) | M2-T4, M5-T3 | Profile form, currency/theme/notification controls, change-password form | Preferences persist across reloads; theme applies consistently |

### Quality, Testing & Hardening
| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M5-T5` | Complete backend unit, integration, and security test suite (`pytest`) | M5-T3 | Full coverage of TC-01..TC-15, SQL injection, IDOR, minor-unit math, indexes | All backend tests pass cleanly with zero skipped assertions |
| `M5-T6` | Complete frontend component/route tests & responsive/a11y audit (360/768/1440px, keyboard) | M5-T4 | Frontend tests + verified TC-16 across all 13 screens | Zero horizontal overflow, keyboard navigable, all states verified |
| `M5-T7` | Build & verify complete Postman collection + environment templates | M5-T5 | `postman/` collection & env files covering all 9 folders & negative/IDOR assertions | Automated Newman/Postman run passes all assertions |
| `M5-T8` | Performance benchmark check (seed test data up to 10k txns, check p95 < 700ms list / < 1.5s summary) | M5-T5 | Benchmark notes in `TESTING_PLAN.md` / `LEARNING_NOTES.md` | Index usage (`EXPLAIN QUERY PLAN`) verified; targets documented |

---

## Phase 6 (M6 — Production Deployment & Final Handover, Week 6)
**Objective:** Deploy Render backend (with persistent SQLite disk or documented persistence note) and Vercel frontend; verify production E2E & security; finalize docs, screenshots, and demo.

| Task ID | Task | Dependencies | Key Deliverables | Acceptance Criteria |
| :--- | :--- | :--- | :--- | :--- |
| `M6-T1` | Configure production SQLite persistent storage path, WAL mode, backup script, and indexes | M5-T8 | Persistent `DATABASE_PATH` & backup plan | Separate from dev DB; backup approach documented |
| `M6-T2` | Deploy Flask backend to Render (Gunicorn, `FLASK_DEBUG=false`, prod secrets, CORS origin, `/api/v1/health`) | M6-T1 | Live Render URL | `/api/v1/health` returns `200`; no secrets in logs |
| `M6-T3` | Deploy React frontend to Vercel (`VITE_API_BASE_URL`, SPA rewrite `vercel.json`) | M6-T2 | Live Vercel HTTPS URL | All routes reload cleanly; CORS preflight & auth work E2E |
| `M6-T4` | Run production smoke tests, capture UI screenshots, finalize `README.md`, tag release candidate | M6-T3 | Screenshots, updated `README.md`, release tag, demo walkthrough | All PRD §32 Acceptance Criteria & §34 Checklist items checked off |

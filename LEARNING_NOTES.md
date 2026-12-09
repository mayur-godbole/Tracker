# LEARNING_NOTES.md — Technical Concepts & Trainee Mentor Guide

This file is a living technical reference updated after each milestone. Every concept listed here directly supports implementing the Personal Expense Tracker PRD safely and cleanly.

---

## 1. Financial Precision: Why Integer Minor Units (`amount_minor`)?
- **Problem:** Binary floating-point numbers (`float` in Python, `number` in JS) cannot represent base-10 fractions like `0.1` or `0.2` exactly (`0.1 + 0.2 === 0.30000000000000004`). Over hundreds of transactions, rounding drift breaks reconciliation.
- **PRD Rule:** Store every monetary value in MongoDB as a 64-bit integer of minor units (`amount_minor`, e.g., `245000` paise for `₹2,450.00`).
- **Implementation Pattern:**
  - Accept decimal strings (or validated numeric inputs) in JSON like `"2450.00"`.
  - Parse in Python using `decimal.Decimal` (never `float()`), reject `NaN`/`Infinity`, check that decimal places do not exceed the currency's minor-unit precision (typically 2, or 0 for currencies like `JPY`), and multiply by `10 ** precision` to produce `int`.
  - Format back to string/display only at the API serializer or UI presentation boundary.

## 2. Flask Application Factory & Layered Separation
- **Why `create_app()` instead of global `app = Flask(__name__)`?**
  - Allows spinning up isolated app instances for `development`, `testing`, and `production` configs without circular imports.
- **Layer responsibilities:**
  - `routes/` -> HTTP routing + `@jwt_required()` + calling controller.
  - `controllers/` -> Request parsing + calling service + formatting HTTP envelope (`200`, `201`, `204`, `422`).
  - `services/` -> Business logic, cross-document ownership validation, calculations, notifications.
  - `models/` -> PyMongo collection queries, projections, ObjectId conversion.
  - `validators/` -> Input validation before data reaches services.

## 3. SQLite3 Relational Integrity & Ownership Isolation (IDOR Prevention)
- **Foreign Keys Must Be Enabled Explicitly in SQLite:** SQLite disables foreign key enforcement by default on each connection unless you run `PRAGMA foreign_keys = ON;`. Always enable it in `db.py` when opening a connection, alongside `PRAGMA journal_mode = WAL;` for better read/write concurrency.
- **Service-Layer Ownership Checks Still Matter:** Foreign keys guarantee `category_id` exists in `categories`, NOT that it belongs to `owner_id` or matches `type`. Before saving a transaction or budget, query `SELECT id, type, is_archived FROM categories WHERE id = ? AND owner_id = ?`.
- **Preventing IDOR (Insecure Direct Object Reference):**
  - Never query by `id` alone (`WHERE id = ?`) and check `owner_id` later, or skip the check.
  - Always include `owner_id` in the query (`WHERE id = ? AND owner_id = ?`), and return `404` whether the row doesn't exist or belongs to someone else.

## 4. Safe Parameterized SQL & SQL Injection Prevention
- **Threat:** String concatenation or f-strings in SQL (`f"WHERE title LIKE '%{q}%'"`) allows attackers to alter SQL structure or exfiltrate other users' rows.
- **Defense:**
  - Always pass values via `?` placeholders (`conn.execute("SELECT ... WHERE owner_id = ?", (user_id,))`).
  - Escape `LIKE` wildcards (`%`, `_`, `\`) and use `LIKE ? ESCAPE '\'` for search filters.
  - Validate `sort_by` and `sort_order` against an explicit Python allowlist dict (`{"date": "date", "amount": "amount_minor", "title": "title", "created_at": "created_at"}`)—SQL parameters cannot bind column names or `ASC`/`DESC`.

## 5. Stable Server-Side Pagination
- **Why add `id` as a secondary sort key?**
  - If two transactions share the same `date` (e.g., `2026-12-03`), sorting only by `ORDER BY date DESC` is non-deterministic across `LIMIT/OFFSET` pages, causing skipped or duplicated rows.
  - Sorting by `ORDER BY date DESC, id DESC` guarantees deterministic pagination and leverages the composite index `idx_tx_owner_date_id (owner_id, date DESC, id DESC)`.

## 6. Password Security & JWT Lifecycle
- **Werkzeug Hashing:** `generate_password_hash` automatically generates a cryptographic salt and uses `scrypt` (or configured modern algorithm). `check_password_hash` performs constant-time comparison.
- **JWT Identity:** Store only the immutable user ID string (`str(user["_id"])`) as JWT identity (`sub`). Never embed sensitive secrets in JWT claims (JWT payloads are base64-encoded, not encrypted).
- **Reset Tokens:** Generate high-entropy random tokens (`secrets.token_urlsafe(32)`), store only a cryptographic hash (`SHA-256`) in the DB with `expires_at` and `used_at`, and invalidate on first use.

## 7. React Architecture, API Client & Async States
- **Central API Client:** Centralizing `Authorization: Bearer ...` injection and `401` handling in `src/services/apiClient.js` prevents duplicated fetch boilerplate and auth bugs across 13 pages.
- **Four Mandatory UI States:** Every data screen must render cleanly for:
  1. **Loading** (skeleton or spinner, disabled submit button to avoid double writes)
  2. **Empty** (helpful explanation + primary CTA)
  3. **Error** (safe message + retry action)
  4. **Populated / Success** (data + confirmation toast/banner after mutations)
- **Accessibility & Charts:** Never convey meaning with color alone. Pair green/red with `+`/`-` signs, icons, or status badges (`Over budget`), and give every Recharts chart a title, tooltip/legend, and accessible summary/table alternative.

---

## Session Learning Log
*(To be appended after completing each implementation task in Steps 5–8)*
- **2026-12-04 (Setup):** Inspected existing Vite/React + `uv`/Flask starter repo; documented architectural boundaries, minor-unit arithmetic rules, IDOR protections, and open PRD gaps before writing feature code.
- **2026-12-04 (Phase 0 — Workspace Transition & Conventions):** Relocated React/Vite into `frontend/`, removed demo UI/routes, standardized `budget_scope` partial unique index for optional `category_id`, `name_normalized` for case-insensitive category uniqueness, `tokenBlocklist` + `passwordResets` TTL collections, `sessionStorage` JWT persistence tradeoff, and installed `pymongo`, `flask-jwt-extended`, `flask-limiter`, `reportlab`, `gunicorn`, `pytest`, Tailwind v4, React Router, Recharts, Lucide, and Vitest.
- **2026-12-04 (SQLite3 Override + M1-T1):** Migrated docs/schemas/rules to Python `sqlite3` (`WAL` + `PRAGMA foreign_keys = ON`, parameterized `?` SQL, `goal_contributions` child table), removed `pymongo`, configured local `.env` files, and implemented `settings.py` (with `validate_config` production secret/CORS checks), `extensions.py`, `utils/response.py`, and `errors.py` (`AppError` hierarchy + safe `500` masking). Verified with 4 `pytest` unit tests.
- **2026-12-04 (M1-T2 — App Factory, SQLite Lifecycle & Health Check):** Implemented `db.py` (request-scoped `g.db` + `teardown_appcontext`, `PRAGMA foreign_keys = ON`, `WAL` mode, `ping_db`), `request_id` correlation middleware, `GET /api/v1/health` (`200`/`503` without path/secret leakage), `create_app()` with strict CORS allowlist, and `run.py` (retiring temporary `app.py`). Verified with 9/9 passing `pytest` tests.
- **2026-12-04 (M1-T3 — Relational Schema, Constraints & Indexes):** Created `backend/app/schema.sql` with all 9 SQLite tables, `CHECK` constraints, `ON DELETE RESTRICT`/`CASCADE` FKs, partial unique indexes (`idx_budgets_active_scope`, `idx_notif_dedup`), and `@with_appcontext` `flask init-db` CLI command (`init_db()` runs idempotently inside `init_app_db()`). Verified with 13/13 passing `pytest` tests and live dev DB inspection.
- **2026-12-04 (M1-T4 — Tailwind v4 Shell, Common Primitives & Routing):** Configured Tailwind v4 `@theme` design tokens, built accessible common primitives (`Button`, `Input`, `Modal`, `Loader`, `EmptyState`, `ErrorState`), responsive `AppShell` (`Sidebar`, `MobileNav`, `Header`) with `min-w-0` + `overflow-x-hidden` overflow protection, and `AppRouter` across all public/workspace/404 routes. Verified with `oxlint` (0 warnings/errors), Vitest (`6/6` tests passing), and `vite build`.
- **2026-12-04 (M1-T5 — Centralized `apiClient` & Milestone 1 Complete):** Implemented `apiClient.js` (`ApiError`, query serialization, `204` handling, decoupled `setTokenProvider`/`setUnauthorizedHandler` with `/auth/login` loop guard), `systemService.checkHealth()`, and an accessible `Header` connectivity badge (`API Connected` / `API Offline`). Verified with `10/10` Vitest tests, `oxlint`, `vite build`, and `13/13` backend `pytest` tests.
- **2026-12-07 (M2-T1 — User Repository, Auth Validators & Password Hashing):** Implemented `utc_now_iso()`, Werkzeug `hash_password()`/`verify_password()` + SHA-256 `hash_token()`, `user_model.py` (`serialize_user()` excluding `password_hash`, parameterized SQL, `IntegrityError` -> `409 ConflictError`, `token_valid_after` bump on password update), and `auth_validators.py` (email normalization, 10–128 char strong password rules, structured field error envelopes). Verified with `20/20` passing `pytest` tests.
- **2026-12-07 (M2-T2 — Core Auth Routes, JWT Blocklist & Starter Category Seeding):** Implemented `token_blocklist_model.py`, `jwt_callbacks.py` (`token_in_blocklist_loader` checking both `jti` blocklist and sub-second `auth_ts` vs `token_valid_after`, plus standard `401` JSON envelopes), `seed_default_categories()` on registration, `auth_service.py`, `auth_controller.py`, and `auth_routes.py` (`/register`, `/login`, `/logout`, `/me`). Verified `TC-01`–`TC-04` and `TC-15` with `24/24` passing `pytest` tests.
- **2026-12-07 (M2-T3 to M2-T10 — Milestone 2 Complete):** Implemented `password_reset_model.py` + rate-limited `/forgot-password`, `/reset-password`, `/change-password`; `category_model/service/routes` (`409` delete guard, archival, case-insensitive uniqueness); `money.py` (`Decimal` -> exact minor units rejecting excess precision/NaN/Infinity/<=0), `date_utils.py`, and `transaction_model/service/routes` (`/transactions`, `/income`, `/expenses` with `LIKE` wildcard escaping, `owner_id` scoping, and `, id` pagination tiebreak); plus frontend `AuthContext`, `ProtectedRoute`, 4 auth pages, `CategoriesPage`, `TransactionLedgerView`, `TransactionsPage`, `IncomePage`, `ExpensesPage`, and keyed modal forms (`key={formKey}`) eliminating `set-state-in-effect` warnings. Verified with `44/44` backend `pytest` tests, `14/14` frontend Vitest tests, `oxlint` (`0` warnings/errors), and `vite build`.
- **2026-12-07 (M3-T1 — Dashboard SQL Aggregations & Reconciliation):** Implemented `dashboard_validators.py`, `dashboard_model.py` (`SUM(CASE WHEN ...)`, `substr(date, 1, 7)` / daily grouping, `GROUP BY` category breakdown), `dashboard_service.py` (equal-span previous-period comparison, `Decimal` `savings_rate` returning `None` when income is `0`), `dashboard_controller.py`, and `dashboard_routes.py` (`/dashboard/summary`, `/trends`, `/category-breakdown`). Verified reconciliation, negative net savings, and cross-user isolation with `47/47` passing `pytest` tests.
- **2026-12-07 (M3-T2 — Frontend `dashboardService`, KPI Cards & Accessible Recharts):** Implemented `dashboardService.js` (with `AbortController` `signal` forwarding via `apiClient`), `SummaryKpiGrid.jsx` (4 responsive KPI cards, `N/A` zero-income savings rate, signed comparison badges), `IncomeExpenseChart.jsx` (Recharts `BarChart` + interactive Chart/Table toggle and `sr-only` accessible table), and `CategoryPieChart.jsx` (Recharts donut chart + category breakdown list with icons, counts, and percentages). Verified with `17/17` passing Vitest tests (with `ResizeObserver` test setup), `oxlint` (`0` warnings/errors), and `vite build`.
- **2026-12-07 (M3-T3 — `DashboardPage` Assembly & Milestone 3 Complete):** Built `DashboardPage.jsx` with period presets (`This Month`, `Last Month`, `Last 90 Days`, `This Year`, and validated `Custom` date range), parallel `AbortController`-guarded summary/trends/breakdown fetches, `SummaryKpiGrid`, `IncomeExpenseChart`, `CategoryPieChart`, first-time empty onboarding CTA, recent 5 transactions list, and Milestone 4 budget summary hook, and wired `/dashboard` in `router.jsx`. Verified with `19/19` passing Vitest tests across 7 files, `oxlint` (`0` warnings/errors), and `vite build`.
- **2026-12-07 (M4-T1 — Backend Notifications & Deduplicated Alert Storage):** Implemented `notification_validators.py`, `notification_model.py` (`INSERT OR IGNORE` backed by `idx_notif_dedup`, `owner_id`-scoped pagination & unread count, idempotent `mark_read`, `mark_all_read`), `notification_service.py` (`create_system_notification` helper for budgets/goals), `notification_controller.py`, and `notification_routes.py` (`/api/v1/notifications`, `PATCH /<id>/read`, `POST /read-all`). Verified deduplication, unread filtering, idempotency, and cross-user IDOR `404` isolation with `49/49` passing `pytest` tests.
- **2026-12-08 (M4-T2 — Backend Budgets CRUD, Utilisation Math & Threshold Alerts):** Implemented `budget_validators.py`, `budget_model.py` (`budget_scope` `'overall'` vs `str(category_id)` backed by `idx_budgets_active_scope` raising `409` on duplicate active scope, date-bounded `SUM(amount_minor)` spend query), `budget_service.py` (`_enrich_budget` with `Decimal` `utilisation`, signed `remaining`, `is_over_budget`, and `evaluate_budget_thresholds` / `evaluate_budgets_for_transaction` creating deduplicated `budget:<id>:<month>:<threshold>` alerts), `budget_controller.py`, and `budget_routes.py` (`/api/v1/budgets`). Verified `TC-10` (80% alert once), `TC-11` (115% overrun / `-1500.00` remaining), `409` duplicate conflict, archive-then-recreate, and IDOR `404` with `51/51` passing `pytest` tests.
- **2026-12-08 (M4-T3 — Transaction-to-Budget Alert Hooks, `BudgetsPage` & `NotificationBell`):** Hooked `budget_service.evaluate_budgets_for_transaction` into transaction create/update/delete in `transaction_service.py`; built `notificationService.js`, `budgetService.js`, `NotificationBell.jsx` (unread badge, dropdown drawer, mark-one/mark-all read, custom event sync), `BudgetForm.jsx`, `BudgetsPage.jsx` (month/archived filters, progress bars, non-color-only `Over Budget` / `Near Limit` / `On Track` badges), and `DashboardBudgetWidget.jsx` on `DashboardPage`. Verified with `52/52` pytest, `21/21` Vitest, `oxlint` (`0` warnings/errors), and `vite build`.
- **2026-12-09 (M4-T4 & M4-T5 — Savings Goals, Contributions & Milestone 4 Complete):** Implemented `goal_validators.py`, `goal_model.py` (atomic `with conn:` contribution insert + `saved_amount_minor`/`status` update), `goal_service.py` (`TC-12` progress capped at `100%` while preserving `over_target`, `422` withdrawal overdraft guard, deduplicated `goal_completed` and `goal_due` alerts), `goal_controller.py`, and `goal_routes.py` (`/api/v1/savings-goals`); plus frontend `goalService.js`, `GoalForm.jsx`, `GoalContributionModal.jsx`, and `SavingsGoalsPage.jsx` wired into `router.jsx`. Verified with `53/53` pytest, `22/22` Vitest, `oxlint` (`0` warnings/errors), and `vite build`.
- **2026-12-09 (M5-T1 — Backend Reports, CSV Escaping & PDF Export):** Implemented `report_validators.py` (366-day export span cap -> `413`), `report_model.py` (`owner_id`-scoped export count and deterministic transaction fetch), `report_service.py` (reconciled summary/category reports reusing `dashboard_service`, `10,000`-row cap -> `413`, RFC-4180 `csv.writer` with formula-injection neutralization and reconciled footer totals, and in-memory `reportlab` PDF generation), `report_controller.py`, and `report_routes.py` (`/api/v1/reports/*`). Verified `TC-14`, `413` caps, `%PDF-` output, and cross-user isolation with `55/55` passing `pytest` tests.

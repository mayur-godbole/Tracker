# PROJECT_ARCHITECTURE.md — System Architecture & Component Relationships

## 1. High-Level System Architecture
```text
+-------------------------------------------------------------------+
|  Client Browser (Desktop 1440px / Tablet 768px / Mobile 360px)    |
|  React 19 SPA + Tailwind CSS + Recharts (Hosted on Vercel)        |
|   - Public Routes: /login, /register, /forgot-password,           |
|                    /reset-password                                |
|   - Protected Routes: /dashboard, /transactions, /income,         |
|     /expenses, /categories, /budgets, /reports, /savings-goals,   |
|     /profile, /settings                                           |
+---------------------------------+---------------------------------+
                                  |
                                  | HTTPS / JSON REST (/api/v1/*)
                                  | Authorization: Bearer <access_token>
                                  v
+-------------------------------------------------------------------+
|  Python Flask REST API (Hosted on Render via Gunicorn)            |
|   1. Middleware: Request ID, CORS (strict origin), Rate Limit     |
|   2. Routes (Blueprints): URL mapping + @jwt_required()           |
|   3. Validators: Schema, type, date, minor-unit, integer ID checks|
|   4. Controllers: Orchestration + standard envelope mapping       |
|   5. Services: Business rules, ownership checks, aggregations     |
|   6. Models/Repositories: Parameterized sqlite3 SQL + owner_id    |
+---------------------------------+---------------------------------+
                                  |
                                  | Python sqlite3 (WAL + FK ON)
                                  v
+-------------------------------------------------------------------+
|  SQLite3 Database (User-approved override replacing MongoDB)      |
|   Tables: users, categories, transactions, budgets,               |
|           savings_goals, goal_contributions, notifications,       |
|           password_resets, token_blocklist                        |
+-------------------------------------------------------------------+
```

---

## 2. Backend Architecture (`backend/`)
### Target Folder Layout
```text
backend/
├── app/
│   ├── __init__.py          # create_app(), extension init, db teardown, blueprints
│   ├── db.py                # sqlite3 connection helper, PRAGMA setup, init_db()
│   ├── schema.sql           # Relational tables, CHECK constraints, foreign keys & indexes
│   ├── extensions.py        # Flask-JWT-Extended, CORS, Flask-Limiter
│   ├── errors.py            # Custom domain exceptions & global JSON error handlers
│   ├── config/
│   │   ├── __init__.py
│   │   └── settings.py      # Dev, Test, Prod configs loaded from environment variables
│   ├── middleware/          # Request correlation IDs, JWT callbacks, rate-limit helpers
│   ├── validators/          # Auth, transaction, category, budget, goal, profile validators
│   ├── routes/              # Thin Flask Blueprints (/api/v1/*)
│   ├── controllers/         # Input extraction -> service call -> envelope response
│   ├── services/            # Pure business logic & cross-table coordination
│   ├── models/              # Parameterized sqlite3 SQL repositories
│   └── utils/               # Response envelope, Decimal/minor-unit math, ISO dates, ID parsing
├── instance/                # Local dev SQLite .db file (gitignored)
├── tests/
│   ├── unit/
│   ├── integration/
│   └── conftest.py
├── pyproject.toml           # uv dependency manifest
├── uv.lock                  # uv lockfile
├── requirements.txt         # Exported for Render compatibility
├── run.py                   # Entrypoint for local dev & WSGI
└── .env.example             # Safe environment template
```

### Backend Request Lifecycle
1. **CORS & Middleware:** Assigns a correlation `request_id`; verifies origin against `FRONTEND_ORIGIN`.
2. **Blueprint Route (`routes/`):** Matches `/api/v1/...`; enforces `@jwt_required()` on all private endpoints.
3. **Validator (`validators/`):** Rejects malformed JSON (`400`), missing fields (`400`), or business-rule format errors (`422`, e.g., negative amount, `start_date > end_date`).
4. **Controller (`controllers/`):** Passes validated DTO + `current_user_id` (from `get_jwt_identity()`) to the service.
5. **Service (`services/`):**
   - Verifies foreign references (`category_id` owned by user & compatible type).
   - Executes integer minor-unit calculations (`Decimal` -> `int`).
   - Triggers side effects cleanly inside SQLite transactions (e.g., evaluating budget thresholds after expense writes and creating deduped `notifications`).
6. **Repository (`models/`):** Executes parameterized `sqlite3` queries (`?` placeholders) with explicit `WHERE owner_id = ?` scoping.
7. **Response Builder (`utils/`):** Wraps output in `{ success, message, data, meta }`.

---

## 3. Frontend Architecture (`frontend/src/`)
### Target Structure (PRD §20)
```text
frontend/
├── public/
├── src/
│   ├── app/                 # App.jsx, router.jsx, providers.jsx
│   ├── assets/
│   ├── components/
│   │   ├── common/          # Button, Input, Select, Modal, Toast, Loader, EmptyState, ErrorState
│   │   ├── layout/          # AppShell, Sidebar, Header, MobileNav, NotificationBell
│   │   ├── forms/           # TransactionForm, CategoryForm, BudgetForm, GoalForm
│   │   ├── charts/          # IncomeExpenseChart, CategoryPieChart (Recharts + accessible summary)
│   │   └── data/            # DataTable, Pagination, FilterBar, ConfirmDialog
│   ├── context/             # AuthContext, ThemeContext / PreferencesContext
│   ├── features/            # Feature-specific hooks & subcomponents
│   ├── hooks/               # useDebounce, useAsync, usePagination, etc.
│   ├── pages/
│   │   ├── auth/            # LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage
│   │   ├── DashboardPage.jsx
│   │   ├── TransactionsPage.jsx
│   │   ├── IncomePage.jsx
│   │   ├── ExpensesPage.jsx
│   │   ├── CategoriesPage.jsx
│   │   ├── BudgetsPage.jsx
│   │   ├── ReportsPage.jsx
│   │   ├── SavingsGoalsPage.jsx
│   │   ├── ProfilePage.jsx
│   │   ├── SettingsPage.jsx
│   │   └── NotFoundPage.jsx
│   ├── services/            # apiClient.js + domain service modules
│   ├── styles/              # Tailwind CSS entry & design tokens
│   ├── utils/               # Money formatter, ISO date helpers, CSV/download helpers
│   └── validations/         # Client-side form validation helpers (mirrored on server)
├── .env.example
├── package.json
└── vite.config.js
```

### Frontend Integration & Data Flow
1. **Central `apiClient.js`:**
   - Uses `VITE_API_BASE_URL` (or `/api/v1` via Vite proxy in dev).
   - Attaches `Authorization: Bearer <token>`.
   - Parses standard `{ success, message, data, errors, meta }` envelopes.
   - Intercepts `401` on protected calls -> clears auth state and redirects to `/login` (skipping redirect loop if already on `/auth/login`).
2. **Shared Service Modules:** `authService.js`, `dashboardService.js`, `transactionService.js`, `categoryService.js`, `budgetService.js`, `reportService.js`, `goalService.js`, `profileService.js`, `notificationService.js`.
3. **Server-Authoritative Aggregates:** Dashboard cards, charts, budget spent/utilisation, and report totals are computed by Flask MongoDB aggregation pipelines—never by downloading all raw transactions to the browser.

---

## 4. Cross-Module Relationships
- **Transactions <-> Categories:** Every transaction references a user-owned `category_id` matching its `type` (`income` or `expense`). Deleting a referenced category returns `409`; users archive via `is_archived: true`.
- **Transactions -> Dashboard & Reports:** Both read from the same `transactions` collection via shared aggregation logic so totals reconcile identically.
- **Transactions -> Budgets -> Notifications:** Creating, updating, or deleting an expense transaction triggers budget recalculation for that `(owner_id, month, category_id)` and `(owner_id, month, null)` overall budget, generating deduped `budget_threshold` notifications when configured thresholds (e.g., 80%, 100%) are crossed.
- **Savings Goals -> Notifications:** Completing a goal or approaching target date generates goal notifications when `notification_preferences.in_app` is enabled.

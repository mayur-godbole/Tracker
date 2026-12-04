# PROJECT_RULES.md — Mandatory Development Rules & Standards

These rules govern every line of code, documentation, and workflow step for the **Personal Expense Tracker Application**.

---

## 1. Technology Stack Enforcement
1. **Use ONLY the approved stack (including the user-approved SQLite3 override on 2026-12-04):**
   - Frontend: React.js, Tailwind CSS, Recharts.
   - Backend: Python Flask (`create_app`, Blueprints), built-in `sqlite3` (explicit parameterized SQL), Flask-JWT-Extended, Werkzeug.
   - Database: SQLite3 (`WAL` mode, `PRAGMA foreign_keys = ON`).
   - Testing/Hosting: pytest, Postman, Git/GitHub, Render (requires persistent disk for SQLite), Vercel.
2. **No unauthorized substitutions:** Never replace Flask with FastAPI/Django/Express, or introduce an ORM instead of explicit parameterized `sqlite3` SQL.
3. **Supporting packages require approval:** Any additional dependency (e.g., `react-router-dom`, `lucide-react`, `Flask-Limiter`, `reportlab`, `gunicorn`, `python-dotenv`) must be minimal, documented in `OPEN_QUESTIONS.md` / `PROJECT_CONTEXT.md`, and approved before adoption.

---

## 2. Senior Developer Teaching Workflow (Mandatory per Task)
For every implementation task, follow all 9 steps in order:
1. **Explain:** State what needs to be built and why it fits the PRD.
2. **Teach:** Explain the technical concepts, patterns, libraries, and pitfalls relevant to the task.
3. **Plan:** List exact files to create or modify and confirm dependencies are complete.
4. **Implement:** Write clean, modular, production-grade code in small logical increments.
5. **Explain the Code:** Walk through key functions, API contracts, components, and data flow.
6. **Test:** Run unit, API/integration, lint, and build checks and report real observed output.
7. **Review:** Audit against security, performance, error handling, responsiveness, and PRD compliance.
8. **Update Progress:** Update `PROJECT_PROGRESS.md` and `LEARNING_NOTES.md`.
9. **Continue:** Advance to the next task ONLY when all acceptance criteria and Definition of Done checks pass.

---

## 3. Architecture & Separation of Concerns
### Backend (`backend/app/`)
- **Routes (`routes/`):** Declare HTTP method, URL (`/api/v1/...`), `@jwt_required()`, and delegate immediately to controller/service. No business math or direct DB queries.
- **Controllers (`controllers/`):** Extract validated payloads, invoke services, map results to the standard API envelope and HTTP status codes.
- **Services (`services/`):** Own all business rules, financial minor-unit math, cross-table validation (e.g., verifying category ownership & type), and notification triggers. Must not rely on Flask `request` globals.
- **Models/Repositories (`models/`):** Encapsulate explicit parameterized `sqlite3` SQL queries, row mapping, and transactional helpers. Always enforce `owner_id` scoping.
- **Validators (`validators/`):** Explicitly validate types, lengths, enums, `YYYY-MM-DD`/`YYYY-MM` dates, decimal-to-minor-unit conversion, and positive integer ID format. Never coerce invalid financial input silently.
- **Middleware (`middleware/`) & Utils (`utils/`):** Request correlation IDs, rate-limiting hooks, JWT callbacks, response envelope helpers, date/money helpers. No credential logging.

### Frontend (`src/`)
- **API isolation:** All HTTP calls live in `src/services/` via a centralized `apiClient.js` (base URL from `VITE_API_BASE_URL` or dev proxy `/api`, Bearer token attachment, centralized `401` handling without login redirect loops, normalized errors). Components/pages must NEVER call `fetch`/`axios` directly with hardcoded URLs.
- **Components & Pages:** Functional components and hooks only. Keep page components focused on composition; move reusable UI into `components/common/`, `components/layout/`, `components/forms/`, `components/charts/`, `components/data/`.
- **State management:** Central `AuthContext` (and theme/preference context). Never show optimistic success on financial mutations before server confirmation.
- **UI states:** Every async screen/widget MUST handle **loading** (skeleton/spinner), **empty**, **error** (with retry), and **populated/success** states.

---

## 4. Security & Data Isolation Rules (Zero-Tolerance)
1. **Never trust client `owner_id` or `user_id`:** Always read `current_user_id` (integer user ID) from the verified JWT identity (`get_jwt_identity()`).
2. **Scope EVERY user query:** Every `SELECT`, `UPDATE`, `DELETE`, and aggregate query on user-owned tables MUST include `owner_id = ?` in the `WHERE` clause.
3. **Verify foreign references:** Before inserting/updating a transaction or budget, confirm `category_id` exists, belongs to `owner_id`, is not archived (for new writes), and matches the required `type` (`income` or `expense`).
4. **No IDOR leakage:** Missing resources and resources owned by another user MUST both return `404 Not Found`.
5. **Password security:** Hash with `werkzeug.security.generate_password_hash` and verify with `check_password_hash`. Never store, log, or return `password_hash`, plaintext passwords, JWTs, or reset tokens in production responses.
6. **SQL injection prevention:** Always use parameterized SQL (`?` placeholders) in `sqlite3`. Never interpolate user input into `SELECT`/`INSERT`/`UPDATE`/`DELETE`, `ORDER BY` (use an explicit allowlist dict), or `LIKE` patterns (escape `%` and `_` with `ESCAPE '\'`).
7. **Strict CORS:** Allowlist explicit `FRONTEND_ORIGIN` values; never use wildcard `*` with credentials.
8. **Secrets management:** Store `SECRET_KEY`, `JWT_SECRET_KEY`, and environment config exclusively in `.env` (gitignored) or platform environment variables. Commit `.env.example` only, and never commit `.db` database files.
9. **Safe rendering:** Never use `dangerouslySetInnerHTML` with user-supplied text.

---

## 5. Financial & Data Integrity Rules
1. **Integer minor units only:** Store `amount_minor` as 64-bit integer (`INTEGER`). Convert decimal input strings/numbers via Python `Decimal` (reject excess precision beyond the currency's minor units rather than silently rounding).
2. **Reconciliation:** Dashboard summary cards, Income/Expense pages, Budget `spent`, and Report totals MUST all query the shared transaction service/aggregations so numbers reconcile 100%.
3. **UTC timestamps & ISO dates:** Store `created_at` and `updated_at` in UTC ISO-8601 format; validate financial `date` as strict `YYYY-MM-DD` and `month` as `YYYY-MM`; verify `start_date <= end_date`.
4. **No duplicate writes:** Disable submit buttons while requests are in flight; enforce SQLite `UNIQUE` constraints and indexes (`users.email`, `categories.(owner_id, type, name_normalized)`, `budgets.(owner_id, month, budget_scope)`).

---

## 6. UI/UX, Accessibility & Responsiveness Rules
- **Breakpoints:** Test all screens at `360px` (mobile), `768px` (tablet), and `1440px` (desktop) with **zero horizontal page overflow**.
- **Accessibility:** Semantic HTML (`button`, `nav`, `main`, `label`), visible keyboard focus rings, logical tab order, explicit form labels + inline error text, adequate contrast, ~44px touch targets on mobile, and non-color-only indicators (pair green/red with icons/signs/text; give charts titles, legends, tooltips, and accessible summary/table data).
- **Destructive actions:** Always require user confirmation explaining the consequence before deleting transactions, categories, budgets, or goals.

---

## 7. Git, Preservation & Workspace Hygiene Rules
1. **Preserve existing working code:** Never delete or overwrite existing working files (`src/`, `backend/app.py`, etc.) without inspecting them and obtaining trainee/reviewer approval when retiring prototype code.
2. **Branching & commits:** Keep `main` stable; develop features on `feature/<module>` branches with small, imperative commits (`feat: ...`, `fix: ...`, `docs: ...`, `test: ...`).
3. **Clean repo:** Never commit `.env`, `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, database dumps, or secrets.
4. **No destructive commands without approval:** Always ask before `git reset --hard`, deleting files, dropping collections/databases, or pushing/modifying remote branches.
5. **Do not invent requirements:** Record ambiguities in `OPEN_QUESTIONS.md` and ask before implementing conflicting assumptions.

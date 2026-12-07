# OPEN_QUESTIONS.md — Resolved Decisions & Architectural Conventions

All Phase 0 questions have been resolved and approved on **2026-12-04**.

---

## 1. Repository Layout & Transition Decisions (Approved)
1. **Frontend Location (`frontend/`):** Relocate React + Vite into `frontend/` to match PRD §20 (`frontend/` + `backend/`).
2. **Prototype / Demo Removal:** Replace/remove the starter anime-themed demo UI (`Navbar.jsx`, `HeroSection.jsx`, `hero.png`, `App.css`) and prototype backend routes (`/api/arcs`, `/api/contact` in `backend/app.py`).
3. **Local Backend Port:** Keep port `5050` (`http://127.0.0.1:5050`), matching `frontend/vite.config.js` proxy and `FRONTEND_ORIGIN=http://localhost:5173`.

---

## 2. Approved Dependencies & Packaging
4. **Python Dependency Management:** Keep `backend/pyproject.toml` + `backend/uv.lock` for local development via `uv`, and maintain `backend/requirements.txt` (`uv export --format requirements-txt`) for Render compatibility.
5. **Supporting Backend Packages (Approved):**
   - `pymongo`, `flask-jwt-extended`, `python-dotenv`, `pytest`, `gunicorn`
   - `reportlab` for server-side PDF exports (`GET /api/v1/reports/export.pdf`)
   - `Flask-Limiter` for rate-limiting `/auth/login`, `/auth/forgot-password`, and `/auth/reset-password`
6. **Supporting Frontend Packages (Approved):**
   - `tailwindcss` + `@tailwindcss/vite`, `react-router-dom`, `recharts`, `lucide-react`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`

---

## 3. Domain, Security & Schema Conventions (Standardized)
7. **Budget Uniqueness Strategy:** Store `category_id: ObjectId | None` AND a normalized `budget_scope` string (`"overall"` when `category_id` is `None`, or `str(category_id)`). Enforce uniqueness with a partial unique index on `{ owner_id: 1, month: 1, budget_scope: 1 }` where `is_archived: false`.
8. **Case-Insensitive Category Uniqueness:** Store `name_normalized = name.strip().lower()` on `categories` and enforce unique index `{ owner_id: 1, type: 1, name_normalized: 1 }`.
9. **Password Policy, Reset Flow, Logout & JWT Storage:**
   - **Password policy:** `10–128` characters; must contain at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character.
   - **Password reset:** `secrets.token_urlsafe(32)` stored as `SHA-256` hash in `passwordResets` with `15`-minute expiry, single-use `used_at`, and prior unused tokens invalidated. Logged to server console only in `development` (`FLASK_ENV=development`); SMTP env hooks supported for production.
   - **Logout revocation:** Persistent `tokenBlocklist` collection storing revoked JWT `jti` + `expires_at` (with MongoDB TTL index) checked via `Flask-JWT-Extended` blocklist loader; password change/reset updates `users.token_valid_after` to invalidate prior sessions.
   - **Client JWT storage:** Stored in React `AuthContext` memory with `sessionStorage` persistence for page reloads (XSS tradeoff documented in `LEARNING_NOTES.md`; cleared immediately on logout or `401`).
10. **Validation Bounds, Enums, Currencies & Starter Categories:**
    - **Max amount:** `999,999,999.99` (`99_999_999_999` minor units for 2-decimal currencies).
    - **Allowed `payment_method` values:** `cash`, `card`, `upi`, `bank_transfer`, `wallet`, `other`.
    - **Allowlisted category `icon` identifiers (`lucide-react`):** `wallet`, `briefcase`, `laptop`, `trending-up`, `gift`, `shopping-basket`, `utensils`, `car`, `home`, `zap`, `heart-pulse`, `film`, `shopping-bag`, `book-open`, `plane`, `repeat`, `tag`, `piggy-bank`.
    - **Supported ISO 4217 currencies & minor digits:** `INR` (2), `USD` (2), `EUR` (2), `GBP` (2), `CAD` (2), `AUD` (2), `SGD` (2), `AED` (2), `JPY` (0). Default: `INR`.
    - **Starter categories:** Seed a small user-owned starter set on registration (Income: `Salary`, `Freelance`, `Other Income`; Expense: `Groceries`, `Dining`, `Transport`, `Utilities`, `Housing`, `Health`, `Entertainment`, `Shopping`).
11. **Savings Rate on Zero Income:** Return `null` when `income_minor == 0` (displayed as `N/A` in UI).
12. **Savings Goal Contributions & Withdrawals:** Embed a `contributions` audit array in `savingsGoals` (`{ id, type: "deposit" | "withdrawal", amount_minor, date, note, created_at }`). `POST /api/v1/savings-goals/{id}/contributions` defaults `type` to `"deposit"` and rejects withdrawals exceeding `saved_amount_minor` (`422`).
13. **Report Export Caps (`413`):** Maximum date span of `366` days and maximum `10,000` rows per CSV/PDF export.
14. **Database Engine Override (`SQLite3` replacing `MongoDB Atlas + PyMongo` — User-Approved 2026-12-04):**
    - *Deviation Approved:* User explicitly approved overriding PRD §6 (`MongoDB/PyMongo`) to use Python's built-in `sqlite3` module with explicit parameterized SQL (`?` placeholders, no ORM), `PRAGMA foreign_keys = ON`, `WAL` journal mode, and integer primary keys (`INTEGER PRIMARY KEY AUTOINCREMENT`).
    - *Local Dev / Test Config:* `DATABASE_PATH=instance/expense_tracker_dev.db` (and temporary/per-test SQLite DBs for `pytest`).
    - *Production Caveat (Render):* Render's free web service filesystem is ephemeral; deploying SQLite3 in production requires attaching a Render Persistent Disk (e.g., `/var/data/expense_tracker.db`) or keeping deployment to persistent-disk / local demo environments.

# TESTING_PLAN.md — Test Scenarios, Acceptance Criteria & Verification Strategy

Testing is mandatory for every feature before marking a task complete (not an optional final phase).

---

## 1. Test Layers & Coverage Targets
| Layer | Tooling | Scope |
| :--- | :--- | :--- |
| **Unit Tests** | `pytest` (`backend/tests/unit/`) | Money conversion (`Decimal` <-> `amount_minor`), date validation, pagination/sort allowlists, budget utilisation & overrun math, savings progress math, CSV escaping |
| **Integration / API Tests** | `pytest` + Flask test client + isolated temporary SQLite DB (`backend/tests/integration/`) | Route + controller + service + SQLite SQL round-trips, unique/FK constraints (`409`/`422`), ownership/IDOR (`404`), JWT expiry/missing (`401`), category reference checks |
| **API Regression Suite** | Postman (`postman/`) | 9 folders (Auth, Dashboard, Transactions, Categories, Budgets, Reports, Savings Goals, Profile, Notifications) with `base_url`, `access_token`, `user_a_id`, `user_b_id` variables and positive/negative/IDOR assertions |
| **Frontend Component & Route Tests** | `vitest` + `@testing-library/react` + `npm run lint` (`oxlint`) + `npm run build` | Protected routes, `401` redirect handling, form inline/server validation, loading/empty/error/populated states |
| **Security Tests** | `pytest` + Postman + manual audit | SQL injection payloads (`' OR 1=1--`, `LIKE` wildcards), cross-user IDOR across all resources & exports, strict CORS preflight, no secret/hash/stack-trace leakage, rate limiting |
| **Responsive & Accessibility Checks** | Browser DevTools + keyboard walkthrough | All 13 screens verified at `360px`, `768px`, `1440px` with zero horizontal page overflow, visible focus rings, form labels, and non-color-only status/chart meaning |
| **Performance Verification** | Seed script (10,000 transactions/user) + timing + `EXPLAIN QUERY PLAN` | Paginated list p95 `< 700 ms` and dashboard summary `< 1.5 s` in warm test environment; index scan confirmed |

---

## 2. Mandatory Practical Test Cases (PRD §24.1)
| ID | Test Case | Setup / Action | Expected Result |
| :--- | :--- | :--- | :--- |
| **TC-01** | Register with valid data | `POST /auth/register` with unique email & strong password | `201`; user stored with Werkzeug `password_hash`; no password returned |
| **TC-02** | Register duplicate email | Register same email with different casing (e.g., `Aarav@Example.com`) | `409`; no duplicate user created |
| **TC-03** | Login invalid password | `POST /auth/login` with existing email, wrong password | `401` generic error; no token issued |
| **TC-04** | Protected route without JWT | `GET /transactions` with no `Authorization` header | `401` |
| **TC-05** | Create expense | Valid amount (`"2450.00"`), user-owned expense category, valid date, JWT | `201`; `amount_minor=245000`; `owner_id` matches JWT identity |
| **TC-06** | Category type mismatch | Create `expense` transaction referencing an `income` category | `422`; no record inserted |
| **TC-07** | Cross-user IDOR | User A requests/updates/deletes User B's transaction/budget/goal/category | `404`; User B's record remains unchanged |
| **TC-08** | Pagination boundary | `GET /transactions?page_size=1000` | `400`/`422` (or capped per documented contract); no unbounded query |
| **TC-09** | Invalid filter date range | `GET /transactions?start_date=2026-12-31&end_date=2026-12-01` | `400`/`422`; no query executed |
| **TC-10** | Budget utilisation | Budget `10,000.00` (`1000000`), expenses `8,000.00` (`800000`) | `spent=8000.00`, `remaining=2000.00`, `utilisation=80%`; threshold alert created once |
| **TC-11** | Budget overrun | Budget `10,000.00`, expenses `11,500.00` | `remaining=-1500.00`, `utilisation=115%`, over-budget badge/state shown |
| **TC-12** | Savings goal progress | Target `50,000.00`, saved `12,500.00` | `progress=25%`, `remaining=37500.00` |
| **TC-13** | Delete referenced category | `DELETE /categories/{id}` when transactions reference it | `409`; transactions remain intact and readable |
| **TC-14** | CSV export | `GET /reports/export.csv` with date/type filters | Only current user's matching rows; commas/quotes/newlines properly escaped; totals reconcile |
| **TC-15** | Expired JWT | Request protected endpoint with expired token | `401`; React clears auth state and redirects to `/login` without loop |
| **TC-16** | Mobile layout (`360px`) | Open all 13 screens at `360px` width | Zero page-level horizontal overflow; no clipped controls; ~44px touch targets |

---

## 3. Acceptance Checklist Before Milestone Sign-Off
1. All new unit and integration tests pass (`pytest` with zero skipped assertions).
2. Frontend lint (`npm run lint`) and production build (`npm run build`) succeed with zero errors.
3. Postman test assertions pass for the milestone's endpoints (positive, negative, and User A vs User B isolation).
4. Manual check confirms loading, empty, error, and populated states plus responsive rendering (`360px`, `768px`, `1440px`).

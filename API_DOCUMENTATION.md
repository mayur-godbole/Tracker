# API_DOCUMENTATION.md — REST API Contract (`/api/v1`)

- **Base URL (Local Dev):** `http://127.0.0.1:5050/api/v1` (via Vite proxy `/api` -> `http://127.0.0.1:5050`, or `VITE_API_BASE_URL`)
- **Content-Type:** `application/json` (except `GET /reports/export.csv` -> `text/csv` and `GET /reports/export.pdf` -> `application/pdf`)
- **Authentication:** `Authorization: Bearer <access_token>` for all protected endpoints
- **ID Format:** Positive integer IDs serialized as integers (or stringified path IDs validated as positive integers; non-numeric or `<= 0` IDs return `404`)
- **Field Casing:** `snake_case`; Dates: ISO 8601 `YYYY-MM-DD`; Budget month: `YYYY-MM`

---

## 1. Standard Response Envelope

### Success (`200`, `201`)
```json
{
  "success": true,
  "message": "Transaction created.",
  "data": {},
  "meta": null
}
```
*(Paginated responses include `"meta": { "pagination": { "page": 1, "page_size": 20, "total_items": 1, "total_pages": 1 } }`.)*

### Delete (`204 No Content`)
Empty body.

### Error (`400`, `401`, `403`, `404`, `409`, `413`, `422`, `429`, `500`, `503`)
```json
{
  "success": false,
  "message": "Validation failed.",
  "errors": [
    {
      "field": "amount",
      "code": "must_be_positive",
      "message": "Amount must be greater than zero."
    }
  ],
  "data": null
}
```

---

## 2. Pagination, Filtering & Sorting Contract
- **Pagination:** `page` (default `1`, min `1`), `page_size` (default `20`, min `1`, max `100`). Negative values or `page_size > 100` must be rejected (`400`/`422`) or capped per documented rule (see `OPEN_QUESTIONS.md`).
- **Stable Sorting:** `sort_by` allowlist: `date`, `amount`, `title`, `created_at`. `sort_order`: `asc` | `desc`. Always append `id` as secondary tiebreaker (`ORDER BY <col> <dir>, id <dir>`).
- **Date Range:** `start_date` and `end_date` inclusive (`YYYY-MM-DD`); reject if `start_date > end_date`.
- **Search:** `search` matches approved text fields (`title`, `description`) with regex escaping and max length enforcement.

---

## 3. Endpoint Inventory (45 Endpoints)

### 3.1 Operational Health
| Action | Method | Path | Auth | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Health check | `GET` | `/health` | Public | `200` `{ "status": "ok" }` | `503` if DB unavailable |

### 3.2 Authentication (`/auth`)
| Action | Method | Path | Auth | Request Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Register | `POST` | `/auth/register` | Public | `full_name`, `email`, `password` | `201` safe `user` (no hash) | `400`, `409` |
| Login | `POST` | `/auth/login` | Public | `email`, `password` | `200` `access_token`, `token_type`, `expires_in`, `user` | `400`, `401` |
| Logout | `POST` | `/auth/logout` | JWT | Optional token/session identifier | `200` or `204` | `401` |
| Current user | `GET` | `/auth/me` | JWT | — | `200` safe user profile | `401` |
| Forgot password | `POST` | `/auth/forgot-password` | Public | `email` | `200` generic confirmation | `400`, `429` |
| Reset password | `POST` | `/auth/reset-password` | Public reset token | `token`, `new_password` | `200` confirmation | `400`, `401`, `422` |
| Change password | `POST` | `/auth/change-password` | JWT | `current_password`, `new_password` | `200` confirmation | `400`, `401`, `422` |

### 3.3 Dashboard (`/dashboard`)
| Action | Method | Path | Auth | Query Params | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Summary | `GET` | `/dashboard/summary` | JWT | `start_date`, `end_date` | `200` `currency`, `period`, `income`, `expenses`, `net_savings`, `savings_rate`, comparison | `400`, `401` |
| Trends | `GET` | `/dashboard/trends` | JWT | `period`, `year`, `month`, or `start_date`, `end_date` | `200` time-series points | `400`, `401` |
| Category breakdown | `GET` | `/dashboard/category-breakdown` | JWT | `start_date`, `end_date`, `type=expense` | `200` category totals | `400`, `401` |

### 3.4 Transactions, Income & Expenses (`/transactions`, `/income`, `/expenses`)
| Action | Method | Path | Auth | Params / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List transactions | `GET` | `/transactions` | JWT | `page`, `page_size`, `search`, `type`, `category_id`, `payment_method`, `start_date`, `end_date`, `sort_by`, `sort_order` | `200` `items` + `meta.pagination` | `400`, `401` |
| Create transaction | `POST` | `/transactions` | JWT | `title`, `amount`, `type`, `category_id`, `date`, `payment_method`, `description?` | `201` created transaction | `400`, `401`, `404`, `422` |
| Get transaction | `GET` | `/transactions/{id}` | JWT | Path `id` | `200` transaction | `401`, `404` |
| Update transaction | `PATCH` | `/transactions/{id}` | JWT | Editable fields (`title`, `amount`, `type`, `category_id`, `date`, `payment_method`, `description`) | `200` updated transaction | `400`, `401`, `404`, `422` |
| Delete transaction | `DELETE` | `/transactions/{id}` | JWT | Path `id` | `204` | `401`, `404` |
| List income | `GET` | `/income` | JWT | Same filters as `/transactions` | `200` income items & totals | `400`, `401` |
| Create income | `POST` | `/income` | JWT | `title`, `amount`, `category_id`, `date`, `payment_method`, `description?` | `201` transaction (`type="income"`) | `400`, `401`, `404`, `422` |
| List expenses | `GET` | `/expenses` | JWT | Same filters as `/transactions` | `200` expense items & totals | `400`, `401` |
| Create expense | `POST` | `/expenses` | JWT | `title`, `amount`, `category_id`, `date`, `payment_method`, `description?` | `201` transaction (`type="expense"`) | `400`, `401`, `404`, `422` |

### 3.5 Categories (`/categories`)
| Action | Method | Path | Auth | Params / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List categories | `GET` | `/categories` | JWT | `type?`, `include_archived?` | `200` category array | `400`, `401` |
| Create category | `POST` | `/categories` | JWT | `name`, `type`, `icon?`, `color?` | `201` category | `400`, `401`, `409`, `422` |
| Get category | `GET` | `/categories/{id}` | JWT | Path `id` | `200` category | `401`, `404` |
| Update category | `PATCH` | `/categories/{id}` | JWT | `name`, `icon`, `color`, `is_archived` | `200` category | `400`, `401`, `404`, `409`, `422` |
| Delete category | `DELETE` | `/categories/{id}` | JWT | Path `id` | `204` if unreferenced | `401`, `404`, `409` |

### 3.6 Budgets (`/budgets`)
| Action | Method | Path | Auth | Params / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List budgets | `GET` | `/budgets` | JWT | `month?`, `is_archived?` | `200` budgets with `spent`, `remaining`, `utilisation` | `400`, `401` |
| Create budget | `POST` | `/budgets` | JWT | `name`, `amount`, `month`, `category_id?`, `alert_thresholds?` | `201` budget | `400`, `401`, `404`, `409`, `422` |
| Get budget | `GET` | `/budgets/{id}` | JWT | Path `id` | `200` budget with utilisation | `401`, `404` |
| Update budget | `PATCH` | `/budgets/{id}` | JWT | `name`, `amount`, `alert_thresholds`, `is_archived` | `200` budget | `400`, `401`, `404`, `422` |
| Delete budget | `DELETE` | `/budgets/{id}` | JWT | Path `id` | `204` | `401`, `404` |

### 3.7 Reports (`/reports`)
| Action | Method | Path | Auth | Query Params | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Summary report | `GET` | `/reports/summary` | JWT | `period`, `start_date`, `end_date` | `200` totals & comparison | `400`, `401` |
| Category report | `GET` | `/reports/categories` | JWT | `start_date`, `end_date`, `type` | `200` category breakdown rows | `400`, `401` |
| Export CSV | `GET` | `/reports/export.csv` | JWT | `start_date`, `end_date`, `type?`, `category_id?` | `200` `text/csv` attachment | `400`, `401`, `413` |
| Export PDF | `GET` | `/reports/export.pdf` | JWT | `start_date`, `end_date`, `type?`, `category_id?` | `200` `application/pdf` attachment | `400`, `401`, `413`, `500` |

### 3.8 Savings Goals (`/savings-goals`)
| Action | Method | Path | Auth | Params / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List goals | `GET` | `/savings-goals` | JWT | `status?`, `page`, `page_size` | `200` goals + `meta.pagination` | `400`, `401` |
| Create goal | `POST` | `/savings-goals` | JWT | `title`, `target_amount`, `target_date`, `description?` | `201` goal | `400`, `401`, `422` |
| Get goal | `GET` | `/savings-goals/{id}` | JWT | Path `id` | `200` goal | `401`, `404` |
| Update goal | `PATCH` | `/savings-goals/{id}` | JWT | `title`, `target_amount`, `target_date`, `description`, `status` | `200` goal | `400`, `401`, `404`, `422` |
| Add contribution | `POST` | `/savings-goals/{id}/contributions` | JWT | `amount`, `type?` (`deposit`\|`withdrawal`, default `deposit`), `date?`, `note?` | `200` updated goal & progress | `400`, `401`, `404`, `422` |
| Delete goal | `DELETE` | `/savings-goals/{id}` | JWT | Path `id` | `204` | `401`, `404` |

### 3.9 Profile & Notifications (`/profile`, `/notifications`)
| Action | Method | Path | Auth | Params / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Get profile | `GET` | `/profile` | JWT | — | `200` safe user profile | `401` |
| Update profile | `PATCH` | `/profile` | JWT | `full_name`, `currency`, `timezone`, `theme`, `notification_preferences` | `200` updated profile | `400`, `401`, `422` |
| List notifications | `GET` | `/notifications` | JWT | `page`, `page_size`, `unread_only` | `200` notifications + pagination | `400`, `401` |
| Mark read | `PATCH` | `/notifications/{id}/read` | JWT | Path `id` | `200` updated notification | `401`, `404` |
| Mark all read | `POST` | `/notifications/read-all` | JWT | — | `200` `updated_count` | `401` |

---

## 4. Reference Payload Examples (from PRD §17.3)
- **Register (`POST /api/v1/auth/register`):** Request `{ "full_name", "email", "password" }` -> `201` `{ "success": true, "message": "Account created.", "data": { "user": { "id", "full_name", "email", "currency" } }, "meta": null }`.
- **Login (`POST /api/v1/auth/login`):** Request `{ "email", "password" }` -> `200` `{ "success": true, "message": "Login successful.", "data": { "access_token", "token_type": "Bearer", "expires_in": 3600, "user": { "id", "full_name" } }, "meta": null }`.
- **Create Transaction (`POST /api/v1/transactions`):** Request `{ "title", "amount": "2450.00", "type": "expense", "category_id", "date": "2026-12-03", "payment_method": "upi", "description" }` -> `201` returning normalized `amount` string, `currency`, embedded `{ id, name }` category summary.

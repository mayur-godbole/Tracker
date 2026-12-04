# DATABASE_SCHEMA.md — SQLite3 Relational Schema, Constraints & Indexes

> **Engine:** Python built-in `sqlite3` (User-approved override on 2026-12-04 replacing MongoDB/PyMongo).  
> **Connection Pragmas:** `PRAGMA foreign_keys = ON;`, `PRAGMA journal_mode = WAL;`, `PRAGMA busy_timeout = 5000;`  
> **Ownership Rule:** Every user-owned table stores `owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`, derived strictly from the verified JWT identity (`sub`).

---

## 1. Entity-Relationship Overview
- `users (1)` ── `(0..*) categories` (`owner_id`)
- `users (1)` ── `(0..*) transactions` (`owner_id`)
- `users (1)` ── `(0..*) budgets` (`owner_id`)
- `users (1)` ── `(0..*) savings_goals` (`owner_id`)
- `users (1)` ── `(0..*) notifications` (`owner_id`)
- `categories (1)` ── `(0..*) transactions` (`category_id`, `ON DELETE RESTRICT` + service check)
- `categories (1)` ── `(0..*) budgets` (`category_id`, nullable for overall monthly budget)
- `savings_goals (1)` ── `(0..*) goal_contributions` (`goal_id`, `ON DELETE CASCADE`)

---

## 2. SQLite Table Specifications

### 2.1 `users`
| Column | SQL Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Immutable user ID |
| `full_name` | `TEXT` | `NOT NULL` | Trimmed; 2–80 chars |
| `email` | `TEXT` | `NOT NULL UNIQUE` | Trimmed, lowercase, max 254 chars |
| `password_hash` | `TEXT` | `NOT NULL` | Werkzeug hash; never returned |
| `currency` | `TEXT` | `NOT NULL DEFAULT 'INR'` | Supported ISO 4217 code |
| `timezone` | `TEXT` | `NOT NULL DEFAULT 'UTC'` | Valid IANA timezone |
| `theme` | `TEXT` | `NOT NULL DEFAULT 'system' CHECK (theme IN ('light','dark','system'))` | UI theme |
| `notify_in_app` | `INTEGER` | `NOT NULL DEFAULT 1 CHECK (notify_in_app IN (0,1))` | Boolean `0`/`1` |
| `notify_email` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (notify_email IN (0,1))` | Boolean `0`/`1` |
| `token_valid_after` | `TEXT` | `NULL` | UTC ISO timestamp; tokens issued before this are invalid after password reset/change |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 timestamp |

### 2.2 `categories`
| Column | SQL Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Primary key |
| `owner_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner |
| `name` | `TEXT` | `NOT NULL` | Trimmed; 2–40 chars |
| `name_normalized` | `TEXT` | `NOT NULL` | `name.strip().lower()` |
| `type` | `TEXT` | `NOT NULL CHECK (type IN ('income','expense'))` | Category type |
| `icon` | `TEXT` | `NOT NULL DEFAULT 'tag'` | Allowlisted `lucide-react` icon key |
| `color` | `TEXT` | `NOT NULL DEFAULT '#64748B'` | Hex color `#RRGGBB` |
| `is_archived` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1))` | Archived categories cannot be used on new writes |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |

- **Unique Constraint:** `UNIQUE(owner_id, type, name_normalized)`

### 2.3 `transactions`
| Column | SQL Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Primary key |
| `owner_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner |
| `title` | `TEXT` | `NOT NULL` | 1–100 chars |
| `amount_minor` | `INTEGER` | `NOT NULL CHECK (amount_minor > 0)` | Positive minor units |
| `currency` | `TEXT` | `NOT NULL` | Snapshot ISO 4217 code |
| `type` | `TEXT` | `NOT NULL CHECK (type IN ('income','expense'))` | Must match `category.type` |
| `category_id` | `INTEGER` | `NOT NULL REFERENCES categories(id) ON DELETE RESTRICT` | Service verifies ownership & type |
| `date` | `TEXT` | `NOT NULL` | Strict ISO `YYYY-MM-DD` |
| `payment_method` | `TEXT` | `NOT NULL CHECK (payment_method IN ('cash','card','upi','bank_transfer','wallet','other'))` | Allowed enum |
| `description` | `TEXT` | `NOT NULL DEFAULT ''` | Max 500 chars |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |

### 2.4 `budgets`
| Column | SQL Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Primary key |
| `owner_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner |
| `name` | `TEXT` | `NOT NULL` | 1–80 chars |
| `amount_minor` | `INTEGER` | `NOT NULL CHECK (amount_minor > 0)` | Positive minor units |
| `currency` | `TEXT` | `NOT NULL` | User's chosen currency |
| `period` | `TEXT` | `NOT NULL DEFAULT 'monthly' CHECK (period = 'monthly')` | Monthly scope |
| `month` | `TEXT` | `NOT NULL` | `YYYY-MM` |
| `category_id` | `INTEGER` | `NULL REFERENCES categories(id) ON DELETE RESTRICT` | `NULL` = overall budget |
| `budget_scope` | `TEXT` | `NOT NULL` | `'overall'` or `str(category_id)` |
| `alert_thresholds` | `TEXT` | `NOT NULL DEFAULT '[80,100]'` | JSON array of unique ints `1..100` |
| `is_archived` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (is_archived IN (0,1))` | Archive flag |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |
| `updated_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |

- **Partial Unique Index:** `CREATE UNIQUE INDEX idx_budgets_active_scope ON budgets(owner_id, month, budget_scope) WHERE is_archived = 0;`

### 2.5 `savings_goals` & `goal_contributions`
- **`savings_goals`:** `id` (`PK`), `owner_id` (`FK -> users`), `title` (2–80), `target_amount_minor` (`> 0`), `saved_amount_minor` (`>= 0`), `currency`, `target_date` (`YYYY-MM-DD`), `description`, `status` (`active`|`completed`|`archived`), `created_at`, `updated_at`.
- **`goal_contributions`:** `id` (`PK`), `goal_id` (`FK -> savings_goals ON DELETE CASCADE`), `owner_id` (`FK -> users ON DELETE CASCADE`), `type` (`deposit`|`withdrawal`), `amount_minor` (`> 0`), `date` (`YYYY-MM-DD`), `note`, `created_at`.

### 2.6 `notifications`
| Column | SQL Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `INTEGER` | `PRIMARY KEY AUTOINCREMENT` | Primary key |
| `owner_id` | `INTEGER` | `NOT NULL REFERENCES users(id) ON DELETE CASCADE` | Owner |
| `type` | `TEXT` | `NOT NULL` | `budget_threshold` \| `goal_completed` \| `goal_due` |
| `title` | `TEXT` | `NOT NULL` | 1–100 chars |
| `message` | `TEXT` | `NOT NULL` | Max 300 chars; no secrets |
| `related_table` | `TEXT` | `NULL` | `budgets` \| `savings_goals` |
| `related_id` | `INTEGER` | `NULL` | Source row ID |
| `dedup_key` | `TEXT` | `NULL` | Prevents duplicate alerts per owner |
| `is_read` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (is_read IN (0,1))` | Read state |
| `created_at` | `TEXT` | `NOT NULL` | UTC ISO-8601 |

- **Partial Unique Index:** `CREATE UNIQUE INDEX idx_notifications_dedup ON notifications(owner_id, dedup_key) WHERE dedup_key IS NOT NULL;`

### 2.7 Supporting Auth Security Tables
- **`password_resets`:** `id` (`PK`), `owner_id` (`FK -> users ON DELETE CASCADE`), `token_hash` (`TEXT UNIQUE NOT NULL`), `expires_at` (`TEXT NOT NULL`), `used_at` (`TEXT NULL`), `created_at` (`TEXT NOT NULL`).
- **`token_blocklist`:** `id` (`PK`), `jti` (`TEXT UNIQUE NOT NULL`), `owner_id` (`INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE`), `expires_at` (`TEXT NOT NULL`), `created_at` (`TEXT NOT NULL`).

---

## 3. Required Indexes
```sql
CREATE INDEX IF NOT EXISTS idx_tx_owner_date_id ON transactions(owner_id, date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_tx_owner_type_date ON transactions(owner_id, type, date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_owner_cat_date ON transactions(owner_id, category_id, date DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_cat_owner_type_name ON categories(owner_id, type, name_normalized);
CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_active_scope ON budgets(owner_id, month, budget_scope) WHERE is_archived = 0;
CREATE INDEX IF NOT EXISTS idx_goals_owner_status_date ON savings_goals(owner_id, status, target_date);
CREATE INDEX IF NOT EXISTS idx_goal_contrib_goal_date ON goal_contributions(goal_id, date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_notif_owner_read_created ON notifications(owner_id, is_read, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_dedup ON notifications(owner_id, dedup_key) WHERE dedup_key IS NOT NULL;
```

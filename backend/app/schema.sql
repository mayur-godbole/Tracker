-- Personal Expense Tracker SQLite3 Schema
-- Requires PRAGMA foreign_keys = ON per connection.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
    notify_in_app INTEGER NOT NULL DEFAULT 1 CHECK (notify_in_app IN (0, 1)),
    notify_email INTEGER NOT NULL DEFAULT 0 CHECK (notify_email IN (0, 1)),
    token_valid_after TEXT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    name_normalized TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    icon TEXT NOT NULL DEFAULT 'tag',
    color TEXT NOT NULL DEFAULT '#64748B',
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    date TEXT NOT NULL,
    payment_method TEXT NOT NULL CHECK (
        payment_method IN ('cash', 'card', 'upi', 'bank_transfer', 'wallet', 'other')
    ),
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    currency TEXT NOT NULL,
    period TEXT NOT NULL DEFAULT 'monthly' CHECK (period = 'monthly'),
    month TEXT NOT NULL,
    category_id INTEGER NULL REFERENCES categories(id) ON DELETE RESTRICT,
    budget_scope TEXT NOT NULL,
    alert_thresholds TEXT NOT NULL DEFAULT '[80,100]',
    is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    target_amount_minor INTEGER NOT NULL CHECK (target_amount_minor > 0),
    saved_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (saved_amount_minor >= 0),
    currency TEXT NOT NULL,
    target_date TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_contributions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'deposit' CHECK (type IN ('deposit', 'withdrawal')),
    amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
    date TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('budget_threshold', 'goal_completed', 'goal_due')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    related_table TEXT NULL CHECK (related_table IN ('budgets', 'savings_goals') OR related_table IS NULL),
    related_id INTEGER NULL,
    dedup_key TEXT NULL,
    is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT NULL,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS token_blocklist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    jti TEXT NOT NULL UNIQUE,
    owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
);

-- Indexes (PRD §16.1 + finalized SQLite3 schema)
CREATE INDEX IF NOT EXISTS idx_tx_owner_date_id
    ON transactions(owner_id, date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_tx_owner_type_date
    ON transactions(owner_id, type, date DESC);
CREATE INDEX IF NOT EXISTS idx_tx_owner_cat_date
    ON transactions(owner_id, category_id, date DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_cat_owner_type_name
    ON categories(owner_id, type, name_normalized);

CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_active_scope
    ON budgets(owner_id, month, budget_scope)
    WHERE is_archived = 0;

CREATE INDEX IF NOT EXISTS idx_goals_owner_status_date
    ON savings_goals(owner_id, status, target_date);
CREATE INDEX IF NOT EXISTS idx_goal_contrib_goal_date
    ON goal_contributions(goal_id, date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_notif_owner_read_created
    ON notifications(owner_id, is_read, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notif_dedup
    ON notifications(owner_id, dedup_key)
    WHERE dedup_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_password_resets_expires
    ON password_resets(expires_at);
CREATE INDEX IF NOT EXISTS idx_token_blocklist_expires
    ON token_blocklist(expires_at);

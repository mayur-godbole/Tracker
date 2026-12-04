# GitHub Copilot Instructions — Personal Expense Tracker

When assisting in this repository, strictly follow:
- `PROJECT_CONTEXT.md` & `PROJECT_RULES.md`
- `PROJECT_ARCHITECTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`
- `IMPLEMENTATION_PLAN.md`, `PROJECT_PROGRESS.md`, `TESTING_PLAN.md`, `OPEN_QUESTIONS.md`

## Key Requirements
- **Stack:** React.js + Tailwind CSS + Recharts (`frontend/`); Python Flask + built-in `sqlite3` (user-approved override on 2026-12-04) + Flask-JWT-Extended + Werkzeug (`backend/`). Do not introduce unapproved frameworks or ORMs.
- **Mentoring Mode:** Follow the 9-step task cycle (Explain -> Teach -> Plan -> Implement -> Explain Code -> Test -> Review -> Update progress/learning notes -> Continue) and complete one task at a time from `IMPLEMENTATION_PLAN.md`.
- **Security:** Every user-owned query (`transactions`, `categories`, `budgets`, `savings_goals`, `notifications`) MUST filter by `owner_id = ?` derived from the verified JWT identity using parameterized SQL. Never expose `password_hash`, secrets, or stack traces.
- **Money & Dates:** Store money as integer minor units (`amount_minor` via `Decimal`), UTC timestamps, and ISO `YYYY-MM-DD` dates.
- **UI States:** Every screen requires loading, empty, error, and populated states, accessible labels/keyboard focus, and responsive layout (`360px`, `768px`, `1440px`).

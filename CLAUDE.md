# CLAUDE.md — Project Instructions for Claude Code

Follow the project documentation at the repository root before making any changes:
- `PROJECT_CONTEXT.md` (scope & approved stack with SQLite3 override)
- `PROJECT_RULES.md` (mandatory rules & 9-step mentoring workflow)
- `PROJECT_ARCHITECTURE.md` (layered Flask + React architecture)
- `IMPLEMENTATION_PLAN.md` & `PROJECT_PROGRESS.md` (task sequence & progress)
- `API_DOCUMENTATION.md` & `DATABASE_SCHEMA.md` (REST contract & SQLite schema/indexes)
- `TESTING_PLAN.md` & `OPEN_QUESTIONS.md` (test cases & approved deviations)
- `LEARNING_NOTES.md` (mentor teaching log)

## Core Guardrails
1. **Stack Lock:** React.js + Tailwind CSS + Recharts (`frontend/`); Python Flask + built-in `sqlite3` (user-approved override on 2026-12-04) + Flask-JWT-Extended + Werkzeug (`backend/`). Never introduce unapproved frameworks or ORMs.
2. **Mentoring Workflow:** Work one small task at a time from `IMPLEMENTATION_PLAN.md`: Explain -> Teach -> Plan -> Implement -> Explain Code -> Test -> Review -> Update `PROJECT_PROGRESS.md` & `LEARNING_NOTES.md` -> Continue.
3. **Security & Data Isolation:** Always derive `owner_id` from verified JWT identity (`get_jwt_identity()`). Scope every parameterized SQL query (`WHERE owner_id = ?`) using `?` placeholders. Return `404` for missing or non-owned IDs. Hash passwords with Werkzeug.
4. **Financial Accuracy:** Store monetary values in `amount_minor` (`INTEGER`) parsed via `Decimal`. Reconcile dashboard, budget, and report aggregations with the shared transaction service.
5. **Preserve Existing Code & Secrets:** Never commit `.env`, `.db`, or secrets.

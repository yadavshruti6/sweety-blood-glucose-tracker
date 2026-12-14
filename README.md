# 🍬 Sweety — Blood Glucose Tracker

A small full-stack web app where a diabetes patient records up to **4 blood glucose
readings a day** (Morning/fasting, After breakfast, After lunch, After dinner) and views
**daily, month-to-date and previous-month reports**.

Built for the Kenpath Junior Full Stack Developer assignment.
Stack: **React (Vite) + Node.js/Express + PostgreSQL** (JWT auth, bcrypt password hashing).

![Dashboard](docs/screenshot-dashboard.png)
![Login](docs/screenshot-login.png)
![Validation error](docs/screenshot-validation.png)

## Features

- **Sign up / log in** — passwords hashed with bcrypt, JWT sessions; each user only sees their own readings.
- **Add / view / edit / delete readings** with validation and clear UI error messages:
  - value is required; whole number between 40 and 600 mg/dl
  - one reading per slot per day; maximum 4 readings per day
  - date cannot be in the future
- **Reports** — daily, month-to-date (1st → selected date) and monthly (whole previous month),
  each showing count, highest, lowest and average (1 decimal), with a friendly empty state.
  The daily report lists each reading with its slot.
- **Bonus:** pagination on `GET /api/readings?page=1&limit=20`, a Recharts line chart of the
  month-to-date trend, and a `docker-compose.yml` for PostgreSQL.

## Setup

Prerequisites: Node.js 18+ and PostgreSQL (or Docker).

```bash
# 1. Start PostgreSQL (skip if you already have one)
docker compose up -d

# 2. Install dependencies
npm run install:all

# 3. Configure environment
cp .env.example server/.env   # edit DATABASE_URL / JWT_SECRET if needed

# 4. Seed a demo user with sample readings
npm run seed
#    Demo login: demo@sweety.app / demo1234

# 5. Run server + client together
npm install   # root dev dependency (concurrently)
npm run dev
#    API:    http://localhost:5000  (GET /api/health)
#    Client: http://localhost:5173
```

The database schema (`users`, `readings` with a unique constraint on
`user_id + reading_date + slot`) is created automatically on server start / seed.

Run them separately if you prefer: `npm run dev --prefix server` and
`npm run dev --prefix client`. Production client build: `npm run build`.

## Tests

```bash
npm test
```

11 tests (Node's built-in test runner + supertest): validation rules, report date ranges
(including the assignment's 15 Oct 2026 example and the January edge case), summary maths,
auth (register/login/duplicate/wrong password), reading CRUD, duplicate-slot and future-date
rejection, per-user isolation, report aggregation and pagination. API tests run the real SQL
against an in-memory PostgreSQL (`pg-mem`), so no database setup is needed to run them.

## API

| Method | Route | Description |
|---|---|---|
| POST | `/api/auth/register` | `{name, email, password}` → `{token, user}` |
| POST | `/api/auth/login` | `{email, password}` → `{token, user}` |
| GET | `/api/readings?date=YYYY-MM-DD` | readings for one day |
| GET | `/api/readings?page=1&limit=20` | all readings, newest first, paginated |
| POST | `/api/readings` | `{date, slot, value}` |
| PUT | `/api/readings/:id` | update a reading |
| DELETE | `/api/readings/:id` | delete a reading |
| GET | `/api/reports?date=YYYY-MM-DD` | daily + month-to-date + previous-month reports |

Slots: `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.
All reading/report routes require `Authorization: Bearer <token>`.

## Notes

**Assumptions**
- "Monthly report" means the whole previous calendar month relative to the selected date,
  exactly as in the assignment example.
- Dates are stored as plain dates (no timezone conversion); "future" is compared against the
  server's current date, and the date picker also caps at today.
- Editing a reading can move it to another date/slot, subject to the same validation and
  one-per-slot rule. The 4-per-day cap follows automatically from 4 slots, but is also
  checked explicitly so the error message matches the spec.
- Demo seed data is deterministic sample data for demonstration only — not medical data.

**What I'd improve with more time**
- Frontend tests with React Testing Library for the reading form.
- Redis caching of report results, invalidated when a reading changes.
- A doctor role that can view assigned patients' reports.
- Refresh-token rotation, rate limiting on auth routes, and email verification.
- Deploy the API + database (e.g. Render/Railway) and the client (Vercel/Netlify) with a live demo link.

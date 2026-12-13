# Typeform Builder Clone

A Typeform-inspired form builder with creator accounts, ordered question editing, public one-question-at-a-time forms, and response summaries. Published forms can be filled without an account.

## 🚀 Try the hosted demo

**[Open the live app](https://typeform-builder-clone-adi3-8a41.vercel.app)**

> **Demo creator login**
>
> **Email:** `demo@typeform.local`
>
> **Password:** `TypeformDemo123!`

> **Published survey with real project responses:** **University student experience survey**. I published this form for the project and classmates filled it in. Log in with the demo account and open the survey’s Results to see those submissions. Its public link can also be filled without logging in.

## Sample data on a fresh database

On an empty database, the first backend startup creates the demo account and seeds two **published** forms with five sample responses:

| Form | Question types | Sample responses |
| --- | --- | ---: |
| Customer feedback | Rating, multiple choice, long text, email | 3 |
| Event registration | Short text, dropdown, number, yes/no | 2 |

Log in with the demo account to edit the seeded forms or view their sample responses. Seeding runs only when the database has no forms; existing form data is left in place. The hosted survey and classmates’ submissions are project demo data and are separate from the forms seeded on a fresh local database. The demo credentials are for evaluation only—do not put real or sensitive responses in a shared demo deployment.

## Tech stack

- **Frontend:** Next.js App Router, React, TypeScript
- **Backend:** Python, FastAPI, Pydantic
- **Database:** SQLite locally; Turso hosted SQLite-compatible database for deployment
- **AI form drafting:** Google Gemini API when `GEMINI_API_KEY` is configured; an offline draft fallback when it is not
- **Hosting configuration:** Vercel frontend, Render API, and Turso database

## Run locally

You need Python, Node.js/npm, and PowerShell. Run the API and frontend in separate terminals.

### 1. Backend

From the repository root:

```powershell
cd backend
Copy-Item .env.example .env
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The API is at `http://localhost:8000`; interactive API docs are at `http://localhost:8000/docs`. By default, the app creates `backend/typeform.db` and uses local SQLite. `GEMINI_API_KEY` is optional: set it in `backend/.env` to enable Gemini-powered form drafts. Never commit `.env` or expose the Gemini key in frontend variables.

### 2. Frontend

Open a second PowerShell terminal at the repository root:

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

Open `http://localhost:3000`. The browser calls the same-origin `/api` path; Next.js rewrites those requests to `API_PROXY_TARGET` (set to `http://localhost:8000` in the example environment file). You can override that value when using a different local API address.

To inspect local data, open `backend/typeform.db` with DB Browser for SQLite. The table definitions, lightweight schema upgrades, and demo seeding logic live in `backend/main.py`.

## Architecture

```text
Browser
  └─ Next.js frontend
       └─ same-origin /api proxy
            └─ FastAPI backend
                 ├─ Local development: SQLite file
                 └─ Hosted deployment: Turso database
```

The frontend contains the landing page, creator workspace, form builder, results view, and public respondent flow. FastAPI owns authentication, validation, form operations, AI drafting, response storage, and summaries. In production, Vercel proxies `/api/*` to Render so the browser uses a first-party session cookie. The backend connects to Turso when `TURSO_DATABASE_URL` is set; otherwise it uses SQLite locally. Render is configured to require the remote database so temporary instance files are not treated as persistent production storage.

Passwords are stored as salted PBKDF2 hashes. Session tokens are random, stored as hashes in the database, and sent to the browser in an HttpOnly cookie. The API validates respondent answers again before saving a response and its answers.

## Database schema

The database is SQLite-compatible. IDs are UUID strings; timestamps are UTC ISO 8601 strings. The schema is initialized in `backend/main.py`.

| Table | Main columns and constraints | Relationships / purpose |
| --- | --- | --- |
| `users` | `id` primary key, `email` unique and case-insensitive, `name`, `password_salt`, `password_hash`, `created_at` | Creator accounts. |
| `sessions` | `token_hash` primary key, `user_id`, `expires_at` | Each session belongs to a user; deleting the user cascades to sessions. Raw session tokens are not stored. |
| `forms` | `id` primary key, `owner_id`, `name`, unique nullable `slug`, `status` (`draft` or `published`), `created_at`, `updated_at` | Each form belongs to its creator. Deleting the owner cascades to forms. A published slug is used for its public link. |
| `questions` | `id` primary key, `form_id`, `position`, `title`, `type`, `description`, `required`, JSON text `options`, `allow_multiple` | Ordered questions belong to a form; deleting a form cascades to its questions. |
| `responses` | `id` primary key, `form_id`, `submitted_at` | One completed respondent submission for a form; deleting the form cascades to responses. |
| `answers` | `id` primary key, `response_id`, `question_id`, `question_title`, `question_position`, JSON text `value` | Answers belong to a response. Question title and position are snapshots so historical responses remain readable if questions change or are deleted. `question_id` intentionally is not a foreign key. |

Indexes support session lookup by user, question ordering by form, recent responses by form, and answer lookup by response. `backend/main.py` also contains small compatibility upgrades for older local databases.

## Main API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/auth/signup` | Create an account and start a session |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Get the current creator |
| `POST` | `/api/auth/logout` | End the current session |
| `GET`, `POST` | `/api/forms` | List forms / create a draft |
| `GET`, `PATCH`, `DELETE` | `/api/forms/{id}` | Read, rename, or delete a form |
| `PUT` | `/api/forms/{id}/questions` | Save the ordered question list |
| `POST` | `/api/forms/{id}/duplicate` | Duplicate a form without its responses |
| `POST` | `/api/forms/{id}/publish` | Publish and create a share slug |
| `POST` | `/api/forms/{id}/unpublish` | Return a form to draft status |
| `POST` | `/api/ai/generate` | Draft questions from a prompt |
| `GET` | `/api/public/{slug}` | Read a published form without signing in |
| `POST` | `/api/public/{slug}/responses` | Validate and save a public response |
| `GET` | `/api/forms/{id}/responses` | List a form's responses |
| `GET` | `/api/forms/{id}/stats` | Read response totals and choice summaries |
| `GET` | `/api/responses/{id}` | Read one complete response |

## Deployment configuration

The repository includes `render.yaml` for the FastAPI web service. Configure the frontend project with `frontend` as its root directory. Keep credentials in the hosting provider's environment settings; do not commit them or put backend secrets in Vercel variables.

### Render backend environment

- `REQUIRE_REMOTE_DATABASE=true`
- `TURSO_DATABASE_URL` and a **read/write** `TURSO_AUTH_TOKEN`
- `FRONTEND_ORIGIN` set to the deployed frontend origin
- `GEMINI_API_KEY` (optional; only needed for Gemini drafting)
- `GEMINI_MODEL` (optional; defaults to `gemini-3.5-flash-lite`)
- `SESSION_COOKIE_SAMESITE=none` and `SESSION_COOKIE_SECURE=true` for the hosted cross-origin proxy setup

The Render health-check route is `/api/health`. A free instance can sleep when idle, so its first request after inactivity may take noticeably longer to wake up.

### Vercel frontend environment

- Set **Root Directory** to `frontend`.
- Set `API_PROXY_TARGET` to the Render service origin, for example `https://your-api.onrender.com` (no `/api` suffix).

The Next.js rewrite forwards `/api/*` requests to the backend. After deployment, make sure Render's `FRONTEND_ORIGIN` matches the public Vercel site origin. Turso is the persistent production database; local SQLite files and Render's temporary filesystem are not production storage.

## Bonus features

- **CSV export:** The Results page exports submitted responses, including the submission time and each question's answer.
- **Dark mode:** Toggle it from the account menu. The preference is saved in the browser and restored on later visits.

## Assumptions and scope

- The demo creator and sample forms are intended for evaluation. They are seeded only into an empty database.
- Respondents can submit published forms without creator authentication; drafts are not publicly available.
- Supported question types are short text, long text, multiple choice, dropdown, email, number, yes/no, and rating. Choice questions are single-select by default.
- Advanced branching, integrations, payments, file uploads, and team collaboration are placeholders.
- This is a Typeform-inspired independent implementation, not Typeform source code or an official Typeform product.

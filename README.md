# Typeform Builder

A Typeform-inspired form creator with creator sign-up, a drag-and-drop question list, a full-screen respondent flow, and a response dashboard. Published forms are public and do not require sign-in.

## Tech stack

- **Frontend:** Next.js App Router, React, TypeScript
- **Backend:** Python 3 with FastAPI
- **Database:** SQLite (`sqlite3`, Python standard library)
- **Deployment:** Vercel for the frontend; Render web service and a persistent disk for the FastAPI backend/database

## Run locally

### 1. Start the API

From the repository root, create and activate a Python virtual environment, then install the backend dependencies:

```powershell
cd backend
Copy-Item .env.example .env
# Open .env and paste your Gemini key after GEMINI_API_KEY=
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

The API starts at `http://localhost:8000`. On first start it creates `backend/typeform.db`, a demo creator, and two published forms with sample responses. The API docs are available at `http://localhost:8000/docs`. Log in with `demo@typeform.local` / `TypeformDemo123!`, or create an account from the sign-up page. `GEMINI_API_KEY` is only needed for **Create with AI**; the model defaults to `gemini-3.5-flash-lite`. Keep the key in `backend/.env` locally and as a secret environment variable on the deployed backend. Never add it to frontend environment variables or commit it.

### 2. Start the frontend

In another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. The frontend reads `NEXT_PUBLIC_API_URL` from the environment; the default is `http://localhost:8000/api`. Copy `.env.example` to `.env.local` only when you need to override that value.

To inspect the local database, open `backend/typeform.db` with DB Browser for SQLite or another SQLite viewer. The schema and seed data are initialized in `backend/main.py`.

## Architecture

```text
Browser
  └─ Next.js (dashboard, builder, results, public form)
       └─ FastAPI JSON API
            └─ SQLite file
```

Creators can sign up and log in through FastAPI. Passwords are stored as salted PBKDF2 hashes; opaque sessions are stored hashed in SQLite and sent in an HttpOnly cookie. Forms belong to the signed-in creator. The builder saves the form name and ordered questions through the API. Publishing creates a slug and enables the public `/share/{slug}` route. Respondents submit answers without creator authentication. The API validates answers again and writes a response plus its answers in a single SQLite transaction. Results are read from the same database and can be exported as CSV.

## Database schema

- `users`: creator name, unique email, salted password hash, account creation time.
- `sessions`: hashed session token, creator reference, expiration time.
- `forms`: owner, form name, unique share slug, draft/published status, timestamps.
- `questions`: ordered question definitions, type, help text, required flag, and JSON-encoded options; each question belongs to a form.
- `responses`: one submitted response for a form and its submission time.
- `answers`: submitted value plus a snapshot of the question title and order, so historic answers remain readable after questions are edited or removed.

Foreign keys cascade from forms to questions and responses, and from responses to answers. Answers keep a question ID as a stable lookup key but retain their own title/order snapshot.

## Main API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/signup` | Create a creator account and sign in |
| `POST` | `/api/auth/login` | Sign in and start a session |
| `GET` | `/api/auth/me` | Read the current signed-in creator |
| `POST` | `/api/auth/logout` | End the current session |
| `GET` | `/api/forms` | List forms and response counts |
| `POST` | `/api/forms` | Create a draft |
| `POST` | `/api/ai/generate` | Draft form questions with Gemini |
| `GET` | `/api/forms/{id}` | Read a form and its ordered questions |
| `PATCH` | `/api/forms/{id}` | Rename a form |
| `PUT` | `/api/forms/{id}/questions` | Save the full ordered question list |
| `POST` | `/api/forms/{id}/duplicate` | Copy a form without its responses |
| `DELETE` | `/api/forms/{id}` | Delete a form and its data |
| `POST` | `/api/forms/{id}/publish` | Publish and return a share slug |
| `POST` | `/api/forms/{id}/unpublish` | Return a form to draft status |
| `GET` | `/api/public/{slug}` | Fetch a published form without authentication |
| `POST` | `/api/public/{slug}/responses` | Validate and save a public submission |
| `GET` | `/api/forms/{id}/responses` | List submissions for a form |
| `GET` | `/api/forms/{id}/stats` | Return counts and answer summaries |
| `GET` | `/api/responses/{id}` | Read one complete response |

## Deployment

### Frontend on Vercel

Import this GitHub repository into Vercel and set the project **Root Directory** to `frontend`. Set `NEXT_PUBLIC_API_URL` to the deployed API URL followed by `/api`, for example `https://your-api.onrender.com/api`.

### API and SQLite on Render

The included `render.yaml` defines the FastAPI service and mounts a 1 GB persistent disk at `/var/data`; `DATABASE_PATH` points SQLite there. After the frontend is deployed, update `FRONTEND_ORIGIN` in the Render service to the Vercel site URL and add `GEMINI_API_KEY` under the backend service's environment variables if you want **Create with AI** online. The blueprint sets secure cross-site cookies for the separately hosted frontend and backend. The backend needs a paid Render service to use a persistent disk; a free service's local SQLite file is temporary. The service and disk are not created by this repository alone—deploy them from the Render dashboard after reviewing the plan and storage cost.

## Assumptions and scope

- Creator signup and login are implemented; a demo account is seeded for reviewers.
- Public respondent links work without sign-in; unpublished forms return `404`.
- Choice questions are single-select. Validation is enforced in the browser and API.
- Theme settings, logic jumps, integrations, payments, uploads, and team management are placeholders.
- Seed forms are inserted only when the selected database has no forms.
- The UI is an original implementation based on common Typeform interaction patterns; it does not use Typeform source code or private assets.

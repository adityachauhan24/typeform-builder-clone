from __future__ import annotations

import json
import os
import re
import hashlib
import hmac
import math
import secrets
import sqlite3
import time
import uuid
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator

from google import genai
from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))

AI_EXECUTOR = ThreadPoolExecutor(max_workers=2, thread_name_prefix="gemini-draft")

DB_PATH = Path(os.getenv("DATABASE_PATH", Path(__file__).with_name("typeform.db")))
TURSO_DATABASE_URL = os.getenv("TURSO_DATABASE_URL", "").strip()
TURSO_AUTH_TOKEN = os.getenv("TURSO_AUTH_TOKEN", "").strip()
QUESTION_TYPES = {
    "short_text",
    "long_text",
    "multiple_choice",
    "dropdown",
    "email",
    "number",
    "yes_no",
    "rating",
}
DEMO_EMAIL = "demo@typeform.local"
DEMO_PASSWORD = "TypeformDemo123!"
SESSION_COOKIE = "typeform_session"
SESSION_SECONDS = 30 * 24 * 60 * 60


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def uid() -> str:
    return str(uuid.uuid4())


class DatabaseRow(dict[str, Any]):
    """Dictionary-style row that also supports SQLite's numeric indexes."""

    def __getitem__(self, key: Any) -> Any:
        if isinstance(key, int):
            return tuple(self.values())[key]
        return super().__getitem__(key)


def database_row(cursor: Any, values: tuple[Any, ...]) -> DatabaseRow:
    return DatabaseRow(
        (column[0], value) for column, value in zip(cursor.description or (), values)
    )


@contextmanager
def connect() -> Iterator[Any]:
    """Open local SQLite for development or hosted SQLite for deployment."""
    if TURSO_DATABASE_URL:
        if not TURSO_AUTH_TOKEN:
            raise RuntimeError(
                "TURSO_AUTH_TOKEN is required when TURSO_DATABASE_URL is configured"
            )
        import turso_serverless

        db = turso_serverless.connect(TURSO_DATABASE_URL, auth_token=TURSO_AUTH_TOKEN)
    else:
        if os.getenv("REQUIRE_REMOTE_DATABASE", "false").lower() == "true":
            raise RuntimeError(
                "Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for the hosted database"
            )
        DB_PATH.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(DB_PATH)

    db.row_factory = database_row
    try:
        db.execute("PRAGMA foreign_keys = ON")
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "my-form"


def init_db() -> None:
    with connect() as db:
        db.executescript(
            """
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            name TEXT NOT NULL,
            password_salt TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
        CREATE TABLE IF NOT EXISTS forms (
            id TEXT PRIMARY KEY,
            owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            slug TEXT UNIQUE,
            status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published')),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS questions (
            id TEXT PRIMARY KEY,
            form_id TEXT NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
            position INTEGER NOT NULL,
            title TEXT NOT NULL,
            type TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            required INTEGER NOT NULL DEFAULT 0,
            options TEXT NOT NULL DEFAULT '[]',
            allow_multiple INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS questions_form_position ON questions(form_id, position);
        CREATE TABLE IF NOT EXISTS responses (
            id TEXT PRIMARY KEY,
            form_id TEXT NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
            submitted_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS responses_form_date ON responses(form_id, submitted_at DESC);
        CREATE TABLE IF NOT EXISTS answers (
            id TEXT PRIMARY KEY,
            response_id TEXT NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
            question_id TEXT NOT NULL,
            question_title TEXT NOT NULL,
            question_position INTEGER NOT NULL,
            value TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS answers_response ON answers(response_id);
        """
        )
        question_columns = {
            row["name"] for row in db.execute("PRAGMA table_info(questions)")
        }
        if "allow_multiple" not in question_columns:
            db.execute(
                "ALTER TABLE questions ADD COLUMN allow_multiple INTEGER NOT NULL DEFAULT 0"
            )
        form_columns = {row["name"] for row in db.execute("PRAGMA table_info(forms)")}
        if "owner_id" not in form_columns:
            db.execute(
                "ALTER TABLE forms ADD COLUMN owner_id TEXT REFERENCES users(id) ON DELETE CASCADE"
            )
        demo_user = db.execute(
            "SELECT id FROM users WHERE email=?", (DEMO_EMAIL,)
        ).fetchone()
        if not demo_user:
            demo_salt = secrets.token_bytes(16)
            demo_hash = hashlib.pbkdf2_hmac(
                "sha256", DEMO_PASSWORD.encode(), demo_salt, 310_000
            ).hex()
            demo_id = uid()
            db.execute(
                "INSERT INTO users VALUES(?,?,?,?,?,?)",
                (
                    demo_id,
                    DEMO_EMAIL,
                    "Aditya Chauhan",
                    demo_salt.hex(),
                    demo_hash,
                    now(),
                ),
            )
        else:
            demo_id = demo_user["id"]
        db.execute("UPDATE forms SET owner_id=? WHERE owner_id IS NULL", (demo_id,))
        # Keep submitted answers even if a creator later removes their question.
        columns = {row["name"] for row in db.execute("PRAGMA table_info(answers)")}
        if "question_title" not in columns:
            db.execute("ALTER TABLE answers RENAME TO answers_legacy")
            db.execute(
                """CREATE TABLE answers (
                id TEXT PRIMARY KEY,
                response_id TEXT NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
                question_id TEXT NOT NULL,
                question_title TEXT NOT NULL,
                question_position INTEGER NOT NULL,
                value TEXT NOT NULL
            )"""
            )
            db.execute(
                """INSERT INTO answers (id,response_id,question_id,question_title,question_position,value)
                SELECT a.id,a.response_id,a.question_id,COALESCE(q.title,'Previous question'),COALESCE(q.position,0),a.value
                FROM answers_legacy a LEFT JOIN questions q ON q.id=a.question_id"""
            )
            db.execute("DROP TABLE answers_legacy")
            db.execute(
                "CREATE INDEX IF NOT EXISTS answers_response ON answers(response_id)"
            )
        if db.execute("SELECT COUNT(*) FROM forms").fetchone()[0] == 0:
            seed(db, demo_id)


def seed(db: Any, owner_id: str) -> None:
    demo_forms = [
        {
            "name": "Customer feedback",
            "published": True,
            "questions": [
                (
                    "How was your experience with us?",
                    "rating",
                    "Your feedback helps us make things better.",
                    True,
                    ["1", "2", "3", "4", "5"],
                ),
                (
                    "What did you enjoy the most?",
                    "multiple_choice",
                    "Choose the part that stood out.",
                    True,
                    [
                        "The product",
                        "Customer support",
                        "Fast delivery",
                        "Something else",
                    ],
                ),
                (
                    "Anything else you would like us to know?",
                    "long_text",
                    "",
                    False,
                    [],
                ),
                (
                    "What is your email address?",
                    "email",
                    "Only if you would like us to follow up.",
                    False,
                    [],
                ),
            ],
            "responses": [
                ["5", "The product", "Really easy to use.", "sam@example.com"],
                [
                    "4",
                    "Fast delivery",
                    "Everything arrived on time.",
                    "alex@example.com",
                ],
                [
                    "5",
                    "Customer support",
                    "Great help from the team.",
                    "jules@example.com",
                ],
            ],
        },
        {
            "name": "Event registration",
            "published": True,
            "questions": [
                ("What should we call you?", "short_text", "", True, []),
                (
                    "Which session are you joining?",
                    "dropdown",
                    "Select one session.",
                    True,
                    ["Design systems", "AI and product", "Building in public"],
                ),
                (
                    "How many guests are coming with you?",
                    "number",
                    "Including yourself.",
                    True,
                    [],
                ),
                ("Do you have any access needs?", "yes_no", "", False, ["Yes", "No"]),
            ],
            "responses": [
                ["Morgan Lee", "Design systems", "1", "No"],
                ["Taylor Chen", "AI and product", "2", "Yes"],
            ],
        },
    ]
    for item in demo_forms:
        form_id = uid()
        slug = slugify(item["name"]) + "-" + form_id[:6]
        timestamp = now()
        db.execute(
            "INSERT INTO forms (id,owner_id,name,slug,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
            (
                form_id,
                owner_id,
                item["name"],
                slug,
                "published" if item["published"] else "draft",
                timestamp,
                timestamp,
            ),
        )
        question_ids: list[str] = []
        for position, (title, kind, description, required, options) in enumerate(
            item["questions"]
        ):
            question_id = uid()
            question_ids.append(question_id)
            db.execute(
                "INSERT INTO questions (id,form_id,position,title,type,description,required,options,allow_multiple) VALUES(?,?,?,?,?,?,?,?,?)",
                (
                    question_id,
                    form_id,
                    position,
                    title,
                    kind,
                    description,
                    int(required),
                    json.dumps(options),
                    0,
                ),
            )
        for row in item["responses"]:
            response_id = uid()
            db.execute(
                "INSERT INTO responses VALUES(?,?,?)", (response_id, form_id, timestamp)
            )
            for position, (
                (title, _kind, _description, _required, _options),
                question_id,
                value,
            ) in enumerate(zip(item["questions"], question_ids, row)):
                db.execute(
                    "INSERT INTO answers VALUES(?,?,?,?,?,?)",
                    (
                        uid(),
                        response_id,
                        question_id,
                        title,
                        position,
                        json.dumps(value),
                    ),
                )


class FormCreate(BaseModel):
    name: str = "Untitled form"


class FormPatch(BaseModel):
    name: str | None = None


class QuestionList(BaseModel):
    questions: list[dict[str, Any]] = Field(default_factory=list)


class PublicSubmission(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)


class AiFormRequest(BaseModel):
    prompt: str = Field(min_length=8, max_length=1800)
    question_count: int = Field(default=5, ge=2, le=12)


class AuthSignup(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class AuthLogin(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


def question_json(row: DatabaseRow) -> dict[str, Any]:
    return {
        "id": row["id"],
        "position": row["position"],
        "title": row["title"],
        "type": row["type"],
        "description": row["description"],
        "required": bool(row["required"]),
        "options": json.loads(row["options"]),
        "allowMultiple": bool(row["allow_multiple"]),
    }


def form_json(db: Any, row: DatabaseRow) -> dict[str, Any]:
    count = db.execute(
        "SELECT COUNT(*) FROM responses WHERE form_id=?", (row["id"],)
    ).fetchone()[0]
    questions = db.execute(
        "SELECT * FROM questions WHERE form_id=? ORDER BY position", (row["id"],)
    ).fetchall()
    return {
        "id": row["id"],
        "name": row["name"],
        "slug": row["slug"],
        "status": row["status"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
        "responseCount": count,
        "questions": [question_json(q) for q in questions],
    }


def find_form(db: Any, form_id: str, owner_id: str | None = None) -> DatabaseRow:
    row = db.execute("SELECT * FROM forms WHERE id=?", (form_id,)).fetchone()
    if not row or (owner_id and row["owner_id"] != owner_id):
        raise HTTPException(404, "Form not found")
    return row


def hash_password(password: str, salt: bytes) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 310_000).hex()


def user_public(user: DatabaseRow) -> dict[str, str]:
    return {"id": user["id"], "name": user["name"], "email": user["email"]}


def issue_session(db: Any, user_id: str, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    db.execute(
        "INSERT INTO sessions VALUES(?,?,?)",
        (
            hashlib.sha256(token.encode()).hexdigest(),
            user_id,
            int(time.time()) + SESSION_SECONDS,
        ),
    )
    same_site = os.getenv("SESSION_COOKIE_SAMESITE", "lax").lower()
    secure = os.getenv("SESSION_COOKIE_SECURE", "false").lower() == "true"
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=SESSION_SECONDS,
        httponly=True,
        secure=secure,
        samesite=same_site,
        path="/",
    )


def require_user(request: Request) -> dict[str, str]:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(401, "Please log in to access your workspace")
    with connect() as db:
        row = db.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?",
            (hashlib.sha256(token.encode()).hexdigest(), int(time.time())),
        ).fetchone()
    if not row:
        raise HTTPException(401, "Your session has expired. Please log in again")
    return user_public(row)


app = FastAPI(title="Formflow API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/auth/signup")
def signup(payload: AuthSignup, response: Response) -> dict[str, Any]:
    email = payload.email.strip().lower()
    name = payload.name.strip()
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
        raise HTTPException(422, "Enter a valid email address")
    if not name:
        raise HTTPException(422, "Enter your name")
    salt = secrets.token_bytes(16)
    user_id, created_at = uid(), now()
    with connect() as db:
        if db.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
            raise HTTPException(409, "An account with this email already exists")
        db.execute(
            "INSERT INTO users VALUES(?,?,?,?,?,?)",
            (
                user_id,
                email,
                name,
                salt.hex(),
                hash_password(payload.password, salt),
                created_at,
            ),
        )
        issue_session(db, user_id, response)
        user = db.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
        return user_public(user)


@app.post("/api/auth/login")
def login(payload: AuthLogin, response: Response) -> dict[str, str]:
    email = payload.email.strip().lower()
    with connect() as db:
        user = db.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
        if not user or not hmac.compare_digest(
            hash_password(payload.password, bytes.fromhex(user["password_salt"])),
            user["password_hash"],
        ):
            raise HTTPException(401, "The email or password is incorrect")
        issue_session(db, user["id"], response)
        return user_public(user)


@app.get("/api/auth/me")
def current_user(creator: dict[str, str] = Depends(require_user)) -> dict[str, str]:
    return creator


@app.post("/api/auth/logout")
def logout(request: Request, response: Response) -> dict[str, bool]:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        with connect() as db:
            db.execute(
                "DELETE FROM sessions WHERE token_hash=?",
                (hashlib.sha256(token.encode()).hexdigest(),),
            )
    response.delete_cookie(SESSION_COOKIE, path="/")
    return {"loggedOut": True}


@app.post("/api/ai/generate")
def generate_form_with_ai(
    payload: AiFormRequest, _creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return offline_form_draft(payload.prompt, payload.question_count)

    allowed_types = sorted(QUESTION_TYPES)
    schema = {
        "type": "object",
        "properties": {
            "name": {"type": "string"},
            "questions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "type": {"type": "string", "enum": allowed_types},
                        "description": {"type": "string"},
                        "required": {"type": "boolean"},
                        "options": {"type": "array", "items": {"type": "string"}},
                        "allowMultiple": {"type": "boolean"},
                    },
                    "required": [
                        "title",
                        "type",
                        "description",
                        "required",
                        "options",
                        "allowMultiple",
                    ],
                },
            },
        },
        "required": ["name", "questions"],
    }
    instruction = (
        "Create a concise, welcoming Typeform-style questionnaire from the creator's request. "
        f"Return exactly {payload.question_count} useful questions. Keep wording clear and neutral. "
        "Use only the provided question types. Choice, dropdown, yes/no, and rating questions must include useful options. "
        "For multiple-choice questions, set allowMultiple only when selecting more than one answer would be useful. "
        "For yes/no use exactly Yes and No. For rating use 1 through 5. Do not include an introduction as a question. "
        f"Creator request: {payload.prompt.strip()}"
    )
    future = None
    try:
        model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        thinking_level = "minimal" if "flash-lite" in model else "low"
        client = genai.Client(api_key=api_key)
        future = AI_EXECUTOR.submit(
            client.interactions.create,
            model=model,
            input=instruction,
            generation_config={"thinking_level": thinking_level},
            response_format={
                "type": "text",
                "mime_type": "application/json",
                "schema": schema,
            },
            store=False,
            timeout=8,
        )
        response = future.result(timeout=8)
        generated = json.loads(response.output_text or "{}")
        raw_questions = generated.get("questions", [])
        if not isinstance(raw_questions, list) or not raw_questions:
            raise ValueError("The model returned no questions")

        questions = []
        for item in raw_questions[: payload.question_count]:
            if not isinstance(item, dict):
                continue
            kind = (
                item.get("type") if item.get("type") in QUESTION_TYPES else "short_text"
            )
            options = item.get("options", [])
            if not isinstance(options, list):
                options = []
            options = [
                str(option).strip()[:100]
                for option in options[:8]
                if str(option).strip()
            ]
            if kind == "yes_no":
                options = ["Yes", "No"]
            elif kind == "rating":
                options = ["1", "2", "3", "4", "5"]
            elif kind in {"multiple_choice", "dropdown"} and len(options) < 2:
                options = ["Option 1", "Option 2", "Option 3"]
            questions.append(
                {
                    "title": str(item.get("title", "")).strip()[:220]
                    or "What would you like to ask?",
                    "type": kind,
                    "description": str(item.get("description", "")).strip()[:300],
                    "required": bool(item.get("required", True)),
                    "options": options,
                    "allowMultiple": kind == "multiple_choice"
                    and bool(item.get("allowMultiple", False)),
                }
            )
        if not questions:
            raise ValueError("The model returned invalid questions")
        return {
            "name": str(generated.get("name", "New form")).strip()[:80] or "New form",
            "questions": questions,
            "source": "gemini",
        }
    except FutureTimeout:
        if future:
            future.cancel()
        return offline_form_draft(payload.prompt, payload.question_count)
    except HTTPException:
        raise
    except Exception:
        # Keep this flow responsive if Gemini is offline, rejects a key/model,
        # or returns a response that cannot be used as a form draft.
        return offline_form_draft(payload.prompt, payload.question_count)


def offline_form_draft(prompt: str, question_count: int) -> dict[str, Any]:
    """Keep AI-assisted form creation usable when the Gemini endpoint is unreachable."""
    text = prompt.casefold()
    if any(
        word in text for word in ("event", "registration", "conference", "workshop")
    ):
        name = "Event registration"
        questions = [
            (
                "What is your full name?",
                "short_text",
                "So we know how to address you.",
                True,
                [],
            ),
            (
                "What email should we use for event updates?",
                "email",
                "We’ll only use this for event information.",
                True,
                [],
            ),
            (
                "Which session are you most interested in?",
                "multiple_choice",
                "Choose the session you’d most like to attend.",
                True,
                ["Opening talk", "Hands-on workshop", "Panel discussion"],
            ),
            (
                "How many people are you registering?",
                "number",
                "Include yourself in the count.",
                True,
                [],
            ),
            (
                "Do you have any accessibility requests?",
                "long_text",
                "Share anything that would help us prepare.",
                False,
                [],
            ),
            (
                "Would you like to receive future event news?",
                "yes_no",
                "You can change this preference later.",
                False,
                ["Yes", "No"],
            ),
            (
                "How did you hear about this event?",
                "dropdown",
                "",
                False,
                ["A colleague", "Social media", "Email", "Other"],
            ),
            (
                "How excited are you to attend?",
                "rating",
                "",
                False,
                ["1", "2", "3", "4", "5"],
            ),
        ]
    elif any(word in text for word in ("product", "app", "software", "website")):
        name = "Product feedback"
        questions = [
            ("What is your name?", "short_text", "", False, []),
            (
                "How would you rate your experience?",
                "rating",
                "1 is poor and 5 is excellent.",
                True,
                ["1", "2", "3", "4", "5"],
            ),
            (
                "What were you trying to accomplish?",
                "long_text",
                "A little context helps us understand your feedback.",
                True,
                [],
            ),
            (
                "Which part of the product did you use most?",
                "multiple_choice",
                "Choose the closest match.",
                True,
                ["Getting started", "Main features", "Reports", "Something else"],
            ),
            (
                "How easy was it to find what you needed?",
                "rating",
                "",
                True,
                ["1", "2", "3", "4", "5"],
            ),
            ("What should we improve next?", "long_text", "", False, []),
            ("Would you recommend the product?", "yes_no", "", True, ["Yes", "No"]),
            (
                "What email can we reach you at?",
                "email",
                "Optional, if you’d like a reply.",
                False,
                [],
            ),
        ]
    elif any(
        word in text
        for word in (
            "person",
            "people",
            "profile",
            "about me",
            "about you",
            "individual",
        )
    ):
        name = "About you"
        questions = [
            (
                "What should we call you?",
                "short_text",
                "Your preferred name is perfect.",
                True,
                [],
            ),
            (
                "Which age range are you in?",
                "dropdown",
                "Choose the range that fits you best.",
                False,
                [
                    "Under 18",
                    "18–24",
                    "25–34",
                    "35–44",
                    "45–54",
                    "55 or older",
                    "Prefer not to say",
                ],
            ),
            (
                "Where are you based?",
                "short_text",
                "A city or region is enough.",
                False,
                [],
            ),
            (
                "What best describes your current role?",
                "multiple_choice",
                "Choose the closest match.",
                False,
                [
                    "Student",
                    "Employed",
                    "Self-employed",
                    "Looking for work",
                    "Other",
                    "Prefer not to say",
                ],
            ),
            (
                "What do you enjoy spending time on?",
                "long_text",
                "Share any hobbies or interests you like.",
                False,
                [],
            ),
            (
                "How would you prefer to be contacted?",
                "dropdown",
                "Choose your preferred way to hear from us.",
                False,
                ["Email", "Phone", "Text message", "No follow-up"],
            ),
            (
                "What email address can we use?",
                "email",
                "Only if you would like us to follow up.",
                False,
                [],
            ),
        ]
    else:
        name = "Customer feedback"
        questions = [
            ("What is your name?", "short_text", "", False, []),
            (
                "How would you rate your overall experience?",
                "rating",
                "1 is poor and 5 is excellent.",
                True,
                ["1", "2", "3", "4", "5"],
            ),
            (
                "What did you enjoy most?",
                "long_text",
                "Tell us a little more.",
                True,
                [],
            ),
            ("What could we improve?", "long_text", "", False, []),
            ("Would you recommend us to a friend?", "yes_no", "", True, ["Yes", "No"]),
            (
                "What matters most to you?",
                "multiple_choice",
                "Choose the best match.",
                False,
                ["Quality", "Service", "Value", "Convenience"],
            ),
            (
                "How often do you visit?",
                "dropdown",
                "",
                False,
                ["First time", "Monthly", "Weekly", "More often"],
            ),
            (
                "What email can we contact you at?",
                "email",
                "Optional, if you’d like a reply.",
                False,
                [],
            ),
        ]
    extra_questions = [
        ("Is there anything else we should know?", "long_text", "", False, []),
        (
            "Would you like us to follow up with you?",
            "yes_no",
            "",
            False,
            ["Yes", "No"],
        ),
        ("What email should we use for a follow-up?", "email", "", False, []),
        (
            "How would you rate the overall experience?",
            "rating",
            "",
            False,
            ["1", "2", "3", "4", "5"],
        ),
    ]
    while len(questions) < question_count:
        extra = extra_questions[(len(questions) - 8) % len(extra_questions)]
        questions.append(extra)
    return {
        "name": name,
        "questions": [
            {
                "title": title,
                "type": kind,
                "description": description,
                "required": required,
                "options": options,
                "allowMultiple": False,
            }
            for title, kind, description, required, options in questions[
                :question_count
            ]
        ],
        "source": "offline",
    }


@app.get("/api/forms")
def list_forms(creator: dict[str, str] = Depends(require_user)) -> list[dict[str, Any]]:
    with connect() as db:
        return [
            form_json(db, row)
            for row in db.execute(
                "SELECT * FROM forms WHERE owner_id=? ORDER BY updated_at DESC",
                (creator["id"],),
            )
        ]


@app.post("/api/forms")
def create_form(
    payload: FormCreate, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    form_id, timestamp = uid(), now()
    name = payload.name.strip() or "Untitled form"
    with connect() as db:
        db.execute(
            "INSERT INTO forms (id,owner_id,name,slug,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
            (form_id, creator["id"], name, None, "draft", timestamp, timestamp),
        )
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.get("/api/forms/{form_id}")
def get_form(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.patch("/api/forms/{form_id}")
def update_form(
    form_id: str, payload: FormPatch, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        row = find_form(db, form_id, creator["id"])
        name = (payload.name or row["name"]).strip() or "Untitled form"
        db.execute(
            "UPDATE forms SET name=?, updated_at=? WHERE id=?", (name, now(), form_id)
        )
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.put("/api/forms/{form_id}/questions")
def replace_questions(
    form_id: str, payload: QuestionList, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        find_form(db, form_id, creator["id"])
        cleaned = []
        for item in payload.questions:
            kind = str(item.get("type", "short_text"))
            if kind not in QUESTION_TYPES:
                raise HTTPException(400, f"Unsupported question type: {kind}")
            title = str(item.get("title", "Question")).strip() or "Question"
            options = item.get("options", [])
            if not isinstance(options, list):
                options = []
            if kind in {"multiple_choice", "dropdown", "yes_no", "rating"}:
                if len(options) < 2:
                    raise HTTPException(
                        422, f"Add at least two answer options for: {title}"
                    )
                options = [str(option).strip()[:100] for option in options]
                if any(not option for option in options):
                    raise HTTPException(
                        422, f"Answer options cannot be empty for: {title}"
                    )
                if len({option.casefold() for option in options}) != len(options):
                    raise HTTPException(
                        422, f"Answer options must be unique for: {title}"
                    )
            else:
                options = []
            allow_multiple = kind == "multiple_choice" and bool(
                item.get("allowMultiple", False)
            )
            cleaned.append(
                (
                    str(item.get("id") or uid()),
                    form_id,
                    len(cleaned),
                    title,
                    kind,
                    str(item.get("description", ""))[:500],
                    int(bool(item.get("required", False))),
                    json.dumps(options),
                    int(allow_multiple),
                )
            )
        db.execute("DELETE FROM questions WHERE form_id=?", (form_id,))
        for record in cleaned:
            db.execute(
                "INSERT INTO questions (id,form_id,position,title,type,description,required,options,allow_multiple) VALUES(?,?,?,?,?,?,?,?,?)",
                record,
            )
        db.execute("UPDATE forms SET updated_at=? WHERE id=?", (now(), form_id))
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.post("/api/forms/{form_id}/duplicate")
def duplicate_form(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        source = find_form(db, form_id, creator["id"])
        new_id, timestamp = uid(), now()
        db.execute(
            "INSERT INTO forms (id,owner_id,name,slug,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)",
            (
                new_id,
                creator["id"],
                source["name"] + " copy",
                None,
                "draft",
                timestamp,
                timestamp,
            ),
        )
        for question in db.execute(
            "SELECT * FROM questions WHERE form_id=? ORDER BY position", (form_id,)
        ):
            db.execute(
                "INSERT INTO questions (id,form_id,position,title,type,description,required,options,allow_multiple) VALUES(?,?,?,?,?,?,?,?,?)",
                (
                    uid(),
                    new_id,
                    question["position"],
                    question["title"],
                    question["type"],
                    question["description"],
                    question["required"],
                    question["options"],
                    question["allow_multiple"],
                ),
            )
        return form_json(db, find_form(db, new_id, creator["id"]))


@app.delete("/api/forms/{form_id}")
def delete_form(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, bool]:
    with connect() as db:
        find_form(db, form_id, creator["id"])
        db.execute("DELETE FROM forms WHERE id=?", (form_id,))
    return {"deleted": True}


@app.post("/api/forms/{form_id}/publish")
def publish_form(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        row = find_form(db, form_id, creator["id"])
        if not db.execute(
            "SELECT COUNT(*) FROM questions WHERE form_id=?", (form_id,)
        ).fetchone()[0]:
            raise HTTPException(400, "Add at least one question before publishing")
        slug = row["slug"] or f"{slugify(row['name'])}-{form_id[:6]}"
        db.execute(
            "UPDATE forms SET status='published', slug=?, updated_at=? WHERE id=?",
            (slug, now(), form_id),
        )
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.post("/api/forms/{form_id}/unpublish")
def unpublish_form(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        find_form(db, form_id, creator["id"])
        db.execute(
            "UPDATE forms SET status='draft', updated_at=? WHERE id=?", (now(), form_id)
        )
        return form_json(db, find_form(db, form_id, creator["id"]))


@app.get("/api/public/{slug}")
def public_form(slug: str) -> dict[str, Any]:
    with connect() as db:
        row = db.execute(
            "SELECT * FROM forms WHERE slug=? AND status='published'", (slug,)
        ).fetchone()
        if not row:
            raise HTTPException(404, "This form is unavailable")
        result = form_json(db, row)
        return {
            "id": result["id"],
            "name": result["name"],
            "slug": result["slug"],
            "questions": result["questions"],
        }


def validate_answer(question: dict[str, Any], value: Any) -> None:
    empty = (
        value is None
        or value == ""
        or (isinstance(value, str) and not value.strip())
        or (isinstance(value, list) and not value)
    )
    if question["required"] and empty:
        raise HTTPException(422, f"{question['title']} is required")
    if empty:
        return
    kind = question["type"]
    if kind == "email" and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", str(value)):
        raise HTTPException(422, f"Enter a valid email for: {question['title']}")
    if kind == "number":
        try:
            if not math.isfinite(float(value)):
                raise ValueError
        except (ValueError, TypeError):
            raise HTTPException(422, f"Enter a number for: {question['title']}")
    if kind == "multiple_choice" and question.get("allowMultiple"):
        options = [str(option) for option in question["options"]]
        if (
            not isinstance(value, list)
            or any(str(item) not in options for item in value)
            or len({str(item) for item in value}) != len(value)
        ):
            raise HTTPException(422, f"Choose valid options for: {question['title']}")
    elif kind in {"multiple_choice", "dropdown", "yes_no", "rating"}:
        options = question["options"]
        if isinstance(value, list) or str(value) not in [
            str(option) for option in options
        ]:
            raise HTTPException(
                422, f"Choose one of the listed options for: {question['title']}"
            )


@app.post("/api/public/{slug}/responses")
def submit_response(slug: str, payload: PublicSubmission) -> dict[str, Any]:
    with connect() as db:
        form = db.execute(
            "SELECT * FROM forms WHERE slug=? AND status='published'", (slug,)
        ).fetchone()
        if not form:
            raise HTTPException(404, "This form is unavailable")
        questions = [
            question_json(row)
            for row in db.execute(
                "SELECT * FROM questions WHERE form_id=? ORDER BY position",
                (form["id"],),
            )
        ]
        for question in questions:
            validate_answer(question, payload.answers.get(question["id"]))
        response_id, submitted_at = uid(), now()
        db.execute(
            "INSERT INTO responses VALUES(?,?,?)",
            (response_id, form["id"], submitted_at),
        )
        by_id = {question["id"]: question for question in questions}
        for question_id, question in by_id.items():
            value = payload.answers.get(question_id)
            db.execute(
                "INSERT INTO answers VALUES(?,?,?,?,?,?)",
                (
                    uid(),
                    response_id,
                    question_id,
                    question["title"],
                    question["position"],
                    json.dumps(value),
                ),
            )
        return {"id": response_id, "submittedAt": submitted_at}


@app.get("/api/forms/{form_id}/responses")
def list_responses(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> list[dict[str, Any]]:
    with connect() as db:
        find_form(db, form_id, creator["id"])
        rows = db.execute(
            "SELECT * FROM responses WHERE form_id=? ORDER BY submitted_at DESC",
            (form_id,),
        ).fetchall()
        output = []
        for response in rows:
            answers = db.execute(
                "SELECT question_id, question_title, question_position, value FROM answers WHERE response_id=? ORDER BY question_position",
                (response["id"],),
            ).fetchall()
            output.append(
                {
                    "id": response["id"],
                    "submittedAt": response["submitted_at"],
                    "answers": {
                        a["question_id"]: json.loads(a["value"]) for a in answers
                    },
                    "answerList": [
                        {
                            "questionId": a["question_id"],
                            "question": a["question_title"],
                            "value": json.loads(a["value"]),
                        }
                        for a in answers
                    ],
                }
            )
        return output


@app.get("/api/forms/{form_id}/stats")
def form_stats(
    form_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        form = find_form(db, form_id, creator["id"])
        questions = db.execute(
            "SELECT * FROM questions WHERE form_id=? ORDER BY position", (form_id,)
        ).fetchall()
        total = db.execute(
            "SELECT COUNT(*) FROM responses WHERE form_id=?", (form_id,)
        ).fetchone()[0]
        stats = []
        for question in questions:
            values = [
                value
                for row in db.execute(
                    "SELECT a.value FROM answers a JOIN responses r ON r.id=a.response_id WHERE r.form_id=? AND a.question_id=?",
                    (form_id, question["id"]),
                )
                if (value := json.loads(row[0])) not in (None, "")
                and not (isinstance(value, list) and not value)
            ]
            counts: dict[str, int] = {}
            if question["type"] in {"multiple_choice", "dropdown", "yes_no", "rating"}:
                for value in values:
                    choices = (
                        value
                        if question["type"] == "multiple_choice"
                        and question["allow_multiple"]
                        and isinstance(value, list)
                        else [value]
                    )
                    for choice in choices:
                        counts[str(choice)] = counts.get(str(choice), 0) + 1
            stats.append(
                {
                    "questionId": question["id"],
                    "title": question["title"],
                    "type": question["type"],
                    "count": len(values),
                    "counts": counts,
                    "values": values,
                }
            )
        return {"formId": form["id"], "responseCount": total, "questions": stats}


@app.get("/api/responses/{response_id}")
def get_response(
    response_id: str, creator: dict[str, str] = Depends(require_user)
) -> dict[str, Any]:
    with connect() as db:
        response = db.execute(
            "SELECT r.* FROM responses r JOIN forms f ON f.id=r.form_id WHERE r.id=? AND f.owner_id=?",
            (response_id, creator["id"]),
        ).fetchone()
        if not response:
            raise HTTPException(404, "Response not found")
        answers = db.execute(
            "SELECT question_id, question_title, question_position, value FROM answers WHERE response_id=? ORDER BY question_position",
            (response_id,),
        ).fetchall()
        return {
            "id": response["id"],
            "formId": response["form_id"],
            "submittedAt": response["submitted_at"],
            "answers": [
                {
                    "questionId": a["question_id"],
                    "question": a["question_title"],
                    "value": json.loads(a["value"]),
                }
                for a in answers
            ],
        }

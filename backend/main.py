from __future__ import annotations

import json
import os
import re
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from google import genai
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv


load_dotenv(Path(__file__).with_name(".env"))

DB_PATH = Path(os.getenv("DATABASE_PATH", Path(__file__).with_name("typeform.db")))
QUESTION_TYPES = {"short_text", "long_text", "multiple_choice", "dropdown", "email", "number", "yes_no", "rating"}


def now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def uid() -> str:
    return str(uuid.uuid4())


def connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(DB_PATH)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "my-form"


def init_db() -> None:
    with connect() as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS forms (
            id TEXT PRIMARY KEY,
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
            options TEXT NOT NULL DEFAULT '[]'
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
        """)
        # Keep submitted answers even if a creator later removes their question.
        columns = {row["name"] for row in db.execute("PRAGMA table_info(answers)")}
        if "question_title" not in columns:
            db.execute("ALTER TABLE answers RENAME TO answers_legacy")
            db.execute("""CREATE TABLE answers (
                id TEXT PRIMARY KEY,
                response_id TEXT NOT NULL REFERENCES responses(id) ON DELETE CASCADE,
                question_id TEXT NOT NULL,
                question_title TEXT NOT NULL,
                question_position INTEGER NOT NULL,
                value TEXT NOT NULL
            )""")
            db.execute("""INSERT INTO answers (id,response_id,question_id,question_title,question_position,value)
                SELECT a.id,a.response_id,a.question_id,COALESCE(q.title,'Previous question'),COALESCE(q.position,0),a.value
                FROM answers_legacy a LEFT JOIN questions q ON q.id=a.question_id""")
            db.execute("DROP TABLE answers_legacy")
            db.execute("CREATE INDEX IF NOT EXISTS answers_response ON answers(response_id)")
        if db.execute("SELECT COUNT(*) FROM forms").fetchone()[0] == 0:
            seed(db)


def seed(db: sqlite3.Connection) -> None:
    demo_forms = [
        {
            "name": "Customer feedback",
            "published": True,
            "questions": [
                ("How was your experience with us?", "rating", "Your feedback helps us make things better.", True, ["1", "2", "3", "4", "5"]),
                ("What did you enjoy the most?", "multiple_choice", "Choose the part that stood out.", True, ["The product", "Customer support", "Fast delivery", "Something else"]),
                ("Anything else you would like us to know?", "long_text", "", False, []),
                ("What is your email address?", "email", "Only if you would like us to follow up.", False, []),
            ],
            "responses": [
                ["5", "The product", "Really easy to use.", "sam@example.com"],
                ["4", "Fast delivery", "Everything arrived on time.", "alex@example.com"],
                ["5", "Customer support", "Great help from the team.", "jules@example.com"],
            ],
        },
        {
            "name": "Event registration",
            "published": True,
            "questions": [
                ("What should we call you?", "short_text", "", True, []),
                ("Which session are you joining?", "dropdown", "Select one session.", True, ["Design systems", "AI and product", "Building in public"]),
                ("How many guests are coming with you?", "number", "Including yourself.", True, []),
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
        db.execute("INSERT INTO forms VALUES(?,?,?,?,?,?)", (form_id, item["name"], slug, "published" if item["published"] else "draft", timestamp, timestamp))
        question_ids: list[str] = []
        for position, (title, kind, description, required, options) in enumerate(item["questions"]):
            question_id = uid()
            question_ids.append(question_id)
            db.execute("INSERT INTO questions VALUES(?,?,?,?,?,?,?,?)", (question_id, form_id, position, title, kind, description, int(required), json.dumps(options)))
        for row in item["responses"]:
            response_id = uid()
            db.execute("INSERT INTO responses VALUES(?,?,?)", (response_id, form_id, timestamp))
            for position, ((title, _kind, _description, _required, _options), question_id, value) in enumerate(zip(item["questions"], question_ids, row)):
                db.execute("INSERT INTO answers VALUES(?,?,?,?,?,?)", (uid(), response_id, question_id, title, position, json.dumps(value)))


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


def question_json(row: sqlite3.Row) -> dict[str, Any]:
    return {
        "id": row["id"], "position": row["position"], "title": row["title"], "type": row["type"],
        "description": row["description"], "required": bool(row["required"]), "options": json.loads(row["options"]),
    }


def form_json(db: sqlite3.Connection, row: sqlite3.Row) -> dict[str, Any]:
    count = db.execute("SELECT COUNT(*) FROM responses WHERE form_id=?", (row["id"],)).fetchone()[0]
    questions = db.execute("SELECT * FROM questions WHERE form_id=? ORDER BY position", (row["id"],)).fetchall()
    return {"id": row["id"], "name": row["name"], "slug": row["slug"], "status": row["status"],
            "createdAt": row["created_at"], "updatedAt": row["updated_at"], "responseCount": count,
            "questions": [question_json(q) for q in questions]}


def find_form(db: sqlite3.Connection, form_id: str) -> sqlite3.Row:
    row = db.execute("SELECT * FROM forms WHERE id=?", (form_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Form not found")
    return row


app = FastAPI(title="Formflow API", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=os.getenv("FRONTEND_ORIGIN", "http://localhost:3000").split(","), allow_credentials=True, allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
def startup() -> None:
    init_db()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/ai/generate")
def generate_form_with_ai(payload: AiFormRequest) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(503, "AI setup is not finished yet. Add GEMINI_API_KEY to the backend environment first.")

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
                    },
                    "required": ["title", "type", "description", "required", "options"],
                },
            },
        },
        "required": ["name", "questions"],
    }
    instruction = (
        "Create a concise, welcoming Typeform-style questionnaire from the creator's request. "
        f"Return exactly {payload.question_count} useful questions. Keep wording clear and neutral. "
        "Use only the provided question types. Choice, dropdown, yes/no, and rating questions must include useful options. "
        "For yes/no use exactly Yes and No. For rating use 1 through 5. Do not include an introduction as a question. "
        f"Creator request: {payload.prompt.strip()}"
    )
    try:
        client = genai.Client(api_key=api_key)
        response = client.interactions.create(
            model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash"),
            input=instruction,
            response_format={"type": "text", "mime_type": "application/json", "schema": schema},
            store=False,
        )
        generated = json.loads(response.output_text or "{}")
        raw_questions = generated.get("questions", [])
        if not isinstance(raw_questions, list) or not raw_questions:
            raise ValueError("The model returned no questions")

        questions = []
        for item in raw_questions[:payload.question_count]:
            if not isinstance(item, dict):
                continue
            kind = item.get("type") if item.get("type") in QUESTION_TYPES else "short_text"
            options = item.get("options", [])
            if not isinstance(options, list):
                options = []
            options = [str(option).strip()[:100] for option in options[:8] if str(option).strip()]
            if kind == "yes_no":
                options = ["Yes", "No"]
            elif kind == "rating":
                options = ["1", "2", "3", "4", "5"]
            elif kind in {"multiple_choice", "dropdown"} and len(options) < 2:
                options = ["Option 1", "Option 2", "Option 3"]
            questions.append({
                "title": str(item.get("title", "" )).strip()[:220] or "What would you like to ask?",
                "type": kind,
                "description": str(item.get("description", "")).strip()[:300],
                "required": bool(item.get("required", True)),
                "options": options,
            })
        if not questions:
            raise ValueError("The model returned invalid questions")
        return {"name": str(generated.get("name", "New form")).strip()[:80] or "New form", "questions": questions}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, "Gemini could not draft this form. Try a shorter or clearer description.") from exc


@app.get("/api/forms")
def list_forms() -> list[dict[str, Any]]:
    with connect() as db:
        return [form_json(db, row) for row in db.execute("SELECT * FROM forms ORDER BY updated_at DESC")]


@app.post("/api/forms")
def create_form(payload: FormCreate) -> dict[str, Any]:
    form_id, timestamp = uid(), now()
    name = payload.name.strip() or "Untitled form"
    with connect() as db:
        db.execute("INSERT INTO forms VALUES(?,?,?,?,?,?)", (form_id, name, None, "draft", timestamp, timestamp))
        return form_json(db, find_form(db, form_id))


@app.get("/api/forms/{form_id}")
def get_form(form_id: str) -> dict[str, Any]:
    with connect() as db:
        return form_json(db, find_form(db, form_id))


@app.patch("/api/forms/{form_id}")
def update_form(form_id: str, payload: FormPatch) -> dict[str, Any]:
    with connect() as db:
        row = find_form(db, form_id)
        name = (payload.name or row["name"]).strip() or "Untitled form"
        db.execute("UPDATE forms SET name=?, updated_at=? WHERE id=?", (name, now(), form_id))
        return form_json(db, find_form(db, form_id))


@app.put("/api/forms/{form_id}/questions")
def replace_questions(form_id: str, payload: QuestionList) -> dict[str, Any]:
    with connect() as db:
        find_form(db, form_id)
        cleaned = []
        for item in payload.questions:
            kind = str(item.get("type", "short_text"))
            if kind not in QUESTION_TYPES:
                raise HTTPException(400, f"Unsupported question type: {kind}")
            title = str(item.get("title", "Question")).strip() or "Question"
            options = item.get("options", [])
            if not isinstance(options, list):
                options = []
            cleaned.append((str(item.get("id") or uid()), form_id, len(cleaned), title, kind,
                            str(item.get("description", "")), int(bool(item.get("required", False))), json.dumps(options)))
        db.execute("DELETE FROM questions WHERE form_id=?", (form_id,))
        for record in cleaned:
            db.execute("INSERT INTO questions VALUES(?,?,?,?,?,?,?,?)", record)
        db.execute("UPDATE forms SET updated_at=? WHERE id=?", (now(), form_id))
        return form_json(db, find_form(db, form_id))


@app.post("/api/forms/{form_id}/duplicate")
def duplicate_form(form_id: str) -> dict[str, Any]:
    with connect() as db:
        source = find_form(db, form_id)
        new_id, timestamp = uid(), now()
        db.execute("INSERT INTO forms VALUES(?,?,?,?,?,?)", (new_id, source["name"] + " copy", None, "draft", timestamp, timestamp))
        for question in db.execute("SELECT * FROM questions WHERE form_id=? ORDER BY position", (form_id,)):
            db.execute("INSERT INTO questions VALUES(?,?,?,?,?,?,?,?)", (uid(), new_id, question["position"], question["title"], question["type"], question["description"], question["required"], question["options"]))
        return form_json(db, find_form(db, new_id))


@app.delete("/api/forms/{form_id}")
def delete_form(form_id: str) -> dict[str, bool]:
    with connect() as db:
        find_form(db, form_id)
        db.execute("DELETE FROM forms WHERE id=?", (form_id,))
    return {"deleted": True}


@app.post("/api/forms/{form_id}/publish")
def publish_form(form_id: str) -> dict[str, Any]:
    with connect() as db:
        row = find_form(db, form_id)
        if not db.execute("SELECT COUNT(*) FROM questions WHERE form_id=?", (form_id,)).fetchone()[0]:
            raise HTTPException(400, "Add at least one question before publishing")
        slug = row["slug"] or f"{slugify(row['name'])}-{form_id[:6]}"
        db.execute("UPDATE forms SET status='published', slug=?, updated_at=? WHERE id=?", (slug, now(), form_id))
        return form_json(db, find_form(db, form_id))


@app.post("/api/forms/{form_id}/unpublish")
def unpublish_form(form_id: str) -> dict[str, Any]:
    with connect() as db:
        db.execute("UPDATE forms SET status='draft', updated_at=? WHERE id=?", (now(), form_id))
        return form_json(db, find_form(db, form_id))


@app.get("/api/public/{slug}")
def public_form(slug: str) -> dict[str, Any]:
    with connect() as db:
        row = db.execute("SELECT * FROM forms WHERE slug=? AND status='published'", (slug,)).fetchone()
        if not row:
            raise HTTPException(404, "This form is unavailable")
        result = form_json(db, row)
        return {"id": result["id"], "name": result["name"], "slug": result["slug"], "questions": result["questions"]}


def validate_answer(question: dict[str, Any], value: Any) -> None:
    if question["required"] and (value is None or value == ""):
        raise HTTPException(422, f"{question['title']} is required")
    if value in (None, ""):
        return
    kind = question["type"]
    if kind == "email" and not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", str(value)):
        raise HTTPException(422, f"Enter a valid email for: {question['title']}")
    if kind == "number":
        try:
            float(value)
        except (ValueError, TypeError):
            raise HTTPException(422, f"Enter a number for: {question['title']}")
    if kind in {"multiple_choice", "dropdown", "yes_no", "rating"}:
        options = question["options"]
        if options and str(value) not in [str(option) for option in options]:
            raise HTTPException(422, f"Choose one of the listed options for: {question['title']}")


@app.post("/api/public/{slug}/responses")
def submit_response(slug: str, payload: PublicSubmission) -> dict[str, Any]:
    with connect() as db:
        form = db.execute("SELECT * FROM forms WHERE slug=? AND status='published'", (slug,)).fetchone()
        if not form:
            raise HTTPException(404, "This form is unavailable")
        questions = [question_json(row) for row in db.execute("SELECT * FROM questions WHERE form_id=? ORDER BY position", (form["id"],))]
        for question in questions:
            validate_answer(question, payload.answers.get(question["id"]))
        response_id, submitted_at = uid(), now()
        db.execute("INSERT INTO responses VALUES(?,?,?)", (response_id, form["id"], submitted_at))
        by_id = {question["id"]: question for question in questions}
        for question_id, question in by_id.items():
            value = payload.answers.get(question_id)
            db.execute("INSERT INTO answers VALUES(?,?,?,?,?,?)", (uid(), response_id, question_id, question["title"], question["position"], json.dumps(value)))
        return {"id": response_id, "submittedAt": submitted_at}


@app.get("/api/forms/{form_id}/responses")
def list_responses(form_id: str) -> list[dict[str, Any]]:
    with connect() as db:
        find_form(db, form_id)
        rows = db.execute("SELECT * FROM responses WHERE form_id=? ORDER BY submitted_at DESC", (form_id,)).fetchall()
        output = []
        for response in rows:
            answers = db.execute("SELECT question_id, question_title, question_position, value FROM answers WHERE response_id=? ORDER BY question_position", (response["id"],)).fetchall()
            output.append({"id": response["id"], "submittedAt": response["submitted_at"], "answers": {a["question_id"]: json.loads(a["value"]) for a in answers}, "answerList": [{"questionId": a["question_id"], "question": a["question_title"], "value": json.loads(a["value"])} for a in answers]})
        return output


@app.get("/api/forms/{form_id}/stats")
def form_stats(form_id: str) -> dict[str, Any]:
    with connect() as db:
        form = find_form(db, form_id)
        questions = db.execute("SELECT * FROM questions WHERE form_id=? ORDER BY position", (form_id,)).fetchall()
        total = db.execute("SELECT COUNT(*) FROM responses WHERE form_id=?", (form_id,)).fetchone()[0]
        stats = []
        for question in questions:
            values = [value for row in db.execute("SELECT a.value FROM answers a JOIN responses r ON r.id=a.response_id WHERE r.form_id=? AND a.question_id=?", (form_id, question["id"])) if (value := json.loads(row[0])) not in (None, "")]
            counts: dict[str, int] = {}
            if question["type"] in {"multiple_choice", "dropdown", "yes_no", "rating"}:
                for value in values:
                    counts[str(value)] = counts.get(str(value), 0) + 1
            stats.append({"questionId": question["id"], "title": question["title"], "type": question["type"], "count": len(values), "counts": counts, "values": values})
        return {"formId": form["id"], "responseCount": total, "questions": stats}


@app.get("/api/responses/{response_id}")
def get_response(response_id: str) -> dict[str, Any]:
    with connect() as db:
        response = db.execute("SELECT * FROM responses WHERE id=?", (response_id,)).fetchone()
        if not response:
            raise HTTPException(404, "Response not found")
        answers = db.execute("SELECT question_id, question_title, question_position, value FROM answers WHERE response_id=? ORDER BY question_position", (response_id,)).fetchall()
        return {"id": response["id"], "formId": response["form_id"], "submittedAt": response["submitted_at"], "answers": [{"questionId": a["question_id"], "question": a["question_title"], "value": json.loads(a["value"])} for a in answers]}

# ExamForge

Examination system with:

- Multiple choice
- Plain text answers
- Runnable code (Java · Python · JavaScript)
- Continuous autosave (Postgres) so student scripts are not lost
- **AI for lecturers only** (upload notes → draft exam)
- **No AI on the student side**

## Quick start (production-style, Render)

1. Create a free Postgres DB (Neon or Render Postgres). Copy its connection string -> `DATABASE_URL`.
2. Push `render.yaml` to GitHub and create a Render **Docker** service from it. Set `DATABASE_URL`, `GROQ_API_KEY`.
3. First deploy auto-runs `prisma db push` and starts Next on `$PORT`. Check `/api/health` → `{"status":"ok","db":"ok"}`.
4. Seed demo data once (Render Shell): `npm run db:seed && npm run db:seed-demo`

Local-dev (with the same Postgres URL in `.env`) is identical: `npm run dev` → http://localhost:3010

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Lecturer | `lecturer@examforge.app` | `lecturer123` |
| Student | `student1@examforge.app` | `student123` |

Published demo join codes: **`COS101-DEMO`**, **`JAVA-PYTHON`**, **`COS201-SPRINT`**, **`COS301-SQL`**, **`WEB101-FRONT`**
Lecturer draft (publish to enable): **`COS102-AI`**

## Lecturer AI

1. Add `GROQ_API_KEY` in env
2. Log in as lecturer → **AI Upload**
3. Paste notes / upload `.txt` / `.md` → Generate draft → edit → publish

Students never get AI endpoints or AI UI.

## Student flow

1. Log in as student → **Join exam** → paste code (e.g. `JAVA-PYTHON`)
2. Answer MCQ / text / code
3. Use **Run sample tests** for code questions (stdin/stdout based)
4. Answers autosave every ~12s and on blur
5. Final submit grades MCQ + code automatically; text is lecturer-graded

## Env

Copy `.env.example` → `.env`:

```env
DATABASE_URL="postgresql://user:password@host/db?sslmode=require"
AUTH_SECRET="change-me"
GROQ_API_KEY="optional-for-lecturer-ai"
CODE_RUN_TIMEOUT_MS=10000
```

## Notes

- Code execution uses the server's `node` / `python3` / `javac` with timeouts — all three runtimes are installed in the Docker image for Render.
- Hidden tests are never sent to the browser
- Persistence is Postgres (Neon / Render Postgres). SQLite was local-only and was removed.

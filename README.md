# Varendra University AI Knowledge Assistant

An AI-powered, Retrieval-Augmented Generation (RAG) web application that answers questions about **Varendra University, Rajshahi, Bangladesh** — in **English and Bangla** — grounded exclusively in documents uploaded by administrators.

| Module | Description |
| --- | --- |
| **Admin Panel** | Secure dashboard to log in, upload, manage, update and delete university documents. |
| **Public AI Chat** | Modern conversational interface with source citations for students, faculty and visitors. |

---

## Architecture (Vercel Services)

The project is a monorepo deployed as **one Vercel project with two services** (verified against the current Vercel documentation — see [Services](https://vercel.com/docs/services) and [Python on Vercel](https://vercel.com/docs/functions/runtimes/python)):

```
React Frontend (Vite)  ──►  Vercel Hosting
        │
        └── /api/*  ──►  FastAPI (Vercel Python Function)
                              │
              ┌───────────────┼────────────────┐
              ▼               ▼                ▼
     Supabase PostgreSQL  Supabase Storage  Qdrant Cloud
      (admins, docs,       (original         (chunk embeddings,
       jobs, chat)          files)            cosine search)
                              │
                              ▼
                     Gemini API (grounded answers)
                              │
                              ▼
                     Hosted multilingual embeddings (EN + BN)
```

Request flow:

1. **Admin** uploads a document → validated → stored in Supabase Storage → metadata in PostgreSQL.
2. Text is extracted (PDF/DOCX/TXT/MD) → cleaned → chunked (~800 tokens, 150 overlap) → embedded with a hosted multilingual model → vectors + metadata stored in Qdrant Cloud.
3. **Visitor** asks a question → question embedded → cosine similarity top-K search in Qdrant → relevant chunks become context → Gemini generates a grounded answer → answer returned with **source citations**.

The backend is **stateless**: no local files, no local vector DB, no running background workers. All persistent data lives in external cloud services.

---

## Repository structure

```
varendra-ai-assistant/
├── frontend/                  # React + TypeScript + Vite + Tailwind CSS + shadcn/ui
│   └── src/
│       ├── components/        # UI primitives (ui/) + chat/admin components
│       ├── pages/             # ChatPage, NotFoundPage, admin/* pages
│       ├── layouts/           # AuthLayout (login), AdminLayout (sidebar shell)
│       ├── contexts/          # AuthContext (session), I18nContext (EN/BN)
│       ├── services/api.ts    # Axios API client (all endpoints typed)
│       ├── routes/            # Route definitions + ProtectedRoute guard
│       └── types/             # TypeScript types (kept in sync with api/schemas.py)
├── api/                       # FastAPI backend (Vercel service root)
│   ├── index.py               # Vercel entrypoint (app) + /api/health
│   ├── config.py              # Typed settings (env-driven)
│   ├── database.py            # SQLAlchemy engine/session (serverless-safe)
│   ├── models.py              # ORM models (PostgreSQL)
│   ├── schemas.py             # Pydantic request/response schemas
│   ├── dependencies.py        # Auth + DB dependencies
│   ├── security.py            # Argon2, JWT, rate limiters
│   ├── utils.py               # Language detection, filename sanitizing
│   ├── auth.py                # /api/auth/* routes
│   ├── dashboard.py           # /api/admin/dashboard/*, chat-logs, system/status
│   ├── documents.py           # /api/admin/documents/* routes
│   ├── chat.py                # /api/chat route
│   ├── services/              # Business logic (modular, swappable)
│   │   ├── document_processing.py   # extract → clean → chunk
│   │   ├── embedding_service.py     # hosted multilingual embeddings
│   │   ├── vector_service.py        # Qdrant CRUD
│   │   ├── retrieval_service.py     # cosine similarity search
│   │   ├── llm_service.py           # Gemini answer generation
│   │   └── storage_service.py       # Supabase Storage
│   ├── scripts/               # create_admin.py (secure provisioning)
│   ├── requirements.txt       # Python dependencies (service root)
│   └── .python-version        # Python 3.12 for the Vercel service build
├── tests/
│   ├── smoke_live.py          # 24-check live API suite
│   └── check_migration.py     # verifies the Alembic initial migration
├── alembic/ + alembic.ini     # Database migrations (initial schema committed)
├── vercel.json                # Services, routing, function config
├── DEPLOYMENT.md              # Full Vercel + Supabase + Qdrant + Gemini guide
├── .env.example               # All required environment variables
└── requirements.txt           # Root convenience (-r api/requirements.txt)
```

> **Why `api/requirements.txt`?** In Vercel Services mode each service builds from its own `root`, so Python dependencies must live inside the backend service root (`api/`). The root `requirements.txt` simply includes it for local convenience.

---

## Local development

### Prerequisites

- **Node.js 20+** (frontend)
- **Python 3.12+** (backend; Vercel runs 3.12)
- A `.env` file: `copy .env.example .env` and fill in values (see below)

### Backend

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd api
uvicorn index:app --reload --port 8000
```

API docs: <http://localhost:8000/api/docs> · Health: <http://localhost:8000/api/health>

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173> — Vite proxies `/api/*` to the backend on port 8000.

### First-time setup

1. Create `.env` from `.env.example` and add your Supabase, Qdrant Cloud and Gemini credentials.
2. Create the admin account (no public registration exists):

   ```powershell
   python api/scripts/create_admin.py --email admin@vu.edu.bd --password "STRONG_PASSWORD"
   ```

3. Tables are created automatically on first start (`AUTO_CREATE_TABLES=true`) or via `alembic upgrade head`.

---

## Environment variables

See [`.env.example`](.env.example) for the complete list. Summary:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase PostgreSQL (`postgresql+psycopg://...`) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | File storage |
| `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION_NAME` | Vector database |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Answer generation (never exposed to the browser) |
| `EMBEDDING_MODEL`, `EMBEDDING_DIMENSION` | Hosted multilingual embedding model |
| `JWT_SECRET_KEY`, `JWT_EXPIRE_MINUTES` | Admin authentication |
| `FRONTEND_URL`, `CORS_ORIGINS` | Browser origin allow-list |
| `TOP_K`, `SIMILARITY_THRESHOLD` | Retrieval tuning |

Never commit real secrets. Configure them in **Vercel → Project → Settings → Environment Variables** for Production, Preview and Development.

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the full step-by-step Vercel + Supabase + Qdrant + Gemini guide (GitHub integration, environment variables, troubleshooting).

Quick version:

1. Push this repository to GitHub.
2. Import it at <https://vercel.com/new> — `vercel.json` configures both services automatically.
3. Set the environment variables for Production/Preview/Development.
4. Deploy. API routes live under `/api/*`, everything else serves the React SPA (refresh-safe routing).

---

## License

Private — Varendra University.

# Deployment Guide — Varendra University AI Knowledge Assistant

End-to-end instructions for deploying to **Vercel** with **Supabase** (PostgreSQL + Storage),
**Qdrant Cloud** (vectors) and the **Gemini API** (embeddings + grounded answers).

---

## 0. What you need

| Service | Free tier covers… | Where to sign up |
| --- | --- | --- |
| **GitHub** | Hosting the repository | <https://github.com> |
| **Vercel** | Hosting + Python functions | <https://vercel.com/new> |
| **Supabase** | PostgreSQL DB + file storage (1 GB) | <https://supabase.com> |
| **Qdrant Cloud** | Managed vector DB (free cluster) | <https://cloud.qdrant.io> |
| **Google AI Studio** | Gemini API key | <https://aistudio.google.com/apikey> |

---

## 1. Supabase — database + storage

1. Create a new project (region: **Singapore** or **Mumbai** is closest to Bangladesh).
2. Copy the connection string:
   - **Project Settings → Database → Connection string → URI (pooler)**
   - It looks like: `postgresql://postgres.xxxx:PASSWORD@aws-0-….pooler.supabase.com:6543/postgres`
   - For Vercel use the **pooler (port 6543)** URL and the `postgresql+psycopg://` scheme:
     `postgresql+psycopg://postgres.xxxx:PASSWORD@aws-0-….pooler.supabase.com:6543/postgres`
3. Create the storage bucket:
   - **Storage → New bucket → Name:** `vu-documents` → **Public bucket: OFF** → Save.
   - Copy the **service role key** from **Project Settings → API** (`service_role` secret).
4. Tables: either let the app auto-create them on first run (`AUTO_CREATE_TABLES=true`, default),
   or generate a migration locally (see §6).

Environment values gathered:

```
DATABASE_URL=postgresql+psycopg://…
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ…
SUPABASE_STORAGE_BUCKET=vu-documents
```

---

## 2. Qdrant Cloud — vector database

1. Sign in at <https://cloud.qdrant.io> → **Create cluster** (free tier, e.g. `vu-assistant`).
2. Open the cluster → **API Keys** → create a key.
3. Copy the **HTTPS endpoint** and the key:

```
QDRANT_URL=https://xxxx-xxxx-xxxx.aws.cloud.qdrant.io:6333
QDRANT_API_KEY=eyJ…
QDRANT_COLLECTION_NAME=vu_knowledge
```

> The collection is created automatically on first document upload
> (3072 dimensions, cosine distance — matches `gemini-embedding-001`).

---

## 3. Gemini API — embeddings + answers

1. Get a key at <https://aistudio.google.com/apikey>.
2. Environment values:

```
GEMINI_API_KEY=AIza…
GEMINI_MODEL=gemini-2.5-flash
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMENSION=3072
```

> The same embedding model is used for documents **and** queries, so vectors are
> always comparable. The API key never leaves the backend.

---

## 4. Secrets and CORS

```
# Generate a strong JWT secret (PowerShell):
[Convert]::ToBase64String((1..64 | ForEach-Object { Get-Random -Maximum 256 }))
JWT_SECRET_KEY=<paste>
JWT_EXPIRE_MINUTES=720

# Browser origins allowed to call the API:
FRONTEND_URL=https://your-app.vercel.app
CORS_ORIGINS=https://your-app.vercel.app,http://localhost:5173
```

Local development works **without any cloud keys**: the backend falls back to
SQLite, local-disk storage and a local Qdrant path (development only — production
fails fast with a clear error if a required key is missing).

---

## 5. Deploy to Vercel

1. Push the repository to GitHub:

   ```powershell
   git init
   git add .
   git commit -m "Varendra University AI Knowledge Assistant"
   git branch -M main
   git remote add origin https://github.com/<you>/varendra-ai-assistant.git
   git push -u origin main
   ```

2. Import the repo at <https://vercel.com/new>. `vercel.json` already defines the
   two services (`frontend/` → Vite, `api/` → FastAPI) and the rewrites, so no
   extra configuration is required:

   | Route | Target |
   | --- | --- |
   | `/api/*` | FastAPI service (`api/index.py:app`) |
   | `/*` | React SPA (refresh-safe deep links) |

3. Open **Project → Settings → Environment Variables** and add every variable from
   `.env.example` for **Production, Preview and Development**, then **Deploy**.

4. Verify the deployment:
   - `https://<your-app>.vercel.app/api/health` → `{"status":"ok", …}`
   - `https://<your-app>.vercel.app/api/docs` → Swagger UI

### Create the first admin (on Vercel)

Local CLI against the production database:

```powershell
$env:DATABASE_URL = "<your supabase pooler URL>"
python api/scripts/create_admin.py --email admin@vu.edu.bd --password "STRONG_PASSWORD" --name "Administrator"
```

Or run it once locally with `DATABASE_URL` pointed at production. There is
**no public registration endpoint** — accounts only exist through this script.

---

## 6. Database migrations (optional)

Tables auto-create on startup by default. For controlled schema changes:

```powershell
# Generate an initial migration from the models
alembic revision --autogenerate -m "initial schema"
# Apply it (against DATABASE_URL)
alembic upgrade head
```

Then set `AUTO_CREATE_TABLES=false` to rely on Alembic only.

---

## 7. Post-deploy checklist

1. **Login** at `/admin/login` with the admin you created.
2. **Upload** a small PDF → status becomes **Processed** with N chunks.
3. **Chat Preview** in the admin panel → ask a question about the document →
   you should get a grounded answer with source cards.
4. **Bangla test**: ask a question in Bangla → answer should be in Bangla.
5. **Activity Logs** → your conversation appears there.
6. Open the **public site** (`/`) in a private window → the chat works without auth.

---

## 8. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| `503 Search unavailable: …` on chat | `QDRANT_URL`/`QDRANT_API_KEY` missing or wrong, or the cluster is asleep. |
| Upload status **Failed** with “Embedding API key not configured” | Set `GEMINI_API_KEY` (or `EMBEDDING_API_KEY`) in Vercel env vars and redeploy. |
| “Supabase Storage upload failed (403)” | Bucket name mismatch (`SUPABASE_STORAGE_BUCKET`) or service-role key missing/rotated. |
| `401` right after login | `JWT_SECRET_KEY` changed between instances — set one stable value for all environments. |
| Login rate-limited (`429`) | Expected: 10 attempts / 5 min / IP. Wait, or redeploy to reset in-memory counters. |
| Tables missing (`relation does not exist`) | Keep `AUTO_CREATE_TABLES=true` or run `alembic upgrade head`. |
| CORS error in browser | `CORS_ORIGINS` must include the exact origin (https, no trailing slash). |
| Documents upload but chat says it can’t find info | The document may have failed embedding — check **Knowledge Base** status and `processing_error`. |
| 500 with empty body | Check **Vercel → Logs** for the Python traceback (secrets are never returned to clients). |
| Scanned PDF → “No extractable text” | The file has no text layer; upload a text-based export instead (OCR is out of scope). |

---

## 9. Local production-like check

```powershell
# Backend
cd api
$env:ENVIRONMENT="production"; $env:AUTO_CREATE_TABLES="true"
uvicorn index:app --port 8000

# Frontend (separate terminal)
cd frontend
npm run build
npm run preview
```

Run the live API test suite against the server:

```powershell
python tests/smoke_live.py http://127.0.0.1:8000
```

Expected: **24 passed, 0 failed** (cloud-dependent checks degrade gracefully
with explicit 502/503 responses when keys are absent).

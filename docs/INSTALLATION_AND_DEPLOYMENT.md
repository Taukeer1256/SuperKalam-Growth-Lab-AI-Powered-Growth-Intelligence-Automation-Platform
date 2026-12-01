# Installation & Deployment Guide — SuperKalam Growth Lab

## 1. Prerequisites
- **Python 3.12+**
- **Node.js 20+ / 22+** and `npm`
- **Optional**: [Ollama](https://ollama.com) (`ollama pull qwen2.5:3b`) for local LLM inference
- **Optional**: Docker & Docker Compose (for containerized run or self-hosted n8n)

> **Offline Demo Mode**: Neither Ollama nor n8n is required to run the core application. When Ollama is not detected at `http://localhost:11434`, the backend transparently activates labeled template/rule-based fallback responses.

---

## 2. Local Development Setup

### Step 1: Environment Configuration
```bash
cp .env.example .env
```
Default values work out of the box with local SQLite (`backend/growthlab.db`) and `DEMO_MODE=true`.

### Step 2: Backend Setup & Database Seeding
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1      # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
python -m scripts.seed --reset
uvicorn app.main:app --reload --port 8000
```
- Backend API: `http://localhost:8000`
- Interactive Swagger Docs: `http://localhost:8000/docs`

### Step 3: Frontend Setup
```powershell
cd frontend
npm install
npm run dev
```
- Frontend Dashboard: `http://localhost:3000`

### Step 4: Optional Local AI (Ollama)
```bash
ollama serve
ollama pull qwen2.5:3b
```
Visit `/settings` in the dashboard and click **Re-check Ollama** to confirm `active_mode: ollama_live`.

---

## 3. Docker Compose Deployment (Free Local Stack)
```bash
docker compose up --build
```
To also launch self-hosted **n8n** alongside backend and frontend:
```bash
docker compose --profile automation up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000`
- n8n (when `--profile automation` is active): `http://localhost:5678`

---

## 4. Free Zero-Credit-Card Public Portfolio Deployment (Render + Vercel)

You can deploy both backend and frontend **100% free with zero credit card required** directly from your GitHub repository:

### Step A: Deploy FastAPI Backend on Render Free Tier
1. Create a free account at [render.com](https://render.com) using GitHub (no card required for Free Web Services).
2. Click **New + → Blueprint** (or **New Web Service**) and select `Taukeer1256/SuperKalam-Growth-Lab-AI-Powered-Growth-Intelligence-Automation-Platform`.
3. Render automatically reads `render.yaml` (`rootDir: backend`, `plan: free`, `READ_ONLY_MODE=true`, `DEMO_MODE=true`, `AI_PROVIDER=demo`).
   - On startup, FastAPI automatically creates the SQLite database and deterministically seeds the 95-day synthetic dataset, 35 UPSC questions, 15 proposed experiments, and 6 competitor templates.
   - *(Note: Render Free services spin down after 15 minutes of inactivity and wake in ~30–50 seconds on the first request.)*
4. Copy your Render service URL (e.g., `https://superkalam-growth-lab-api.onrender.com`).

### Step B: Deploy Next.js Frontend on Vercel Hobby (Free)
1. Create a free account at [vercel.com](https://vercel.com) with GitHub (no credit card required).
2. Click **Add New → Project** and import your GitHub repo.
3. Set **Root Directory** to `frontend`.
4. Add Environment Variable:
   - `NEXT_PUBLIC_API_URL` = `https://superkalam-growth-lab-api.onrender.com` *(your exact Render URL without trailing slash)*
5. Click **Deploy**. Vercel builds and hosts your frontend on `https://<your-app>.vercel.app`.
6. *(Optional)* Update `CORS_ORIGINS` in Render to include your exact Vercel domain (note `render.yaml` already enables `CORS_ORIGIN_REGEX=https://.*\.vercel\.app`).

### Security Reminders for Public Hosting
- Keep `DEMO_MODE=true` and `READ_ONLY_MODE=true` (or add authentication before allowing public writes).
- **Never** expose your personal computer's local Ollama API (`localhost:11434`) publicly.
- Optional PostgreSQL upgrade: connect a free Neon/Supabase Postgres URL via `DATABASE_URL` and run `alembic upgrade head && python -m scripts.seed --reset`.

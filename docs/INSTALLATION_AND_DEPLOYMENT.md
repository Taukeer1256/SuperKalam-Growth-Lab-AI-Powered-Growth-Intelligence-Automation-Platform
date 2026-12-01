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

## 4. Hosted Portfolio Deployment Guidance
- **Frontend (e.g., Vercel / Netlify / Cloudflare Pages)**:
  - Set `NEXT_PUBLIC_API_URL` to your deployed HTTPS FastAPI backend URL.
  - Root directory: `frontend`, Build command: `npm run build`.
- **Backend (e.g., Render / Railway / Fly.io / Self-Hosted VPS)**:
  - Keep `DEMO_MODE=true`.
  - For public portfolio demos, set `READ_ONLY_MODE=true` or add authentication before allowing public database writes.
  - **Never** expose your personal computer's local Ollama API (`localhost:11434`) to the public internet.
  - **PostgreSQL Option**: Provide a managed PostgreSQL `DATABASE_URL` (`postgresql+psycopg://...`) and run `alembic upgrade head && python -m scripts.seed --reset`.

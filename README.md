# AI Log Medic v2.0 — Real-Time SRE Observability & Hybrid RAG Auto-Remediation

**AI Log Medic** is a full-stack Site Reliability Engineering (SRE) observability and automated incident response platform. It streams live server telemetry over WebSockets (`Socket.io`), denoises incoming stack traces, retrieves verified internal runbooks using **Hybrid RAG (Multi-Vector Dense Embeddings + Okapi BM25 merged with Reciprocal Rank Fusion)**, enforces an **anti-hallucination confidence guardrail (`< 35%`)**, and uses **Gemini 2.5 Flash / Pro** to generate structured root-cause diagnostics and copy-ready remediation commands.

---

## System Architecture

```mermaid
flowchart LR
    A[Production Services / Simulator] -->|Socket.io / Webhook POST| B[Node.js + Express Backend]
    B -->|Live Stream| C[React + Tailwind SRE Dashboard]
    B -->|Error / Critical Event| D[Log Denoiser + Hybrid RRF Engine]
    D <-->|Multi-Vector + Okapi BM25| E[(runbooks.json Knowledge Base)]
    D -->|Top-K Runbooks + Confidence Guardrail| F[Gemini 2.5 Flash / Pro]
    F -->|Structured JSON Fix + Latency| B
    B -->|Persist Audit Record| G[(incidents.json)]
    B -->|Real-Time Diagnosis Push| C
```

---

## Key Engineering Highlights

- **Hybrid RAG with Reciprocal Rank Fusion (RRF):** Combines **Multi-Vector Dense Embeddings (`text-embedding-004` / `gemini-embedding-001`)** (separate symptom and root-cause vectors) with **Okapi BM25** lexical scoring so exact error codes (`Exit Code 137`, `P2024`, `ENOSPC`) and semantic descriptions both rank accurately.
- **Pre-Retrieval Log Denoising:** Strips volatile timestamps, IP addresses, hex memory pointers, and line numbers before generating query embeddings.
- **Confidence Threshold Guardrail (`< 35%`):** Blocks destructive restart/flush commands on unknown stack traces and switches to safe read-only diagnostic commands (`ps`, `ss`, `journalctl`).
- **Dual Reasoning Mode:** Switch dynamically between **Gemini 2.5 Flash** (sub-second real-time triage) and **Gemini 2.5 Pro** (deep multi-service root-cause reasoning).
- **Production Webhook API:** External Node.js, Python, or Linux servers can push real error logs to `POST /api/logs/ingest` authenticated via `x-api-key`.

---

## Quick Start (Local Setup)

### 1. Backend Setup
```bash
cd backend
npm install
```
Open `backend/.env` and add your Google AI Studio API key:
```env
PORT=5000
GEMINI_API_KEY=your_actual_gemini_api_key
INGEST_API_KEY=medic-secret-123
```
Start the backend server:
```bash
npm start
```

### 2. Frontend Setup
Open a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Cloud Deployment (Render + Vercel)

1. Push this repository to GitHub.
2. **Backend (Render):** Create a new Web Service pointing to `backend` (`npm install` / `npm start`) and set `GEMINI_API_KEY` + `INGEST_API_KEY` in Environment Variables.
3. **Frontend (Vercel):** Import the repo in Vercel with Root Directory set to `frontend`, add `VITE_API_URL=https://your-render-backend.onrender.com`, and deploy.

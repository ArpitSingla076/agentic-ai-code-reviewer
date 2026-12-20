# Agentic AI Code Reviewer

**AI-Powered GitHub Pull Request Analysis Platform** built with React, Node.js, Express, MongoDB, Octokit, ESLint, Zod, and Google Gemini.

> **Engineering philosophy:** AI findings are **potential issues**, never automatically confirmed vulnerabilities. Every report validates AI outputs against Zod schemas, grounds line numbers against unified diff hunks, pairs deterministic static analysis with LLM reasoning, and transparently documents what could not be analyzed.

---

## 1. Problem Statement

Manual pull request reviews are time-consuming and often miss subtle logical bugs, security patterns, or missing test scenarios. At the same time, basic single-prompt "AI reviewer" wrappers suffer from:
- Hallucinated line numbers and malformed outputs
- Duplicate or noisy warnings
- Blind trust in LLM output with no static checks
- Prompt-injection exposure from untrusted repository content
- No measurable evaluation of whether the reviewer actually works

This platform solves those gaps with a **structured, multi-stage review pipeline**, **read-only GitHub OAuth integration**, **live progress tracking**, and a **baseline vs. multi-stage evaluation harness**.

---

## 2. Key Features

- **Read-Only GitHub Integration:** OAuth 2.0 with signed CSRF `state`, AES-256-GCM encrypted token storage, repository search/sync, open PR listing, and unified diff inspection.
- **Hybrid Code Analysis:** Runs deterministic **ESLint `Linter` checks** and **custom rule checks** (secret detection with redaction, `eval`, `innerHTML`, `exec()`, empty `catch`, `debugger`) alongside **Google Gemini**.
- **7-Stage Multi-Stage Pipeline:** PR Understanding → Bug Detection → Security Analysis → Code Quality & Performance → Test Coverage → Validation & Deduplication → Final Report.
- **Async Execution & Real Progress Tracking:** `POST /api/reviews` returns `202 Accepted` and updates MongoDB at every real stage transition; the UI polls live status.
- **Interactive Dashboard & Analytics:** Recharts visualizations, KPI metrics, finding filters (severity, category, file), sorting, and review history strictly backed by MongoDB aggregations.
- **Evaluation & Benchmarking:** Compares single-pass baseline vs. multi-stage review across curated defect patterns using Precision, Recall, and F1 Score.
- **Security Hardened:** Helmet, scoped CORS, rate limiting, bcrypt password hashing, JWT auth, Zod validation, ownership checks on every resource, and prompt-injection delimiters.

---

## 3. Architecture

```mermaid
flowchart LR
  U["Developer Browser (React + Vite + Tailwind)"] -->|REST API + JWT| API["Express 5 API (ESM)"]
  API -->|OAuth + Read-Only Octokit| GH["GitHub REST API"]
  API -->|Mongoose ODM| DB["MongoDB Atlas (Free Tier)"]
  API -->|Async 202 Pipeline| ORCH["Multi-Stage Review Orchestrator"]
  ORCH --> STATIC["ESLint + Custom JS Rules"]
  ORCH --> AI["AI Provider Abstraction (Gemini)"]
  STATIC --> S6["Stage 6: Zod Validation, Diff Grounding & Dedup"]
  AI --> S6
  S6 --> S7["Stage 7: Final Report + Limitations"]
  S7 --> DB
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) and [AI_WORKFLOW.md](./AI_WORKFLOW.md) for deep dives.

---

## 4. Technology Stack (₹0 Free-Tier Target)

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 6, Tailwind CSS v4, JavaScript, React Router v7, Axios, Recharts, Lucide React |
| Backend | Node.js 22, Express 5 (ES Modules), JWT, `bcryptjs`, Helmet, `express-rate-limit`, Zod, Octokit (`@octokit/rest`), ESLint |
| Database | MongoDB Atlas (M0 Free Tier), Mongoose |
| AI | Google Gemini API via Google AI Studio (`@google/genai`, model configurable via `GEMINI_MODEL`) |
| Testing | Built-in Node.js test runner (`node --test`) |
| Deployment | Vercel (Frontend), Render Free Tier (Backend), MongoDB Atlas M0 (Database) |

---

## 5. Multi-Stage AI Workflow

1. **Fetch PR & Context Budget:** Filters lockfiles/assets, enforces file & diff size limits, logs skipped files.
2. **Deterministic Static Checks:** ESLint + custom rule checks on added diff lines (0 AI tokens; secrets redacted).
3. **Stage 1 — PR Understanding:** Purpose, summary, affected modules, change scope, dependencies.
4. **Stage 2 — Bug & Logic Detection:** Conditionals, null/undefined handling, loops, boundaries, state hazards.
5. **Stage 3 — Security Analysis:** Injection, XSS, auth/authz, hardcoded secrets, unsafe APIs.
6. **Stage 4 — Code Quality & Performance:** Readability, duplication, error handling, identifiable bottlenecks.
7. **Stage 5 — Test Coverage Analysis:** Missing tests, edge cases, regression risks (never claims execution).
8. **Stage 6 — Validation & Deduplication:** Zod per-finding validation, unified diff line verification, weak-evidence flagging, overlap merging.
9. **Stage 7 — Final Review Report:** Overall status (`Issues Found` / `Needs Attention` / `Looks Good`), findings, recommended tests, telemetry, and limitations.

---

## 6. Database Design

Collections in MongoDB (Mongoose models in `backend/src/models/`):
- **Users:** `name`, unique lowercase `email`, `passwordHash` (`select: false`), `githubId`, `githubUsername`, encrypted `githubAccessToken` (`select: false`), `githubConnectedAt`.
- **Repositories:** `userId`, `githubRepositoryId` (unique compound index), `name`, `fullName`, `description`, `defaultBranch`, `language`, `private`, `htmlUrl`.
- **PullRequests:** `repositoryId`, `number` (unique compound index), `githubPullRequestId`, `title`, `description`, `author`, `state`, `sourceBranch`, `targetBranch`, `changedFilesCount`, `htmlUrl`.
- **Reviews:** `userId`, `repositoryId`, `pullRequestId`, `status`, `reviewMode`, `prUnderstanding`, `validationStats`, `reviewSummary`, `overallStatus`, embedded `findings[]`, `recommendedTests[]`, `filesAnalyzed`, `skippedFiles[]`, `aiModel`, `totalAiRequests`, `tokenUsage`, `duration`, `limitations[]`, `pipelineProgress[]`.
- **EvaluationRuns:** `userId`, `aiModel`, `casesCount`, `durationMs`, `baseline`, `multiStage`, `caseResults[]`.

---

## 7. REST API Documentation

**Health**
- `GET /api/health` — service status, DB state, boolean integration readiness (no secrets).

**Auth**
- `POST /api/auth/register` — create account (`name`, `email`, `password`).
- `POST /api/auth/login` — authenticate and receive JWT.
- `GET /api/auth/me` — fetch authenticated user profile.

**GitHub (Read-Only, Authenticated)**
- `GET /api/github/connect` — generate GitHub OAuth URL with signed CSRF `state`.
- `GET /api/github/callback` — OAuth redirect handler (validates `state`, encrypts & stores token).
- `GET /api/github/status` — connection status & username.
- `POST /api/github/disconnect` — best-effort revocation & local credential removal.
- `GET /api/github/repositories?search=` — sync & list accessible repositories.
- `GET /api/github/repositories/:repositoryId/pulls` — sync & list open PRs (ownership checked).
- `GET /api/github/pulls/:pullRequestId` — PR metadata, changed files, diffs, skipped files.

**Reviews (Authenticated, Ownership Checked)**
- `POST /api/reviews` — launch async review (`{ pullRequestId, mode?: "multi_stage" | "baseline" }`) → `202 Accepted`.
- `GET /api/reviews` — list user's reviews.
- `GET /api/reviews/:reviewId` — full review report.
- `GET /api/reviews/:reviewId/status` — live pipeline stage progress.

**Analytics (Authenticated)**
- `GET /api/analytics/overview`
- `GET /api/analytics/severity`
- `GET /api/analytics/activity`

**Evaluation (Authenticated)**
- `GET /api/evaluation/dataset`
- `POST /api/evaluation/run` (`{ caseLimit?: 2 | 4 | 6 }`)
- `GET /api/evaluation/results`

---

## 8. Setup Instructions

### Prerequisites
- Node.js `>= 20` (tested on `v22.17.0`)
- MongoDB Atlas free-tier account
- GitHub OAuth App
- Google AI Studio API key

### Environment Variables
Copy `.env.example` → `.env` in both `backend/` and `frontend/`.

**`backend/.env`:**
- `PORT` (`5000`)
- `NODE_ENV` (`development` / `production`)
- `CLIENT_URL` (`http://localhost:5173` locally, your Vercel URL in prod)
- `MONGODB_URI` (MongoDB Atlas M0 connection string)
- `JWT_SECRET` (random 32+ byte secret)
- `JWT_EXPIRES_IN` (`7d`)
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`
- `GITHUB_CALLBACK_URL` (`http://localhost:5000/api/github/callback` locally, your Render URL + `/api/github/callback` in prod)
- `TOKEN_ENCRYPTION_KEY` (64 hex chars — generate via `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- `GEMINI_API_KEY` (from Google AI Studio)
- `GEMINI_MODEL` (e.g., `gemini-2.5-flash`)

**`frontend/.env`:**
- `VITE_API_BASE_URL` (leave empty locally to use Vite's `/api` proxy; set to your Render backend URL in Vercel)

### GitHub OAuth App Setup
1. GitHub → **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set **Homepage URL** to `http://localhost:5173` (or your Vercel URL).
3. Set **Authorization callback URL** to `http://localhost:5000/api/github/callback` (or your Render URL + `/api/github/callback`).

### Gemini API Setup
1. Visit **Google AI Studio** (`https://aistudio.google.com/apikey`).
2. Create a free-tier API key and set `GEMINI_API_KEY` in `backend/.env`.

### Local Installation & Run
```powershell
# Backend
cd backend
npm install
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

### Running Tests
```powershell
cd backend && npm test    # 18 automated backend tests (node --test)
cd frontend && npm test   # 3 automated frontend tests (node --test)
```

---

## 9. Deployment (Free Tier)

### Backend → Render
1. Push repository to GitHub (confirm `.env` is ignored by `.gitignore`).
2. Create a new **Blueprint** or **Web Service** on Render using `render.yaml` (`rootDir: backend`, `npm install`, `npm start`, health check `/api/health`).
3. Add all `sync: false` environment variables in Render Dashboard.
4. Note the deployed backend URL (e.g., `https://your-api.onrender.com`).

### Frontend → Vercel
1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. `frontend/vercel.json` handles SPA route rewrites automatically.
3. Set `VITE_API_BASE_URL` to your Render backend URL.
4. Deploy and copy your Vercel URL (e.g., `https://your-app.vercel.app`).

### Final Wiring
1. Set `CLIENT_URL` on Render to your Vercel URL.
2. Set `GITHUB_CALLBACK_URL` on Render to `https://your-api.onrender.com/api/github/callback`.
3. Update your GitHub OAuth App callback URL to match.
4. Allow Render egress IPs (or `0.0.0.0/0` for free-tier dynamic egress) in MongoDB Atlas Network Access.

---

## 10. Verified Test & Smoke-Test Results

- **Automated Test Suites (executed locally):**
  - Backend: **18 / 18 passed** (`0` failed)
  - Frontend: **3 / 3 passed** (`0` failed)
  - `npm audit --omit=dev`: **0 vulnerabilities** (backend & frontend)
- **Live End-to-End Smoke Tests (read-only on GitHub):**
  - Empty-diff safeguard (`abhay-prashar/Grocery-Delivery-Platform-Basket #4`): `0` AI calls, honestly saved `"Needs Attention"` with explanation.
  - Live Gemini single-pass review (`Garvk5251/SCMProject #4`, `feeproject/HTML/about.html`): `gemini-2.5-flash`, `2.68s`, `1` AI request, `1,564` tokens (`876` prompt / `688` completion), returned 2 real findings (`medium` filename typo `peron2.jpeg`, `low` conflicting image sizing attributes).
- **Baseline vs. Multi-Stage Evaluation Suite:** Implemented and ready to run from `/evaluation` (`POST /api/evaluation/run`). Live benchmark scores are intentionally left blank until executed—see [EVALUATION.md](./EVALUATION.md).

---

## 11. Screenshots

*(Add screenshots after deploying: Landing Page, Dashboard Overview, PR Diff Viewer, Live 8-Step Progress Tracker, Review Results Report, Analytics Charts, and Evaluation Comparison.)*

---

## 12. Known Limitations & Future Improvements

**Known Limitations:**
- Diff-only analysis (cannot inspect callers across untouched repository files).
- ESLint runs on extracted added lines rather than full-file AST context.
- Free-tier quotas apply (Render sleeps when idle; Gemini AI Studio enforces RPM/daily free limits).
- In-process background execution resets if a free Render dyno restarts mid-review.
- GitHub OAuth uses `read:user repo` scope so private repos can be listed; the backend strictly enforces read-only `GET` requests.

**Future Improvements:**
- GitHub App installation tokens with granular read-only permissions.
- Full-file surrounding context fetching for higher-precision ESLint & AI checks.
- Persistent job queue for resilient multi-stage retries across server restarts.
- Expanded public bug-fix commit benchmark dataset.
- Optional opt-in GitHub PR comment posting.

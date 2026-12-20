# System Architecture

## High-Level Components

```mermaid
flowchart TB
  subgraph Client["Frontend (React + Vite + Tailwind CSS v4)"]
    Pages["Pages (Landing, Dashboard, Repos, PRs, Review Detail, Analytics, Evaluation, Settings)"]
    Ctx["AuthContext (JWT session)"]
    Svc["Axios API Services"]
  end

  subgraph Server["Backend (Node.js 22 + Express 5 ESM)"]
    MW["Middleware: Helmet, CORS, Rate Limit, Auth, Zod Validate, Error Handler"]
    Ctrl["Controllers: Auth, GitHub, Review, Analytics, Evaluation"]
    GH["GitHub Services: OAuth + Read-Only Octokit"]
    AI["AI Layer: Provider Abstraction + Gemini Client"]
    REV["Review Engine: Context Builder, Diff Parser, Static Checks, Multi-Stage Orchestrator, Stage 6 Validator"]
    EVAL["Evaluation Engine: Curated Dataset + Metrics Calculator"]
  end

  DB["MongoDB Atlas (M0 Free Tier)"]

  Pages --> Ctx --> Svc --> MW --> Ctrl
  Ctrl --> GH
  Ctrl --> REV
  Ctrl --> EVAL
  REV --> AI
  Ctrl --> DB
  REV --> DB
```

## Authentication & GitHub OAuth Flow

```mermaid
sequenceDiagram
  actor Dev as Developer
  participant FE as Frontend
  participant API as Express API
  participant GH as GitHub OAuth
  participant DB as MongoDB

  Dev->>FE: Click "Connect GitHub"
  FE->>API: GET /api/github/connect (Bearer JWT)
  API-->>FE: { authorizeUrl } (includes signed 10m CSRF state)
  FE->>GH: Redirect to GitHub OAuth consent
  GH-->>API: GET /api/github/callback?code=...&state=...
  API->>API: Verify signed CSRF state JWT
  API->>GH: Exchange code for access token (server-side)
  API->>GH: Fetch GitHub profile via Octokit
  API->>DB: Save encrypted token (AES-256-GCM)
  API-->>FE: Redirect /settings?github=connected
```

## Security Boundaries

- **Secret isolation:** `passwordHash` and `githubAccessToken` use `select: false` in Mongoose and are stripped by `toJSON`.
- **Encryption at rest:** GitHub tokens are encrypted with AES-256-GCM (`iv:authTag:ciphertext`) using `TOKEN_ENCRYPTION_KEY`.
- **Ownership enforcement:** Every repository, PR, review, analytics, and evaluation query filters by `req.user._id` (or parent `Repository.userId`).
- **Untrusted repository data:** All PR diffs, titles, descriptions, and file contents are wrapped in `<UNTRUSTED_PR_DATA>` delimiters and never executed.
- **Hardcoded secret redaction:** Static secret-detection rules redact matched lines before saving evidence.
- **HTTP hardening:** Helmet headers, scoped CORS (`CLIENT_URL`), 1 MB JSON limit, rate limiting (`200/15m` API, `20/15m` auth), and stack-trace suppression in production.

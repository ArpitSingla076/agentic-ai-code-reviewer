# Technical Decisions & Trade-Offs

## 1. Why a multi-stage review instead of one massive prompt?
**Decision:** Split analysis into PR Understanding, Bugs, Security, Quality/Performance, Test Coverage, Deterministic Validation, and Report Assembly.
- **Why:** Single giant prompts tend to gloss over security or edge-case checks once they spot a couple of obvious issues. Specialized stages keep attention focused, make partial failures isolated instead of all-or-nothing, and pass structured PR intent forward.
- **Trade-off:** Higher total latency and more AI API calls (5 vs. 1), mitigated with polite pacing and async background execution (`202 Accepted` + polling).

## 2. Why combine ESLint + custom rules with Gemini?
**Decision:** Run deterministic static analysis (`eslint` `Linter` API + custom regex/line rules) alongside Gemini.
- **Why:** Static rules catch known high-risk patterns (hardcoded tokens, `eval`, `innerHTML`, `exec()`, empty `catch`, `debugger`) instantaneously with zero token cost, deterministic repeatability, and automatic secret redaction.
- **Trade-off:** Partial diff hunks sometimes lack full-file AST context, so fatal parse errors on partial blocks are gracefully skipped and recorded in `limitations`.

## 3. Why validate every AI response with Zod?
**Decision:** Enforce Zod schemas on both HTTP inputs and every AI JSON response, plus per-finding validation in Stage 6.
- **Why:** LLMs occasionally return missing fields, wrong types, or unexpected enum strings. Validating at the boundary prevents corrupted documents from entering MongoDB or crashing React rendering, and rejecting malformed items individually prevents discarding valid findings in the same stage.

## 4. Why analyze diffs instead of entire repositories?
**Decision:** Fetch and analyze changed files and unified diffs via Octokit rather than cloning whole repositories.
- **Why:** Fits ₹0 free-tier limits (token quotas, memory, request latency), focuses feedback on changes the author actually introduced, and avoids storing or executing untrusted repository code.
- **Trade-off:** Cross-file issues in untouched code cannot be seen; every report explicitly documents this limitation.

## 5. How are large pull requests handled?
**Decision:** Context builder enforces a 50-file GitHub fetch cap, 25-file AI cap, 12,000-character per-file cap, and 35,000-character total diff budget, skipping lockfiles, minified bundles, and binary assets.
- **Why:** Prevents token exhaustion, timeouts, and runaway latency on large refactors.
- **Transparency:** Every skipped or truncated file is recorded in `skippedFiles` / `limitations` and shown clearly in the UI.

## 6. How are false positives reduced?
- Stage 6 merges overlapping findings across deterministic rules and AI stages.
- Line numbers are verified against parsed unified diff hunk ranges; out-of-diff findings are downgraded in confidence and labeled `uncertain`.
- Prompts explicitly forbid declaring subjective style preferences as bugs or asserting unverified exploitability.
- Evaluation includes a clean negative-control utility to measure false positives directly.

## 7. Why async `202 Accepted` + polling instead of blocking HTTP?
**Decision:** `POST /api/reviews` persists the `Review` with 8 pending stages, returns `202`, and executes the pipeline asynchronously while the UI polls `GET /api/reviews/:reviewId/status`.
- **Why:** Avoids browser/proxy HTTP timeouts (e.g., Render free tier) and powers **real** step-by-step progress rather than fake loading spinners.
- **Trade-off:** Without Redis/external queues (excluded to keep the stack ₹0 and simple), an abrupt server restart mid-run leaves a review in `running` state.

## 8. Why AES-256-GCM + signed JWT `state` for GitHub OAuth?
**Decision:** Encrypt GitHub access tokens with AES-256-GCM at rest (`select: false`) and validate OAuth callbacks with a short-lived (`10m`) signed JWT `state`.
- **Why:** Works cleanly on stateless free-tier hosting without Redis/session stores while preventing CSRF attacks and token leakage.

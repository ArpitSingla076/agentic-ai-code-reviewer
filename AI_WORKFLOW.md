# AI Review Workflow

## Pipeline Overview

```mermaid
flowchart TD
  A["fetch_pr: Fetch PR metadata & diffs (Octokit)"] --> B["Context Builder: Filter assets/lockfiles, enforce 25-file / 35k-char budget"]
  B --> C["Deterministic Static Analysis: ESLint Linter + Custom JS Rules"]
  B --> D["Stage 1: PR Understanding (Gemini JSON + Zod)"]
  D --> E["Stage 2: Bug & Logic Detection"]
  D --> F["Stage 3: Security Analysis"]
  D --> G["Stage 4: Code Quality & Performance"]
  D --> H["Stage 5: Test Coverage Analysis"]
  C --> I["Stage 6: Zod Validation, Diff-Line Grounding & Deduplication"]
  E --> I
  F --> I
  G --> I
  H --> I
  I --> J["Stage 7: Final Review Report + Limitations + Telemetry"]
```

## Stage Responsibilities

| Stage | Input | Output | Fault Handling |
|---|---|---|---|
| **Static Checks** | Added lines from unified diffs | Typed findings (`source: eslint \| custom_rule`) | Skips unparseable partial hunks, logs limitation |
| **Stage 1: Understanding** | PR metadata + filtered diffs | `purpose`, `summary`, `affectedModules`, `changeScope`, `dependencies` | Retry up to 2× on transient/schema errors |
| **Stage 2: Bugs** | Diffs + Stage 1 context | Candidate bug/logic findings | Isolated: stage failure logs limitation instead of crashing report |
| **Stage 3: Security** | Diffs + Stage 1 context | Candidate security findings | Isolated; forbids unverified exploitability claims |
| **Stage 4: Quality** | Diffs + Stage 1 context | Quality, error-handling, performance findings | Isolated; avoids subjective style nitpicks |
| **Stage 5: Tests** | Diffs + Stage 1 context | `testing` findings + `recommendedTests` | Isolated; forbids claiming test execution |
| **Stage 6: Validation** | Raw AI + static findings + parsed diff map | Verified, deduplicated finding set + `validationStats` | Drops malformed entries, preserves uncertain items with capped confidence |
| **Stage 7: Final Report** | Validated findings + Stage 1 + limitations | `overallStatus`, `reviewSummary`, telemetry | Never claims PR is "completely safe" |

## Diff-Line Grounding Logic

`diffParser.js` reads unified hunk headers (`@@ -a,b +c,d @@`) to compute exact new-file line numbers for every added (`+`) and context line. Stage 6 assigns `validationStatus`:
- `verified_in_diff`: Deterministic rule match OR AI file & line land inside a visible diff hunk.
- `uncertain`: File path not in diff OR line number falls outside visible hunk (confidence capped at `0.45`–`0.55`).
- `needs_manual_check`: Valid file path, no line number provided or weak evidence text.

## Deduplication Rules

Two findings are considered duplicates when they share the same normalized `filePath` and meet any of:
- Within `<= 3` lines AND title token Jaccard similarity `>= 0.35` (or combined similarity `>= 0.45`).
- Exact same line & category AND title similarity `>= 0.25`.
- Title similarity `>= 0.72`.

When merging, Stage 6 keeps the higher-severity entry, breaking ties in favor of deterministic sources (`custom_rule` / `eslint` over `ai`), then richer evidence/fix text.

## Reliability Controls

- JSON mode (`responseMimeType: 'application/json'`) + fence-stripping `parseModelJson()`.
- Per-request timeout (`35s`) and controlled retry with backoff (max 2 retries on `429`, `5xx`, timeout, or malformed JSON/schema errors).
- Polite `350ms` inter-stage pacing for free-tier Gemini RPM limits.
- Records actual `totalAiRequests`, `tokenUsage` (from provider `usageMetadata`), and `duration` (ms). Never fabricates cost numbers.

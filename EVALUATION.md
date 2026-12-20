# Evaluation Methodology

## Goal

Measure whether the **Multi-Stage Review Engine** (ESLint + custom rules + Stages 1–5 + Stage 6 validation/deduplication) actually outperforms a **Baseline** (single-pass Gemini review) on the exact same inputs—without inventing percentages.

## Benchmark Dataset

Defined in `backend/src/services/evaluation/benchmarkDataset.js`:
1. `case-01-eval-secret` — hardcoded GitHub token (`CWE-798`), `eval()` (`CWE-95`), empty `catch {}`.
2. `case-02-null-offbyone` — off-by-one `<= users.length` loop and missing empty/null guard.
3. `case-03-xss-innerhtml` — unsanitized `innerHTML` DOM XSS sink (`CWE-79`).
4. `case-04-nosql-idor` — missing authorization ownership check (`CWE-639`) and raw `req.body.filter` NoSQL query injection.
5. `case-05-command-injection` — template interpolation in `child_process.exec()` (`CWE-78`).
6. `case-06-clean-helper` — clean negative-control utility function (expects 0 bug/security issues to measure false positives).

## Matching & Scoring

A reported finding matches an expected issue when:
- Normalized `filePath` matches, AND
- (`lineNumber` is within `±6` lines of `approxLine` OR null) with keyword overlap, OR matching category with keyword overlap.

Advisory `category: "testing"` findings are excluded from false-positive counts when a case does not specify expected testing issues. Extra unmerged duplicate findings **do** count as false positives so Stage 6 deduplication measurably impacts precision.

Metrics computed:
- **Precision** = `TP / (TP + FP)`
- **Recall** = `TP / (TP + FN)`
- **F1 Score** = `2 × Precision × Recall / (Precision + Recall)`
- **Avg Latency (ms)**, **Completion Rate (%)**, **API Failures**, **Total AI Requests**, **Total Tokens**, **Duplicates Merged**

## Current Status

- Automated unit verification of `metricsCalculator.js` passes (included in `backend npm test`).
- Live Gemini benchmark runs can be triggered from `/evaluation` (`POST /api/evaluation/run` with `caseLimit`: `2`, `4`, or `6`).
- **No fabricated benchmark numbers are stored in this document.** Run the suite with your configured Gemini API key to record measured results in MongoDB (`EvaluationRuns`).

# Executive Overview

RevAudit is a full-stack system for auditing **GitHub pull-request review effort**. It does not ask whether a repository is “fast” in absolute terms. It asks a narrower, statistically defensible question:

> For pull requests of comparable size in this repository, how long did it take to receive the first independent human review, and which observations are unusual after accounting for reviewer workload?

That question drives every design choice in the project. The system ingests live GitHub data, keeps unreviewed and self-merged work in the dataset as **right-censored** observations, estimates cohort medians with **Kaplan–Meier** survival analysis, quantifies uncertainty with a **bootstrap**, and adds **robust adjusted triage** signals only when the sample supports them.

RevAudit is deployed as:

- a **React single-page application** on GitHub Pages;
- a **FastAPI backend** on Render;
- **Supabase** for GitHub OAuth brokering and PostgreSQL persistence;
- a **Manifest V3 browser extension** for auditing from the GitHub toolbar;
- a **ReportLab PDF** export and a print-ready manager report.

![RevAudit landing page with the private-repository token option](images/landing-pat.png)

# Problem Statement

Engineering teams commonly use time-to-merge or average review duration as a proxy for review health. Those metrics fail for three reasons.

## 1. Size confound

A ten-line documentation fix and a two-thousand-line subsystem refactor are not the same review job. A flat average treats them as if they were, so a fast merge on a trivial PR can hide a slow review on a complex one.

## 2. Reviewer workload confound

A reviewer with five active review requests cannot provide the same latency as an idle reviewer. Queue pressure is a property of the reviewer and the moment, not of the pull request alone.

## 3. Censoring and self-merge bias

Open pull requests, closed-unreviewed pull requests, and self-merged pull requests disappear from complete-case averages. The observations that waited longest — or never received a formal review — are systematically removed. The result is a metric that looks precise but is biased toward the easiest work.

A self-merge is a particularly important case. Clicking **Merge** is not a review event. If a contributor authors and merges their own PR without a formal review by someone else, the observation remains censored. RevAudit labels this explicitly as **Merged without review**.

# Objectives and Non-Goals

## Objectives

1. Measure time to the first **independent human review**, not time-to-merge.
2. Retain open, closed-unreviewed, and self-merged PRs as censored observations.
3. Control for PR scope using changed lines and changed files.
4. Estimate cohort medians with Kaplan–Meier, not a complete-case arithmetic mean.
5. Report uncertainty with a bootstrap interval only when sample and event support permit.
6. Add robust adjusted triage signals while keeping them clearly separate from individual performance.
7. Provide contributor, reviewer, and manager workflows over one shared audit payload.
8. Deploy with managed services: GitHub Pages, Render, Supabase, and GitHub webhooks.
9. Request the minimum GitHub permissions needed for each access path.

## Non-goals

- RevAudit does **not** measure code quality, reviewer competence, or individual productivity.
- It does **not** claim access to GitHub’s private reviewer-assignment state.
- It does **not** run a neural network or train a predictive ML model in the deployed product. The “engine” is statistical: survival analysis, robust regression, and queue-based rules.
- It does **not** request the broad `repo` OAuth scope.

# Solution at a Glance

```text
GitHub REST API
      │  PRs, change details, issue timelines
      ▼
FastAPI ingestion  ──►  record builder  ──►  statistical engine
      │                                           │
      │                                           ├─ Kaplan–Meier medians
      │                                           ├─ bootstrap intervals
      │                                           ├─ Huber adjusted signals
      │                                           └─ workload-adjusted threshold
      ▼
PostgreSQL audit mirror  ◄──  background persistence
      │
      ▼
React SPA / browser extension / PDF report
```

The same `/api/audit` contract serves the web app, the extension, and the report builder. Persistence and webhooks are separate concerns layered around that stateless analysis endpoint.

# End-to-End Walkthrough

## 1. The user selects a repository

The user enters `owner/repo` or pastes a GitHub URL. The frontend validates the format and clears the previous repository’s data when the target changes, so stale metrics cannot appear under a new repository header.

## 2. The frontend requests an audit

```text
GET /api/audit?owner={owner}&repo={repo}&limit=50
Authorization: Bearer <optional user token>
```

The request may carry a Supabase OAuth provider token or a fine-grained personal access token. If it does not, the backend may use its server token.

## 3. The backend selects a token

Token precedence is:

```text
user bearer token  >  backend session token  >  server GITHUB_TOKEN
```

A signed-in user therefore overrides the server token for that request. The user token is used only for the duration of the request and is not written to the database.

## 4. GitHub data is ingested

The backend fetches a bounded sample of recent PRs in any state, follows GitHub’s `Link` headers, and enriches each PR with:

- additions, deletions, and changed-file count;
- issue-timeline events such as `reviewed`, `review_requested`, `commented`, and `ready_for_review`.

## 5. Records are built and censored

For each PR, RevAudit identifies the first **independent** human review. The reviewer must not be the author and must not be a bot. If no such review exists, the observation is right-censored at merge, close, or audit time.

## 6. Cohorts and estimates are computed

PRs are grouped by changed lines and changed files. The engine computes Kaplan–Meier medians per cohort and a bootstrap interval only when the cohort has sufficient records and events.

## 7. Adjusted triage is added

When at least 25 observed first reviews are available, a Huber regression models log latency using change churn, file count, first-time-contributor status, and recent reviewer activity. A separate workload rule compares observed latency against:

```text
Dynamic_Threshold = 1.5 + 0.15 × active_prs_in_queue
```

## 8. The result is rendered

The overview shows sample counts, observed versus censored reviews, cohort medians, charts, and workload. The contributor, reviewer, and manager views reuse the same payload for different workflows.

## 9. Audit history is persisted

After the HTTP response, a background task mirrors the audit into PostgreSQL. Signed webhooks can also ingest closed-PR events.

# System Architecture

## Components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend | React 19, Vite, Tailwind, HashRouter | Role views, methodology/UML, presentation, audit console |
| API | FastAPI, SQLAlchemy, NumPy | Ingestion, statistics, history, webhooks, PDF |
| Auth | Supabase Auth | GitHub OAuth broker and user identity |
| Database | Supabase PostgreSQL | Users, repositories, PRs, reviews, sessions, audit mirror |
| Data source | GitHub REST API v3 | Pull requests, details, timelines |
| Extension | Chrome/Edge Manifest V3 | Toolbar audits with persisted worker state |
| Reports | ReportLab + print CSS | Portable and print-ready audit reports |

## Deployment topology

```text
Browser ──► GitHub Pages (React SPA) ──► Render (FastAPI) ──► GitHub REST API
   │                                            │
   │                                            ├──► Supabase PostgreSQL
   │                                            └──► ReportLab PDF
   └──► Browser extension ──────────────────────┘
```

Supabase brokering means the SPA never handles the GitHub OAuth client secret. The client secret stays in Supabase and, for the optional backend fallback, in Render environment variables.

## Frontend routes

| Route | View |
|---|---|
| `#/` | Landing page |
| `#/overview` | Repository overview and live metrics |
| `#/reviewer` | Reviewer triage queue |
| `#/contributor` | Contributor history and Complexity Coach |
| `#/manager` | Cohort matrix and print-ready report |
| `#/analysis`, `#/patterns` | Review analysis and detected patterns |
| `#/methodology` | Seven-stage methodology and eight UML diagrams |
| `#/presentation` | Eight-slide academic deck |
| `#/ethics` | Ethical safeguards |

# Data Ingestion

## GitHub endpoints

| Endpoint | Purpose |
|---|---|
| `GET /repos/{owner}/{repo}/pulls` | PR sample with `state=all` and Link pagination |
| `GET /repos/{owner}/{repo}/pulls/{number}` | Additions, deletions, changed files |
| `GET /repos/{owner}/{repo}/issues/{number}/timeline` | Review, request, comment, and ready-for-review events |

The timeline endpoint is important: it carries the `reviewed` events used to detect first reviews. The implementation intentionally relies on the timeline rather than a separate reviews-only call, so review requests and lifecycle events are available in the same pass.

## Bounds and rate limits

- Default sample: 50 PRs.
- Maximum sample: 200 PRs.
- Unauthenticated sample cap: 25 PRs.
- Authenticated GitHub budget: 5,000 requests/hour.
- Unauthenticated budget: 60 requests/hour.

A 50-PR audit is not 50 requests. It includes the PR list, one detail request per PR, and one timeline request per PR. Authentication is therefore necessary for a practical audit, not merely a convenience.

## Failure modes

| Status | Meaning | User-facing behaviour |
|---|---|---|
| 401 | Token rejected | Sign in again or replace the token |
| 403 | Missing permission or SAML SSO | Explain token permissions / SSO |
| 404 | Missing, private, or inaccessible repository | Open the private-token modal |
| 429 | Rate limit reached | Show reset time and sign-in guidance |

# Statistical and Analytics Engine

The deployed engine is a statistical analytics engine, not a trained neural network. It has four layers: record construction, censoring, cohort estimation, and adjusted triage.

## 1. Record construction

For each sampled PR:

- `eligible_at` is the creation time, or the first `ready_for_review` event for a draft.
- A review event counts only if:
  - the reviewer is not the PR author;
  - the reviewer is not a bot;
  - the state is `approved`, `changes_requested`, or `commented`;
  - a submission timestamp exists.
- The first such review is the event time.
- If no event exists, the observation is censored at merge, close, or audit time.

## 2. Scope cohorts

| Cohort | Rule |
|---|---|
| Small | ≤100 changed lines and ≤5 changed files |
| Medium | ≤1,000 changed lines and ≤20 changed files |
| Large | Above either medium cutoff |
| Unknown | Change metadata unavailable |

The cohort is a **scope control**, not a quality judgment. It prevents a large refactor from being compared directly with a typo fix.

## 3. Kaplan–Meier median

For each cohort, the engine estimates the survival function of time to first review:

```text
S(t) = probability that a PR has not yet received its first review by time t
```

The median is the smallest time at which `S(t) ≤ 0.5`. If the curve never reaches 0.5 — because fewer than half of the cohort has an observed review — the result is:

```text
estimate_status = "median_not_reached"
```

This is a valid result, not an error. It means the sample does not identify a median review time.

## 4. Bootstrap interval

When the cohort has at least 10 records and at least 5 events, the engine runs 500 resamples of the Kaplan–Meier median and reports a percentile 95% interval. If support is insufficient, the interval is reported unavailable.

## 5. Huber adjusted triage

When at least 25 observed first reviews are available, a Huber regression models:

```text
log(first_review_latency) ~ changed_lines + changed_files
                            + first_time_contributor
                            + recent_reviewer_activity
```

Huber loss limits the influence of extreme outliers. The engine reports an adjusted signal when the absolute robust residual z-score is at least 2.5. The output is labelled as process triage, not a quality score.

## 6. Workload-adjusted threshold

A second, independent rule compares observed latency with a workload-adjusted ratio:

```text
Dynamic_Threshold = 1.5 + 0.15 × active_prs_in_queue
```

The active queue counts other sampled PRs that were still open at the PR’s ready-for-review time and already had an explicit review request for the eventual first reviewer. An empty queue enforces the strict 1.5× baseline; a busy queue widens the allowance.

## 7. Data-quality reporting

The engine returns warnings and coverage fields:

- first reviews observed and censored;
- sample window and audit timestamp;
- timeline coverage percentage;
- bot-authored PRs excluded;
- partial enrichment warnings;
- adjusted-model availability;
- interval availability.

The UI never fabricates a median, interval, or adjusted score when the support is missing.

### Correctness fixes in the current iteration

Three reporting bugs were corrected after the first live demo:

1. **Kaplan–Meier censoring order.** Censored observations are now removed from the at-risk set at their actual censoring time, not only when a later event occurs. The earlier implementation kept censored PRs at risk until the next event, which inflated survival and could delay or suppress the median.
2. **Scatter plot values.** The complexity chart now plots actual observed first reviews. Missing cohort medians are omitted instead of being converted to zero, and censored PRs remain visible in the coverage cards rather than appearing as 0-hour reviews.
3. **Anomaly availability.** `anomalies_count = 0` is no longer presented as “no anomalies found” when the Huber model could not be fitted. The UI now shows **Not scored / Analysis unavailable** with the model status, while a fitted model with zero flags shows **No adjusted outliers detected**.

# Backend API and Persistence

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/audit` | Censoring-aware audit |
| GET | `/api/history` | Persisted PR/review mirror |
| POST | `/api/webhook/github` | Signed `pull_request.closed` ingestion |
| POST | `/api/github/oauth/exchange` | Extension OAuth code exchange |
| POST | `/api/reports/pdf` | PDF report |
| GET | `/api/auth/me` | Identity check |
| GET | `/auth/github/login` | Optional backend OAuth fallback |
| GET | `/auth/github/callback` | Optional backend callback |

## Persistence schema

| Table | Contents |
|---|---|
| `repositories` | Owner, name, default branch, sync timestamps |
| `users` | GitHub id, login, avatar |
| `pull_requests` | PR metadata, diff metrics, cohorts, first review, workload, anomaly fields |
| `review_events` | Reviewer, state, submitted time, workload |
| `auth_sessions` | Hashed session id and encrypted token for the optional backend OAuth path |

Audit persistence happens after the response, so the dashboard is not blocked by database writes. Upserts are idempotent, and the history endpoint exposes the stored mirror.

## Security

- Webhooks use HMAC-SHA256 verification.
- Supabase handles the primary OAuth flow.
- Backend OAuth sessions use encrypted tokens and HttpOnly cookies.
- User tokens are never persisted in the database.
- CORS allows the Pages origin, localhost, and the extension origin pattern.

# Frontend and Role Views

## Overview

![Repository overview with censoring-aware cohorts](images/overview.png)

The overview shows:

- sample size and open/merged/closed-unmerged counts;
- observed and censored first reviews;
- cohort medians and interval availability;
- lifecycle stage metrics;
- workload queue size;
- charts for latency vs scope.

## Contributor dashboard

![Contributor dashboard with merged-without-review visibility](images/contributor.png)

The contributor view filters the sample by PR author. It shows active PRs, first-review latency, triage signals, and a Complexity Coach that estimates whether a draft description looks Small, Medium, or Large. It also exposes **Merged without review** so a self-merged PR is not mistaken for a PR awaiting review.

## Reviewer dashboard

The reviewer view orders work by cohort and age, pins Small PRs first, and shows workload context beside each item. It is a triage queue, not a performance ranking.

## Manager dashboard

The manager view presents the cohort matrix, adjusted signals, and workload coverage, with a browser print stylesheet for a clean PDF.

## Private-repository modal

![Guided private-repository token modal](images/private-modal.png)

When an audit returns 401, 403, or 404, the app opens a guided modal. It explains how to create a fine-grained token, which repositories to select, which permissions to grant, and how to retry. The token is verified through `/api/auth/me`, stored only in the browser, and sent as a Bearer token on the retry.

A stale saved token is handled automatically. If `/api/audit` returns `401`, the SPA clears the stored token, clears the optional backend session cookie, and retries once without credentials. A public repository then succeeds with the server token; a private repository falls through to the modal. The modal title distinguishes `401` (token rejected), `403` (permissions/SSO), and `404` (private, missing, or inaccessible).

# Browser Extension

The Manifest V3 extension is a thin client over the same `/api/audit` endpoint.

| Mode | Login | Repository access | API budget |
|---|---|---|---|
| Public | No | Public repositories | Unauthenticated |
| OAuth | Yes | Public repositories | 5,000/hour |
| Fine-grained token | Yes | Selected private repositories | 5,000/hour |

The extension runs audits in the service worker, so closing the popup does not cancel an in-flight request. The popup restores loading, done, or error state from `chrome.storage.local` when it reopens. The OAuth code is exchanged through the backend; the client secret never enters the extension.

# Authentication and Least-Privilege Access

## OAuth

The web app and extension request only `read:user`. Supabase adds `user:email` for the sign-in flow. The live authorization request was verified to contain:

```text
user:email read:user
```

No `repo` or `public_repo` scope is requested.

## Why private repositories use a PAT

GitHub OAuth Apps do not expose a read-only private-repository scope. The available `repo` scope grants read/write access to every private repository the user can access. That is broader than the audit needs.

A fine-grained personal access token solves the permission problem:

- select only the repositories to audit;
- grant **Pull requests: Read**;
- grant **Issues: Read** for timeline events;
- grant **Metadata: Read** (mandatory baseline);
- grant no write permissions.

The app cannot make this token one-click without a GitHub App, which is the recommended future improvement.

## Token handling

```text
Browser storage: user token (OAuth provider token or PAT)
Backend request: Authorization: Bearer <token>
Backend database: no user token
```

The server token is used only when no user token is present.

# Deployment and Operations

| Service | Purpose |
|---|---|
| GitHub Pages | Production React SPA |
| Render | FastAPI backend |
| Supabase | Auth broker + PostgreSQL |
| GitHub OAuth App | `read:user` authorization |
| GitHub webhooks | Signed closed-PR ingestion |

## Required configuration

```text
Supabase Site URL:
https://adityaraj868.github.io/revaudit/

Supabase redirect URLs:
https://adityaraj868.github.io/revaudit/**
http://localhost:5173/revaudit/**

GitHub OAuth callback:
https://lrusoisispsqutkiaqrv.supabase.co/auth/v1/callback

Extension callback:
https://iomendeapkpepmlapflpdjnogjapccff.chromiumapp.org/

Render:
FRONTEND_URL=https://adityaraj868.github.io/revaudit
COOKIE_SECURE=true
GITHUB_OAUTH_SCOPE=read:user user:email
```

## Branching

- `main` contains the merged source of truth.
- `deploy` triggers the GitHub Pages workflow.
- `extension` contains the extension and parallel feature work.

# Validation and Example

## Backend

- 25 tests cover OAuth exchange, auth sessions, persistence, workload, reporting, and API behaviour.
- Frontend build and lint pass.
- Extension JavaScript syntax checks pass.

## Live OAuth

The production authorize request was inspected and confirmed to request only:

```text
user:email read:user
```

## Example audit: `django/django`

A 50-PR sample produced:

- 20 observed first reviews and 30 censored observations after excluding Copilot review events;
- Small cohort: n = 39, 15 events, median 46.34 hours, bootstrap interval [12.22, 69.83];
- Medium cohort: n = 11, 5 events, median 63.24 hours, no stable interval;
- the Huber model reports `insufficient_data`, so the UI shows **Not scored**, not “0 anomalies.”

This example is useful for a demo because it shows estimated survival medians, a supported interval, an unsupported interval, and the difference between “not scored” and “zero anomalies.”

## Suggested demo repositories

The following samples were measured with the corrected bot filter (`type = Bot` excluded, including GitHub Copilot reviews). A 50-PR sample is the UI default; the backend accepts up to 200.

| Repository | Observed / censored | What it demonstrates |
|---|---|---|
| `django/django` | 20 / 30 | Best all-round demo: Small median 46.34h with CI, Medium median 63.24h without CI |
| `microsoft/vscode` | 20 / 30 | Medium median 4.39h and Large median 5.12h; large active queue |
| `microsoft/TypeScript` | 16 / 34 | Small median 42.59h; most Medium/Large cohorts censored |
| `grafana/grafana` | 7 / 40 | Mostly censored; shows median-not-reached behaviour |
| `fastapi/fastapi` | 3 / 47 | Very low formal-review culture; fragile estimates |
| `adityaraj868/neuro_interface` | 2 / 2 | Both PRs self-merged; best for the Merged without review card |

For a short demo, use `django/django`, then `adityaraj868/neuro_interface` for the self-merge explanation, and finally a private repository to show the guided token modal.

![Live case study slide](images/case-study.png)

# Limitations and Ethical Guardrails

## Limitations

- Private OAuth is not read-only; private access requires a PAT or a future GitHub App.
- Reviewer workload is reconstructed from the sampled queue, not GitHub’s private assignment state.
- Role views are authenticated but not fully role-authorized.
- Webhooks have no automatic retry queue.
- Schema changes use additive `ensure_schema`, not a migration framework.
- The Render free tier can cold-start.

## Ethical guardrails

- No individual developer verdicts or rankings.
- Merging is not reviewing; self-merged PRs remain censored.
- Uncertainty is visible; “median not reached” is a valid result.
- Adjusted signals are process triage, not quality scores.
- Least-privilege access; user tokens are not stored server-side.
- No mutation of GitHub data.

# How to Demo the Project

1. Open `https://adityaraj868.github.io/revaudit/`.
2. Sign in with GitHub and show the consent screen: only profile/email, no repository access.
3. Audit `django/django` and explain the Small cohort’s 46.34-hour median with its bootstrap interval versus the Medium cohort’s 63.24-hour median without one.
4. Open the Contributor Dashboard and enter a contributor username; show the merged-without-review card.
5. Try a private repository to trigger the private-access modal; explain the fine-grained token instructions.
6. Export the manager report as PDF.
7. Open the extension and show public mode, OAuth mode, and the persisted audit state.
8. Open **Methodology & UML** and walk through the OAuth, audit, statistical, and PAT sequence diagrams.

# Glossary

| Term | Meaning |
|---|---|
| Censoring | An observation whose event has not occurred by the audit time or terminal state |
| First independent review | A non-bot review by someone other than the PR author |
| Kaplan–Meier | Non-parametric survival estimator |
| Bootstrap | Resampling method for uncertainty intervals |
| Huber regression | Robust regression less sensitive to outliers |
| Workload rule | `1.5 + 0.15 × active review queue` |
| PAT | GitHub personal access token; fine-grained tokens can be repository-scoped |
| MV3 | Chrome Manifest V3 extension platform |
| Provider token | GitHub token obtained through OAuth |
| Censored PR | A PR without an observed first independent review |

*End of guide.*

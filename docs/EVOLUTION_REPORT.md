# Executive Summary

RevAudit began on 12 September 2026 as a small React/FastAPI prototype for inspecting GitHub pull-request review times. It has since evolved into a deployed, multi-surface audit platform: a React single-page application on GitHub Pages, a FastAPI service on Render, Supabase authentication and PostgreSQL persistence, signed GitHub webhooks, a Manifest V3 browser extension, PDF reporting, and a 43-page formal report.

The central engineering decision is that RevAudit measures **time to first independent human review**, not time-to-merge. Open PRs, closed-unreviewed PRs, and self-merged PRs remain **right-censored** observations rather than disappearing from the metric. Cohort baselines use Kaplan–Meier medians; uncertainty is bootstrapped; adjusted triage uses Huber regression and a workload-adjusted queue rule. If the data cannot support a median or interval, the interface says so explicitly.

The final access model is deliberately split:

- **Public repositories** work without login at the unauthenticated rate limit, or with Supabase-brokered GitHub OAuth (`read:user`) at 5,000 requests/hour.
- **Private repositories** use a repository-scoped, read-only fine-grained personal access token (PAT). The app never requests the broad `repo` OAuth scope.
- When a private audit is denied, a guided modal explains how to create a token with only **Pull requests: Read**, **Issues: Read**, and **Metadata: Read**.

This report records how the project reached that state, the implementation details behind each layer, the incidents that changed the design, and the work that remains.

# Project Timeline

## Phase 0 — Prototype and deployment (12–15 September 2026)

The first commits created a React frontend, a FastAPI backend, and a Render deployment blueprint. GitHub Pages was configured early, followed by fixes for the Vite base path, hero video path, PlantUML asset loading, and the UML visual viewer. A collapsible sidebar and homepage navigation turned the first demo into a usable product shell.

Key commits:

| Date | Commit | Change |
|---|---|---|
| 2026-09-12 | `a84cb01` | First commit |
| 2026-09-12 | `5a7566e` | RevAudit prototype for Team ArchCoders |
| 2026-09-13 | `9162bad` | GitHub Pages deployment |
| 2026-09-13 | `0ad47c0` | Render backend blueprint |
| 2026-09-14 | `9862eb1` | UI/UX improvements |
| 2026-09-15 | `255ff6a` | UML visual rendering fix |
| 2026-09-15 | `c08969f` | Collapsible sidebar and homepage navigation |

## Phase 1 — Statistical engine and role views (30 October 2026)

This phase replaced the first review-latency heuristics with a more serious analytical engine and added reviewer/contributor dashboards. It also introduced OAuth, bounded pagination, PDF export, and workload analytics.

Key commits:

| Date | Commit | Change |
|---|---|---|
| 2026-10-30 | `7a4644b` | Reviewer and contributor dashboards |
| 2026-10-30 | `d176d67` | Review-latency statistical engine upgrade |
| 2026-10-30 | `1679564` | OAuth, pagination, PDF export, workload analytics |
| 2026-10-30 | `c248046` | Dashboard lint cleanup |

## Phase 2 — Persistence, webhooks, and production auth (17–21 November 2026)

The project moved from a stateless demo to a persistent audit system. Phase 2–4 added relational persistence, signed webhook ingestion, a workload-adjusted threshold, role dashboards, and deployment hardening. Supabase became the primary OAuth broker and PostgreSQL provider.

Key commits:

| Date | Commit | Change |
|---|---|---|
| 2026-11-17 | `179c2ca` | Authentication code added |
| 2026-11-21 | `58721f4` | Phase 2–4 deployment features |
| 2026-11-21 | `e0a9176` | Pages deployment on `deploy` branch |
| 2026-11-21 | `7341911` | Complete formal project report |

## Phase 3 — Browser extension and presentation deck (21–24 November 2026)

A Manifest V3 extension was added so a reviewer can audit a repository without leaving GitHub. It supports public mode, GitHub OAuth, and later a fine-grained token path. The extension runs audits in the service worker so closing the popup does not cancel them. A 10-slide branded deck was added on 24 November.

Key commits:

| Date | Commit | Change |
|---|---|---|
| 2026-11-21 | `0f2a3ce` | Chrome extension with GitHub auth |
| 2026-11-21 | `5156a10` | Public and signed-in modes |
| 2026-11-21 | `fae7f33` | One-click GitHub OAuth |
| 2026-11-21 | `dd15c5d` | Background audit state persistence |
| 2026-11-21 | `a07d8ab` | Extension chapter in formal report |
| 2026-11-24 | `cf03148` | 10-slide project deck |

## Phase 4 — Least privilege, CORS, and guided private access (29 November 2026)

The final phase reduced requested GitHub permissions, fixed production CORS, improved error handling, made self-merged PRs visible, and added the private-repository token modal.

| Date | Commit | Change |
|---|---|---|
| 2026-11-29 | `bcfa3b9` | Least-privilege scopes and PAT login |
| 2026-11-29 | `bc694af` | OAuth reduced to `read:user` |
| 2026-11-29 | `d6a611c` | Token permissions trimmed to PR/Issues/Metadata read |
| 2026-11-29 | `8a9967b` | Production Pages origin allowed in CORS |
| 2026-11-29 | `f08e9dc` | Merged-without-review visibility |

The current working tree adds a guided **Private repository access** modal, refreshed UML diagrams (including a dedicated PAT sequence), updated methodology and presentation content, and three statistical/reporting corrections:

- Kaplan–Meier censoring is now removed at the actual censoring time, not deferred to the next event time.
- The complexity scatter plot uses observed first reviews and omits missing medians instead of plotting them as zero.
- Anomaly analysis distinguishes `insufficient_data` from a fitted model that found zero anomalies.
- A rejected stored token or backend session is cleared and the audit retries once without credentials, so a public repository is not mislabeled as private because of a stale browser token.

# Architecture Evolution

## From prototype to platform

The original shape was a simple React dashboard calling a FastAPI process that used Pandas to calculate medians. The final shape is a shared audit API used by four clients:

1. The **React SPA** on GitHub Pages.
2. The **browser extension** popup.
3. **GitHub webhooks** for closed-PR ingestion.
4. The **PDF report builder**.

```text
React SPA (GitHub Pages) ─┐
Browser extension (MV3)  ─┼──► FastAPI /api/audit ──► GitHub REST API
GitHub webhooks          ─┘             │
                                        ├──► PostgreSQL (history mirror)
                                        ├──► ReportLab (PDF)
                                        └──► statistical engine
Supabase Auth + Postgres ───────────────┘
```

## Deployment topology

| Layer | Final implementation | Responsibility |
|---|---|---|
| Frontend | React 19 + Vite + Tailwind, GitHub Pages, HashRouter | Overview, contributor, reviewer, manager, methodology, presentation |
| API | FastAPI on Render | Audit, history, webhooks, OAuth exchange, PDF |
| Auth | Supabase Auth | GitHub OAuth broker, provider token, user identity |
| Database | Supabase/PostgreSQL via SQLAlchemy | Users, repositories, PRs, reviews, auth sessions, audit mirror |
| Data source | GitHub REST API v3 | PRs, change details, issue timelines |
| Extension | Chrome/Edge Manifest V3 | Toolbar audits with persisted service-worker state |
| Reports | ReportLab + browser print CSS | Downloadable and print-ready audit reports |

## Frontend routing

| Route | View |
|---|---|
| `#/` | Product landing page |
| `#/overview` | Repository overview and live audit metrics |
| `#/reviewer` | Reviewer triage queue |
| `#/contributor` | Contributor history, active PRs, Complexity Coach |
| `#/manager` | Cohort matrix and print-ready report |
| `#/analysis`, `#/patterns`, `#/methodology`, `#/presentation`, `#/ethics` | Research, patterns, methodology/UML, deck, safeguards |

# Statistical Engine

## What changed

The early engine used a fixed sample of closed PRs, filtered to merged records, grouped by **PR body length**, and used a 90% normal-approximation interval. That design dropped unmerged and unreviewed work and used a weak size proxy.

The v2 engine differs in every important respect:

| Early prototype | Final engine |
|---|---|
| Closed/merged PRs only | Open, merged, and closed-unmerged PRs |
| Body-length cohorts | Changed lines + changed files cohorts |
| Complete-case average/median | Kaplan–Meier median with right-censoring |
| Normal-approximation “mock” CI | Percentile bootstrap 95% interval when supported |
| Fixed 1.5× multiplier | Huber residuals + workload-adjusted threshold |
| No minimum support | Explicit `insufficient_data` / `median_not_reached` states |

## Record construction

For each sampled PR, the backend builds a record from the PR list payload, the PR detail endpoint, and the issue timeline:

- `eligible_at` is the creation time, or the first `ready_for_review` event for drafts.
- The event is the first **independent** human review: the reviewer must not be the author and must not be a bot.
- If no review exists, the observation is right-censored at merge, close, or audit time.
- The cohort is assigned from `additions + deletions` and `changed_files`:
  - Small: ≤100 changed lines and ≤5 files.
  - Medium: ≤1,000 lines and ≤20 files.
  - Large: above either cutoff.
  - Unknown: missing change metadata.

Self-merges matter here. Merging is not a review event. A PR authored and merged by the same person without a formal review remains censored. The contributor dashboard labels these PRs **Merged without review** rather than **Awaiting review**.

## Estimation and triage

- **Kaplan–Meier median:** reported only when the survival curve reaches 0.5.
- **Bootstrap interval:** 500 resamples, reported only when cohort size and event count are sufficient.
- **Huber regression:** models log first-review latency with change churn, file count, first-time contributor status, and recent reviewer activity; adjusted scores require at least 25 observed first reviews.
- **Workload rule:** `Dynamic_Threshold = 1.5 + 0.15 × active_prs_in_queue`.
- **Data quality:** warnings for censoring, timeline coverage, bot exclusion, partial enrichment, and insufficient support.

The UI deliberately distinguishes:

- `estimated` — a median or interval is supported.
- `median_not_reached` — fewer than half the cohort has an observed event.
- `insufficient_data` — adjusted scoring or an interval cannot be computed.

This is the correct behaviour for a review queue. A 50-PR sample with only 3 observed reviews should not produce a confident median; it should explain why.

# Authentication and Access

## OAuth scopes

The first implementation requested the broad `repo` scope so OAuth could read private repositories. That scope grants **read/write access to every private repository** the user can access. GitHub OAuth Apps do not offer a read-only private-repository scope.

The final model:

| Purpose | Mechanism | Scope/permissions |
|---|---|---|
| Identity and public reads | Supabase-brokered GitHub OAuth | `read:user` (Supabase adds `user:email`) |
| Private repositories | Fine-grained personal access token | Pull requests: Read, Issues: Read, Metadata: Read on selected repositories |
| Server-side public fallback | Render `GITHUB_TOKEN` | Public read token |

The live authorization URL was verified to request only:

```text
user:email read:user
```

No `repo` or `public_repo` scope is requested. Public repository reads need no repository scope; authentication raises the rate limit from 60 to 5,000 requests/hour.

## Private-repository modal

A 401, 403, or 404 during an audit can mean a private repository, a missing token, or a token without repository access. The app now opens a guided modal rather than showing a generic owner/repo tip.

The modal explains:

1. Create a fine-grained token at GitHub token settings.
2. Choose **Only select repositories** and select the repository being audited.
3. Grant **Pull requests: Read**, **Issues: Read**, and **Metadata: Read**.
4. Paste the token and click **Connect and retry**.

The frontend verifies the token through `GET /api/auth/me`, stores it only in browser storage, attaches it as a Bearer token on the retry, and never writes it to the database. If the token is invalid or lacks access, the modal stays open with a specific explanation.

## Token precedence

The audit endpoint uses the first available token:

```text
user bearer token  >  backend session token  >  server GITHUB_TOKEN
```

A signed-in user therefore overrides the server token for that request. User tokens are not persisted server-side.

## CORS and deployment

The browser sends credentialed requests from `https://adityaraj868.github.io` to Render. The backend now allows that origin explicitly, in addition to `FRONTEND_URL`, localhost, and the extension origin pattern. Without this, the browser silently falls back to sample data even though login appears to succeed. This was one of the most important production fixes.

# Backend Implementation

## API surface

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/audit` | Censoring-aware audit for one repository |
| GET | `/api/history` | Persisted PR and review mirror |
| POST | `/api/webhook/github` | Signed `pull_request.closed` ingestion |
| POST | `/api/github/oauth/exchange` | Extension OAuth code exchange |
| POST | `/api/reports/pdf` | Portable PDF report |
| GET | `/api/auth/me` | Identity check for OAuth/PAT |
| GET | `/auth/github/login` | Optional backend OAuth fallback |
| GET | `/auth/github/callback` | Optional backend OAuth callback |

## Ingestion

- The PR list uses `state=all`, `sort=created`, `direction=desc`, and `per_page=100`, following GitHub `Link` headers up to the requested sample limit.
- The default sample is 50 PRs; the maximum is 200.
- Each PR is enriched with change details and issue-timeline events (`reviewed`, `review_requested`, `commented`, `ready_for_review`).
- Enrichment is batched and parallelized, with per-PR warnings when detail or timeline data is unavailable.
- Authentication increases the limit from 60 to 5,000 requests/hour; unauthenticated samples are capped at 25 PRs.

## Error handling

The backend returns actionable details:

- **404:** repository not found, private, or inaccessible to the token.
- **401:** token rejected; sign in again or replace it.
- **403:** missing permissions or organization SAML SSO authorization.
- **429:** rate limit reached, with reset timestamp.

The frontend maps these to specific hints and opens the private-token modal for 401/403/404.

## Persistence

SQLAlchemy stores:

- `repositories`
- `users`
- `pull_requests`
- `review_events`
- `auth_sessions`

Audits are mirrored after the HTTP response through a background task. Upserts are idempotent, and the history endpoint returns stored PRs and review events.

## Report generation

`POST /api/reports/pdf` accepts the current audit payload and optional bearer token, builds a ReportLab document, and returns a binary download. It preserves baselines, workload summary, and anomalies. The manager view also has a browser print stylesheet for a native PDF path.

# Frontend Implementation

## Views

- **Overview:** sample size, open/closed/merged counts, observed/censored first reviews, cohort medians, charts, workload.
- **Contributor:** username filter, active PRs, first-review latency, triage signals, Complexity Coach, merged-without-review card.
- **Reviewer:** triage queue ordered by cohort and age, with workload context.
- **Manager:** cohort matrix, adjusted signals, workload coverage, print/PDF.
- **Methodology & UML:** seven-stage explanation plus eight current diagrams.
- **Presentation:** eight-slide academic deck with speaker notes.

## Error and state behaviour

A new audit clears the previous repository's data when the target changes, so stale metrics cannot appear under a new repository header. If a same-repository refresh fails, the error banner notes that the dashboard is from the previous successful audit. The private-access modal is available from both the landing page and the workspace.

## Contributor dashboard

The merged-without-review card and table label were added after observing a real case where a contributor self-merged both PRs. The dashboard previously showed “Waiting / unavailable” without explaining why. It now shows:

- PRs in sample
- Median first-review latency
- **Merged without review**
- Triage signals

and a note explaining that merging is not a review and those PRs remain censored.

# Browser Extension

The Manifest V3 extension is a thin client over the same `/api/audit` endpoint.

- **Public mode:** no login; public repositories at the unauthenticated budget.
- **OAuth:** `read:user` via `chrome.identity`; the background worker exchanges the code through `POST /api/github/oauth/exchange`.
- **Fine-grained token:** repository-scoped private access.
- **Persisted state:** audits run in the service worker and restore loading, done, or error state when the popup reopens.
- **One repository field:** paste a link or use the current tab, with inline validation.
- **Branding:** fixed extension key, RevAudit logo, stable ID, popup UI.

# Deployment and Operations

## Services

- **GitHub Pages:** production frontend at `https://adityaraj868.github.io/revaudit/`, built from the `deploy` branch.
- **Render:** FastAPI service `revaudit-backend`.
- **Supabase:** project `lrusoisispsqutkiaqrv`, auth and PostgreSQL.
- **GitHub OAuth App:** owned by `ArchCoders7`, client ID `Ov23liJmnjUhTCVjcHR8`.

## Required configuration

- Supabase Site URL: `https://adityaraj868.github.io/revaudit/`
- Supabase redirect URLs: production and localhost `/revaudit/**`
- GitHub OAuth callback: `https://lrusoisispsqutkiaqrv.supabase.co/auth/v1/callback`
- Extension callback: `https://iomendeapkpepmlapflpdjnogjapccff.chromiumapp.org/`
- Render `FRONTEND_URL`: `https://adityaraj868.github.io/revaudit`
- Render `COOKIE_SECURE=true`
- Render `GITHUB_OAUTH_SCOPE=read:user user:email`

# Verification and Incidents

## Verification

- 25 backend tests pass.
- Frontend production build and lint pass.
- Extension JavaScript syntax checks pass.
- Live OAuth authorization requests were inspected and request only `user:email read:user`.
- Live public audits, PDF generation, CORS, extension origin, and token precedence were checked.
- The private-token modal was tested with a mocked 404/401 flow and a successful retry.
- The contributor dashboard was tested with mock merged-without-review PRs.

## Incidents that changed the design

| Incident | Root cause | Fix |
|---|---|---|
| Login landed on `localhost:3000` | Supabase Site URL pointed at a dead local origin | Correct Site URL and allowlist |
| Audit fell back to sample data | Backend CORS rejected the Pages origin | Explicit Pages origin in CORS |
| Generic “repository not found” on private audit | GitHub 404 conflates private, missing, and unauthorized | Actionable 404 + private-token modal |
| Median cards showed “not working” | Fewer than 50% of PRs had observed reviews | Explicit `median_not_reached` semantics and explanation |
| Contributor dashboard looked empty | Self-merged PRs were censored with no explanation | Merged-without-review card and label |
| OAuth asked for broad `repo` | Private access was routed through OAuth | `read:user` OAuth + fine-grained PAT |

# Current State and Roadmap

## Delivered

- Deployed React SPA, FastAPI API, Supabase auth/Postgres, extension, webhooks, and PDF reporting.
- Censoring-aware v2 statistical engine with uncertainty and support limits.
- Least-privilege access: `read:user` OAuth and repository-scoped PATs.
- Guided private-repository modal.
- Contributor, reviewer, and manager views.
- Eight current UML diagrams and updated methodology/presentation content.
- Formal report, implementation guide, 10-slide deck, and this evolution report.

## Known limitations

- Private OAuth is not read-only; private access requires a PAT or a future GitHub App.
- Role routes are authenticated but not fully role-authorized.
- Reviewer workload is reconstructed from the sampled queue, not GitHub’s private assignment state.
- No GitHub App installation tokens yet.
- No automatic webhook retry queue.
- No database migration framework; schema changes use additive `ensure_schema`.

## Next steps

1. **GitHub App** for one-click private-repository access with read-only permissions.
2. **Chrome Web Store** publication and managed extension deployment.
3. **Async audit jobs** for very large repositories.
4. **True RBAC** with organization and repository roles.
5. **Retention and deletion controls** for private data.

# Appendix A — Commit Timeline

The project has grown past 50 commits. The table below lists the major milestones from the first prototype to the final least-privilege work; merge commits and documentation-only follow-ups are omitted.

| Date | Commit | Subject |
|---|---|---|
| 2026-09-12 | `a84cb01` | first commit |
| 2026-09-12 | `6404641` | First draft |
| 2026-09-12 | `6695621` | Add project |
| 2026-09-12 | `5a7566e` | Add .gitignore and finalize RevAudit prototype for Team ArchCoders |
| 2026-09-12 | `9844752` | Add modern top navigation bar and Home landing page |
| 2026-09-12 | `8916f1a` | Streamline frontend |
| 2026-09-13 | `9162bad` | Setup GitHub Pages deployment |
| 2026-09-13 | `0ad47c0` | Add render.yaml for backend deployment |
| 2026-09-13 | `7d69766` | Point frontend to live Render backend |
| 2026-09-14 | `9862eb1` | Improved UI/UX |
| 2026-09-14 | `f2f3746` | Add RevAudit logo asset |
| 2026-09-14 | `29a5491` | Add hero background video |
| 2026-09-14 | `a3668af` | Fix hero video path |
| 2026-09-15 | `573a14d` | Fix Vite base path |
| 2026-09-15 | `12c56c7` | Fix UML diagram paths |
| 2026-09-15 | `255ff6a` | Fix UML visual rendering |
| 2026-09-15 | `b55650f` | Fix PlantUML source loading |
| 2026-09-15 | `c08969f` | Add collapsible sidebar and homepage navigation |
| 2026-09-15 | `8a5ec5b` | Edited teammates name |
| 2026-10-30 | `7a4644b` | Add reviewer and contributor dashboards |
| 2026-10-30 | `d176d67` | Upgrade review latency statistical engine |
| 2026-10-30 | `1679564` | Implement OAuth, pagination, PDF export, workload analytics |
| 2026-10-30 | `c248046` | Clean up merged dashboard lint warnings |
| 2026-10-30 | `6244e94` | Merge `origin/vaibhav` |
| 2026-11-17 | `179c2ca` | Authentication code added |
| 2026-11-21 | `58721f4` | Add Phase 2-4 deployment features |
| 2026-11-21 | `e0a9176` | Point Pages deploy at `deploy` branch |
| 2026-11-21 | `7341911` | Add complete formal project report |
| 2026-11-21 | `0f2a3ce` | Add RevAudit Chrome extension |
| 2026-11-21 | `5156a10` | Add public and signed-in modes |
| 2026-11-21 | `53a6402` | Point extension at censoring-aware API |
| 2026-11-21 | `bf913cc` | Document server token and user-token precedence |
| 2026-11-21 | `597c42c` | Clarify token precedence in results metadata |
| 2026-11-21 | `fae7f33` | Replace device flow with one-click OAuth |
| 2026-11-21 | `a059921` | Apply brand logo across extension and web |
| 2026-11-21 | `0354310` | Bump extension to 1.3.1 |
| 2026-11-21 | `38d3fad` | Show OAuth cancellation feedback |
| 2026-11-21 | `3262aea` | Replace repository alerts with inline errors |
| 2026-11-21 | `cddbc1c` | Use a single repository link field |
| 2026-11-21 | `dd15c5d` | Persist audits and restore state |
| 2026-11-21 | `a07d8ab` | Add extension chapter to formal report |
| 2026-11-24 | `cf03148` | Add 10-slide project deck |
| 2026-11-29 | `bcfa3b9` | Use least-privilege scopes and PAT access |
| 2026-11-29 | `5c72cab` | Update deck for least-privilege access |
| 2026-11-29 | `bc694af` | Reduce OAuth to `read:user` |
| 2026-11-29 | `eb20407` | Clarify verified scope in report |
| 2026-11-29 | `d6a611c` | Trim token to read-only audit permissions |
| 2026-11-29 | `8337aa7` | Remove broad-scope defaults and diagram labels |
| 2026-11-29 | `8a9967b` | Allow Pages origin in backend CORS |
| 2026-11-29 | `f08e9dc` | Show merged-without-review PRs |

# Appendix B — Key Files

| Area | Files |
|---|---|
| API | `backend/main.py`, `backend/statistical_engine.py`, `backend/github_client.py` |
| Persistence | `backend/models.py`, `backend/persistence.py`, `backend/database.py` |
| Auth | `backend/auth.py`, `backend/main.py`, `frontend/src/lib/supabase.js` |
| Reports | `backend/reporting.py`, `backend/main.py` |
| Webhooks | `backend/webhooks.py` |
| Frontend shell | `frontend/src/App.jsx`, `frontend/src/components/` |
| Role views | `ContributorDashboard.jsx`, `ReviewerDashboard.jsx`, `ManagerDashboard.jsx` |
| Private access | `PrivateRepoAccessModal.jsx`, `LandingPage.jsx`, `lib/api.js` |
| Extension | `extension/manifest.json`, `background.js`, `popup.html`, `popup.js` |
| DIagrams | `docs/diagrams/*.puml`, `frontend/src/data/diagramsData.js` |
| Presentation | `frontend/src/data/presentationData.js`, `docs/PRESENTATION_CONTENT.md` |
| Deployment | `.github/workflows/deploy-frontend.yml`, `render.yaml` |

# Appendix C — Glossary

| Term | Meaning |
|---|---|
| **Censoring** | An observation whose event has not occurred by the audit time or terminal state |
| **First independent review** | A non-bot review by someone other than the PR author |
| **KM median** | Kaplan–Meier estimate of the time by which 50% of a cohort has been reviewed |
| **Bootstrap CI** | Percentile interval from resampling the observed records |
| **Huber regression** | Robust regression less sensitive to outliers than ordinary least squares |
| **Workload rule** | `1.5 + 0.15 × active review queue` |
| **PAT** | GitHub personal access token; fine-grained tokens can be repository-scoped |
| **MV3** | Chrome Manifest V3 extension platform |
| **Provider token** | GitHub access token obtained through OAuth |
| **RSC** | Not used in this project; included only to avoid confusion with role-based access control |

*End of report.*

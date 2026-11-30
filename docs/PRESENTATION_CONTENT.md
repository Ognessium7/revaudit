# RevAudit: Presentation Deck & Speaking Notes

**Course:** UCS503 Software Engineering Laboratory  
**Project:** RevAudit — Censoring-Aware GitHub Review Effort Analytics  
**Team:** Team ArchCoders  
**Members:** Sparsh Khandelwal (Backend & Statistics), Dheeraj (Architecture & UML), Adityaraj Singh (Frontend & Extension), Vaibhav Goyal (QA & Presentation)

---

### Slide 1: Title & Overview

**Title:** RevAudit: Censoring-Aware Review Effort Analytics  
**Subtitle:** From a statistical prototype to a deployed web app, API, browser extension, and formal report

- **Core problem:** time-to-merge conflates PR size, reviewer workload, abandoned work, and self-merged PRs.
- **Empirical solution:** measure time to first independent human review, retain censored PRs, and estimate Kaplan–Meier cohort medians with bootstrapped uncertainty.
- **Delivered system:** GitHub Pages SPA, Render FastAPI API, Supabase auth/Postgres, signed webhooks, PDF reporting, and a Manifest V3 extension.

> **Speaker notes:** RevAudit began as a review-latency prototype and is now a deployed system. The core claim is simple: measure the review queue, not time-to-merge. The final system includes a React app on GitHub Pages, a FastAPI engine on Render, Supabase auth/Postgres, a browser extension, PDF reports, and a formal report.

---

### Slide 2: The Problem

**Title:** Raw Turnaround Metrics Hide Three Confounders

1. **Size confound:** a documentation typo and a 2,000-line refactor are not the same review job.
2. **Workload confound:** a reviewer with an active queue cannot provide the same latency as an idle reviewer.
3. **Censoring and self-merge bias:** open PRs, closed-unreviewed PRs, and self-merged PRs disappear from complete-case averages.

**Takeaway:** review latency is right-skewed and censored. The correct default is a survival-aware cohort median with visible uncertainty and coverage.

> **Speaker notes:** Self-merge is a special case of censoring: merging is not a review event. If we average only reviewed PRs, we silently delete the work that waited longest or never received a formal review.

---

### Slide 3: Methodology

**Title:** The Five-Stage Censoring-Aware Pipeline

1. **Auth & ingest:** Supabase OAuth (`read:user`) or a fine-grained token; paginated PRs, details, and issue timelines.
2. **Censor:** first independent human review is the event; open, closed-unreviewed, and self-merged PRs stay right-censored.
3. **Stratify:** Small ≤100 lines/≤5 files; Medium ≤1,000/≤20; Large above either cutoff; Unknown when metadata is missing.
4. **Estimate:** Kaplan–Meier median per cohort; bootstrap 95% interval only when sample and event support permit.
5. **Triage:** Huber regression on log latency plus the workload rule `1.5 + 0.15 × active queue`.

**Diagram:** `docs/diagrams/02_sequence_audit_request.puml`

> **Speaker notes:** Authentication comes first because the GitHub API budget determines whether a 50-PR audit can finish. Every later stage preserves the evidence needed to audit the result.

---

### Slide 4: Live Case Study

**Title:** Live Validation: `django/django`

- **Sample:** 50 recent PRs across a nine-day window.
- **Observed first reviews:** 20.
- **Censored observations:** 30.
- **Flagged adjusted anomalies:** Not scored — the Huber model has insufficient data.

| Cohort | n | Median | 95% CI | Workload rule |
|---|---:|---|---|---|
| Small (≤100 lines/≤5 files) | 39 | **46.34 hours** | **[12.22, 69.83]** | `1.5 + 0.15 × queue` |
| Medium (≤1,000/≤20) | 11 | **63.24 hours** | Unavailable (5 events) | `1.5 + 0.15 × queue` |
| Large | 0 | — | — | — |

**Censoring takeaway:** 30 PRs had no formal first review and remain censored. After correcting the Kaplan–Meier censoring order, both cohorts yield an estimated median; only Small has enough event support for a bootstrap interval.

**Diagram:** `docs/diagrams/04_sequence_statistical_baseline.puml`

> **Speaker notes:** This is a live sample, not a mock. The Small cohort has a 46-hour median with a bootstrap interval; the Medium cohort has a 63-hour median without a stable interval. The censored PRs remain in the curve. The anomaly model reports insufficient data, which is not the same as zero anomalies.

---

### Slide 5: Architecture

**Title:** Deployed Architecture and Least-Privilege Access

- **React SPA / GitHub Pages:** overview, contributor, reviewer, and manager views; shared audit payload; print-ready report; private-token modal.
- **FastAPI / Render:** audit, history, webhook, OAuth exchange, and PDF endpoints; stateless analysis and background PostgreSQL mirroring.
- **Supabase / PostgreSQL:** GitHub OAuth broker for identity; persisted users, repositories, PRs, reviews, sessions, and audit history.
- **GitHub REST API + webhooks:** paginated PRs and timelines; signed `pull_request.closed` ingestion; 5,000 requests/hour for authenticated users.
- **Manifest V3 extension:** public mode, OAuth for public repositories, fine-grained token for private repositories, persisted service-worker state.
- **Least privilege:** OAuth asks only for `read:user`; private repositories use repository-scoped Pull requests/Issues/Metadata read tokens; no broad `repo` scope and no server-side token persistence.

**Diagram:** `docs/diagrams/06_class_diagram.puml`

> **Speaker notes:** The SPA and extension call the same `/api/audit` contract. Supabase handles identity and the relational mirror; Render runs the statistical engine and PDF builder. The private-token modal turns an access error into a guided recovery step.

---

### Slide 6: Team Contributions

**Title:** Roles, Responsibilities, and Delivered Artifacts

- **Sparsh Khandelwal — Backend & Statistical Engine:** FastAPI routes, persistence, webhooks, PDF reporting, Kaplan–Meier/bootstrap/Huber/workload engine, 25 backend tests.
- **Dheeraj — Architecture & UML:** eight current sequence/class diagrams, formal report, implementation guide, CORS/deployment, least-privilege design.
- **Adityaraj Singh — Frontend & Extension:** role-based SPA, contributor dashboard, Manifest V3 extension, private-repository modal, PDF/print UX.
- **Vaibhav Goyal — QA & Presentation:** live endpoint verification, CORS/OAuth/PAT regression checks, report and slide review, edge-case testing.

> **Speaker notes:** The work split follows the system boundaries. The final artifacts are integrated: the diagrams describe the code, the report describes the deployed system, and the presentation uses the same audit payload as the live demo.

---

### Slide 7: Roadmap

**Title:** What Is Already Done and What Comes Next

- **Done:** persistence, signed webhooks, role views, extension, PDF reporting, least-privilege OAuth/PAT access.
- **Next — GitHub App:** one-click private-repository audits with read-only permissions and no broad `repo` scope.
- **Next — Chrome Web Store:** published extension with automatic updates and managed deployment.
- **Next — async audit jobs:** queued workers, progress events, retries, and larger repository support.
- **Next — true RBAC:** organization/repository roles, admin policy controls, retention rules, and audit-log export.

**Diagram:** `docs/diagrams/08_sequence_private_token.puml`

> **Speaker notes:** The remaining access improvement is a GitHub App. It gives one-click private access with fine-grained read permissions, without requesting the broad repo scope.

---

### Slide 8: Ethical Safeguards

**Title:** Statistical Rigor Without Punitive Misuse

1. **No individual verdicts:** process patterns only; no blame scores or developer rankings.
2. **Merging is not reviewing:** self-merged and closed-unreviewed PRs remain censored and are labelled explicitly.
3. **Uncertainty is visible:** medians, intervals, and adjusted signals appear only when support permits; “median not reached” is valid.
4. **Least-privilege access:** `read:user` OAuth, repository-scoped private tokens, and no server-side token persistence.

> **Speaker notes:** These guardrails follow directly from the statistics. A self-merge is not a fast review. A median the data cannot support is not a failure. And a review audit should not require write access to every private repository.

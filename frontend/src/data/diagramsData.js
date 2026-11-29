export const UML_DIAGRAMS = [
  {
    id: '01_sequence_oauth',
    num: '01',
    title: 'Contributor Login via Supabase GitHub OAuth',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/01_sequence_oauth.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/01_sequence_oauth.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/01_sequence_oauth.svg`,
    sourceFile: 'docs/diagrams/01_sequence_oauth.puml',
    description: 'Models the Supabase-brokered GitHub OAuth handoff with the minimum read:user scope, Pages callback, provider-token capture, and backend identity check. Private repositories are handled separately by the fine-grained PAT flow.',
    puml: `@startuml sequence_oauth
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Supabase GitHub OAuth (Public Identity)

actor "Contributor\n(Reviewer/Lead)" as User
participant "React SPA\n(GitHub Pages)" as Frontend
participant "Supabase Auth\n(GitHub broker)" as Supabase
participant "GitHub OAuth\nProvider" as GitHub
participant "FastAPI Backend\n(Render)" as Backend

User -> Frontend : Click "Sign in with GitHub"
activate Frontend

Frontend -> Supabase : GET /auth/v1/authorize\nprovider=github\nscopes=read:user\nredirect_to=Pages URL
activate Supabase

Supabase -> GitHub : GET /login/oauth/authorize\nclient_id=RevAudit\nscope=read:user\nredirect_uri=Supabase callback
activate GitHub
GitHub --> User : Consent screen\n(profile + email only)
User -> GitHub : Authorize RevAudit
GitHub --> Supabase : GET /auth/v1/callback?code=...
deactivate GitHub

Supabase -> GitHub : POST /login/oauth/access_token\n{client_id, client_secret, code}
activate GitHub
GitHub --> Supabase : access_token (read:user, user:email)
deactivate GitHub

Supabase --> Frontend : Redirect to Pages\n#access_token & #provider_token
deactivate Supabase

Frontend -> Frontend : Persist Supabase session\nand GitHub provider token
Frontend -> Backend : GET /api/auth/me\nAuthorization: Bearer provider_token
activate Backend
Backend -> GitHub : GET /user
activate GitHub
GitHub --> Backend : id, login, avatar_url
deactivate GitHub
Backend --> Frontend : {authenticated: true, user}
deactivate Backend

Frontend --> User : Signed in; 5,000 requests/hour
deactivate Frontend

note over Frontend, Backend
OAuth is limited to identity and public repository reads.
Private repositories use the fine-grained PAT flow (diagram 08).
end note

@enduml`
  },
  {
    id: '02_sequence_audit_request',
    num: '02',
    title: 'Frontend Requesting a Repository Audit',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/02_sequence_audit_request.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/02_sequence_audit_request.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/02_sequence_audit_request.svg`,
    sourceFile: 'docs/diagrams/02_sequence_audit_request.puml',
    description: 'Traces the v2 audit request: repository selection, bearer/session/server token precedence, GitHub ingestion, censoring-aware engine output, background persistence, and the private-access error branch.',
    puml: `@startuml sequence_audit_request
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Frontend Audit Request (v2 Censoring-Aware Payload)

actor "User / Review Lead" as User
participant "React SPA\n(Overview / Role Views)" as Frontend
participant "FastAPI\n/api/audit" as API
participant "GitHubClient" as GH
participant "Statistical Engine" as Engine
database "PostgreSQL\n(history mirror)" as DB

User -> Frontend : Enter owner/repo and click "Audit"
activate Frontend

Frontend -> Frontend : loading = true\nclear previous repository data
Frontend -> API : GET /api/audit?owner={owner}&repo={repo}&limit=50\nAuthorization: Bearer <user token> (optional)
activate API

API -> API : Token precedence\nuser bearer > backend session > GITHUB_TOKEN
API -> GH : Fetch sample + enrich timelines (diagram 03)
activate GH
GH --> API : raw PRs, change details, timelines
deactivate GH

API -> Engine : finalize_analysis(records, metadata)
activate Engine
Engine --> API : v2 payload\ncohorts, censoring, workload, warnings
deactivate Engine

API --> Frontend : 200 OK JSON
API --> DB : background persist_audit_result(result)
deactivate API

Frontend -> Frontend : Render overview, contributor,\nreviewer, and manager views
Frontend --> User : Live audit dashboard
deactivate Frontend

alt HTTP 401 / 403 / 404
    API --> Frontend : Actionable access error
    Frontend -> User : PrivateRepoAccessModal\n(fine-grained PAT + help)
else HTTP 429
    API --> Frontend : Rate-limit detail
    Frontend -> User : Wait or sign in for 5,000/hour
end

@enduml`
  },
  {
    id: '03_sequence_github_fetch',
    num: '03',
    title: 'Backend Ingestion & Pagination from GitHub',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/03_sequence_github_fetch.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/03_sequence_github_fetch.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/03_sequence_github_fetch.svg`,
    sourceFile: 'docs/diagrams/03_sequence_github_fetch.puml',
    description: 'Documents bounded Link-header pagination, PR detail enrichment, issue-timeline review events, and actionable 401/403/404/429 handling for user tokens and the server token.',
    puml: `@startuml sequence_github_fetch
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Backend Ingestion & Pagination from GitHub

participant "FastAPI\n(/api/audit)" as API
participant "GitHubClient" as Client
participant "GitHub REST API v3" as GitHub

API -> Client : _audit(owner, repo, limit)
activate Client

Client -> GitHub : GET /repos/{owner}/{repo}/pulls?state=all\n&sort=created&direction=desc&per_page=100&page={n}\nAuthorization: Bearer <user or server token>
activate GitHub

loop Link-header pagination until sample limit
    alt HTTP 200 OK
        GitHub --> Client : PR page + Link: rel="next"\nX-RateLimit-Remaining
        Client -> Client : Append page to sample
    else HTTP 401 Unauthorized
        GitHub --> Client : 401 Unauthorized
        Client --> API : Token rejected; sign in again
    else HTTP 404 Not Found
        GitHub --> Client : 404 Not Found
        Client --> API : Not found, private, or token lacks access
    else HTTP 403 / 429 rate limited
        GitHub --> Client : 403 / 429 + reset headers
        Client --> API : Rate-limit detail with reset time
    end
end
deactivate GitHub

loop For each sampled PR (batched, parallel)
    Client -> GitHub : GET /repos/{owner}/{repo}/pulls/{number}\n(additions, deletions, changed_files)
    Client -> GitHub : GET /repos/{owner}/{repo}/issues/{number}/timeline\n(reviewed, review_requested, commented, ready_for_review)
    GitHub --> Client : PR detail + timeline events
end

Client --> API : Enriched records + enrichment warnings
deactivate Client

@enduml`
  },
  {
    id: '04_sequence_statistical_baseline',
    num: '04',
    title: 'Statistical Engine: Censoring-Aware Baselines',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/04_sequence_statistical_baseline.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/04_sequence_statistical_baseline.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/04_sequence_statistical_baseline.svg`,
    sourceFile: 'docs/diagrams/04_sequence_statistical_baseline.puml',
    description: 'Shows first independent-review detection, right-censoring, size cohorts, Kaplan–Meier medians, bootstrap intervals, Huber regression, and the workload-adjusted threshold with explicit support limits.',
    puml: `@startuml sequence_statistical_baseline
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Statistical Engine — Censoring-Aware Baselines & Triage

participant "FastAPI Controller" as API
participant "Record Builder\nstatistical_engine.py" as Records
participant "Survival & Robust Model\nNumPy" as Model

API -> Records : build_pull_request_record(raw, detail, timeline, as_of)
activate Records

Records -> Records : eligible_at = created_at\nor ready_for_review for drafts
Records -> Records : First independent human review\nreviewer != author and reviewer not a bot

alt first review observed
    Records -> Records : review_latency = first_review - eligible_at
else no first review
    Records -> Records : right-censor at merged_at,\nclosed_at, or audit timestamp
end

Records -> Records : Classify cohort by changed lines/files\nSmall ≤100 lines & ≤5 files\nMedium ≤1,000 lines & ≤20 files\nLarge above either cutoff, Unknown if missing
Records --> API : Normalized PR records
deactivate Records

API -> Model : finalize_analysis(records, owner, repo, metadata)
activate Model

Model -> Model : Kaplan–Meier median per cohort\n(median only when S(t) reaches 0.5)
Model -> Model : Bootstrap 500 resamples\n95% CI only when n ≥ 10 and events ≥ 5
Model -> Model : Huber regression on log latency\nwhen ≥ 25 observed first reviews
Model -> Model : Workload threshold\n1.5 + 0.15 × active review queue
Model -> Model : Data-quality warnings for\ncensoring, coverage, and insufficient support

Model --> API : baseline_medians, anomalies,\nworkload_summary, data_quality
deactivate Model

note over Model
No confidence interval or adjusted signal is fabricated
when the event count or sample support is insufficient.
Self-merged PRs remain censored because merging is not a review.
end note

@enduml`
  },
  {
    id: '05_sequence_pdf_export',
    num: '05',
    title: 'PDF Audit Report Compilation',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/05_sequence_pdf_export.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/05_sequence_pdf_export.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/05_sequence_pdf_export.svg`,
    sourceFile: 'docs/diagrams/05_sequence_pdf_export.puml',
    description: 'Documents the implemented reporting path: audit payload serialization, optional bearer token, server-side ReportLab compilation, and browser download.',
    puml: `@startuml sequence_pdf_export
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: PDF Audit Report Compilation

actor "User / Review Lead" as User
participant "React SPA\n(Report Generator)" as Frontend
participant "FastAPI Backend\n/api/reports/pdf" as Backend
participant "ReportLab PDF Engine" as PDFEngine

User -> Frontend : Click "PDF Report"
activate Frontend

Frontend -> Frontend : Serialize current audit state\n(owner, repo, baselines, workload, anomalies)

Frontend -> Backend : POST /api/reports/pdf\nAuthorization: Bearer <user token> (optional)\n{owner, repo, baselines, workload, anomalies}
activate Backend

Backend -> Backend : Validate audit payload\nand optional bearer token

alt valid payload
    Backend -> PDFEngine : build_audit_pdf(audit_payload)
    activate PDFEngine
    PDFEngine -> PDFEngine : Render header and executive summary
    PDFEngine -> PDFEngine : Build cohort baseline charts
    PDFEngine -> PDFEngine : Build workload-adjusted matrix\nand anomaly table
    PDFEngine -> PDFEngine : Compile application/pdf stream
    PDFEngine --> Backend : PDF byte buffer
    deactivate PDFEngine
    Backend --> Frontend : 200 OK application/pdf\nContent-Disposition: attachment
    Frontend -> Frontend : Create Blob URL and download
    Frontend --> User : RevAudit_{owner}_{repo}.pdf
else invalid payload
    Backend --> Frontend : 4xx error detail
    Frontend --> User : Export error message
end

deactivate Backend
deactivate Frontend

@enduml`
  },
  {
    id: '06_class_diagram',
    num: '06',
    title: 'RevAudit Domain Class Architecture',
    type: 'Class Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/06_class_diagram.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/06_class_diagram.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/06_class_diagram.svg`,
    sourceFile: 'docs/diagrams/06_class_diagram.puml',
    description: 'Defines the persisted domain model for users, repositories, pull requests, review events, auth sessions, and the statistical model behind cohort baselines and triage signals.',
    puml: `@startuml class_diagram
!theme plain
skinparam classAttributeIconSize 0
skinparam linetype ortho

title Class Diagram: RevAudit Domain Architecture

class User {
    +id: int
    +github_id: int
    +login: string
    +avatar_url: string
    +created_at: DateTime
    +authored_prs(): List<PullRequest>
    +reviews(): List<ReviewEvent>
}

class Repository {
    +id: int
    +owner: string
    +name: string
    +default_branch: string
    +last_synced_at: DateTime
    +created_at: DateTime
    +updated_at: DateTime
    +pull_requests(): List<PullRequest>
}

class PullRequest {
    +id: int
    +repo_id: int
    +pr_number: int
    +title: string
    +author_id: int
    +state: string
    +body_length: int
    +size_category: string
    +additions: int
    +deletions: int
    +changed_files: int
    +created_at: DateTime
    +merged_at: DateTime
    +closed_at: DateTime
    +first_review_at: DateTime
    +time_to_first_review_hours: float
    +reviewer_login: string
    +reviewer_workload: int
    +dynamic_threshold_ratio: float
    +is_workload_anomaly: bool
    +is_anomaly: bool
}

class ReviewEvent {
    +id: int
    +github_review_id: int
    +pr_id: int
    +reviewer_id: int
    +state: string
    +submitted_at: DateTime
    +reviewer_workload: int
}

class AuthSession {
    +id: int
    +session_hash: string
    +user_id: int
    +encrypted_access_token: string
    +expires_at: DateTime
}

class StatisticalModel {
    +analysis_version: string
    +sample_limit: int
    +censoring_rule: string
    +cohorts: Map<string, Cohort>
    +baseline_medians: Map<string, float>
    +workload_summary: Map
    +compute_cohorts(records): Map
    +kaplan_meier_median(records): float
    +bootstrap_interval(records, 500): Tuple
    +flag_adjusted_signals(records): List
}

User "1" -- "0..*" Repository : audits >
Repository "1" *-- "0..*" PullRequest : contains >
User "1" -- "0..*" PullRequest : authors >
PullRequest "1" *-- "0..*" ReviewEvent : receives >
User "1" -- "0..*" ReviewEvent : submits >
User "1" -- "0..*" AuthSession : owns >
StatisticalModel ..> PullRequest : analyzes & censors >
StatisticalModel ..> Repository : evaluates cohorts >

@enduml`
  },
  {
    id: '07_sequence_reviewer_workload',
    num: '07',
    title: 'Reviewer Workload Snapshot',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/07_sequence_reviewer_workload.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/07_sequence_reviewer_workload.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/07_sequence_reviewer_workload.svg`,
    sourceFile: 'docs/diagrams/07_sequence_reviewer_workload.puml',
    description: 'Explains how sampled review events, explicit review requests, and open-PR queue pressure become a transparent first-review workload snapshot.',
    puml: `@startuml sequence_reviewer_workload
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Reviewer Workload Snapshot

participant "GitHub REST API" as GitHub
participant "FastAPI Ingestion" as API
database "review_events" as Events
participant "Workload Analyzer" as Model
participant "React Dashboard" as UI

API -> GitHub : GET /issues/{number}/timeline
GitHub --> API : reviewed, review_requested,\ncommented, ready_for_review events
API -> Events : Upsert independent first review\n(reviewer != author, not bot)
API -> Model : Analyze sampled review activity
Model -> Model : For each first review, count other\nsampled PRs still open at that timestamp
Model -> Model : Track explicit review requests\nand queue pressure
Model --> API : first-review workload, queue size,\nthreshold, latency correlation
API --> UI : workload_summary + per-PR metrics
UI --> UI : Render reviewer queue and\nworkload-adjusted audit report

note right of Model
Workload is reconstructed from the sampled queue
and explicit review requests. It is a transparent
congestion proxy, not GitHub's private assignment state.
end note

@enduml`
  },
  {
    id: '08_sequence_private_token',
    num: '08',
    title: 'Private Repository Access via Fine-Grained PAT',
    type: 'Sequence Diagram',
    svgPath: `${import.meta.env.BASE_URL}diagrams/08_sequence_private_token.svg`,
    pumlPath: `${import.meta.env.BASE_URL}diagrams/08_sequence_private_token.puml`,
    fallbackSvg: `${import.meta.env.BASE_URL}diagrams/08_sequence_private_token.svg`,
    sourceFile: 'docs/diagrams/08_sequence_private_token.puml',
    description: 'Documents the private-repository modal: token creation guidance, selected-repository read permissions, browser-only storage, profile verification, and the authenticated retry.',
    puml: `@startuml sequence_private_token
!theme plain
autonumber
skinparam BoxPadding 10

title Sequence Diagram: Private Repository Access via Fine-Grained PAT

actor "User" as User
participant "React SPA\n(PrivateRepoAccessModal)" as Frontend
participant "GitHub Settings" as Settings
participant "FastAPI Backend" as Backend
participant "GitHub REST API" as GitHub

User -> Frontend : Audit failed with 401 / 403 / 404
Frontend -> User : Open private-repository modal\nwith token instructions
User -> Settings : Create fine-grained PAT
Settings --> User : github_pat_...
note right of Settings
Select only the required repositories.
Grant Pull requests: Read, Issues: Read,
and Metadata: Read. No write permissions.
end note

User -> Frontend : Paste token and click "Connect and retry"
Frontend -> Frontend : Keep token in browser storage\n(not server-side database)
Frontend -> Backend : GET /api/auth/me\nAuthorization: Bearer github_pat_...
Backend -> GitHub : GET /user
GitHub --> Backend : id, login, avatar_url
Backend --> Frontend : authenticated user

Frontend -> Backend : GET /api/audit?owner={owner}&repo={repo}\nAuthorization: Bearer github_pat_...
Backend -> GitHub : GET /repos/{owner}/{repo}/pulls\nAuthorization: Bearer github_pat_...
GitHub --> Backend : private repository data
Backend --> Frontend : 200 OK v2 audit payload
Frontend --> User : Private audit succeeds

alt token invalid or missing repository access
    Backend --> Frontend : 401 / 403 / 404 detail
    Frontend -> User : Keep modal open and explain\nwhich permission or repository is missing
end

@enduml`
  }
];

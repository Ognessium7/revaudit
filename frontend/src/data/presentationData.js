export const PRESENTATION_SLIDES = [
  {
    id: '01_title',
    num: '01',
    category: 'Introduction',
    title: 'RevAudit: Censoring-Aware Review Effort Analytics',
    subtitle: 'From a statistical prototype to a deployed web app, API, browser extension, and formal report',
    metadata: {
      team: 'Team ArchCoders',
      course: 'UCS503 Software Engineering Laboratory',
      members: ['Sparsh Khandelwal (Backend/Math)', 'Dheeraj (Architecture/UML)', 'Adityaraj Singh (Frontend/UI)', 'Vaibhav Goyal (QA/Testing)']
    },
    keyPoints: [
      {
        title: 'Core Engineering Problem',
        text: 'Time-to-merge conflates PR complexity, reviewer workload, abandoned work, and self-merged PRs. A flat average cannot tell a 10-line fix from a subsystem rewrite.'
      },
      {
        title: 'Empirical Solution',
        text: 'A v2 statistical engine measures time to first independent human review, keeps censored PRs in the estimate, and reports Kaplan–Meier medians with bootstrapped uncertainty.'
      },
      {
        title: 'Delivered System',
        text: 'GitHub Pages SPA, Render FastAPI API, Supabase auth/Postgres, signed webhooks, PDF reporting, and a Manifest V3 browser extension with public, OAuth, and fine-grained-token modes.'
      }
    ],
    speakerNotes: "Welcome. RevAudit began as a review-latency prototype and is now a deployed system. The core claim is simple: measure the review queue, not time-to-merge. The final system includes a React app on GitHub Pages, a FastAPI engine on Render, Supabase auth/Postgres, a browser extension, PDF reports, and a formal report. We also reduced GitHub access to the minimum: read:user OAuth for identity, and fine-grained read-only tokens for private repositories.",
    diagramId: null
  },
  {
    id: '02_problem',
    num: '02',
    category: 'The Problem',
    title: 'Raw Turnaround Metrics Hide Three Confounders',
    subtitle: 'Why flat averages fail review-process analysis',
    keyPoints: [
      {
        title: 'Size Confound',
        text: 'A documentation typo and a 2,000-line refactor are not the same review job. Flat latency compares them as if they were.'
      },
      {
        title: 'Workload Confound',
        text: 'A reviewer with an active queue cannot provide the same latency as an idle reviewer. Queue pressure is not a property of the pull request.'
      },
      {
        title: 'Censoring & Self-Merge Bias',
        text: 'Open PRs, closed-unreviewed PRs, and self-merged PRs disappear from complete-case averages. The slowest and least-reviewed work is systematically removed.'
      }
    ],
    statisticalTakeaway: 'Review latency is right-skewed and censored. The correct default is a survival-aware cohort median, with uncertainty and coverage shown explicitly — not an arithmetic mean over only the PRs that happened to be reviewed.',
    speakerNotes: "Three confounders motivate the design: PR size, reviewer workload, and censoring. Self-merge is a special case of censoring: merging is not a review event. If we average only reviewed PRs, we silently delete the work that waited longest or never received a formal review. RevAudit keeps those observations in the denominator.",
    diagramId: null
  },
  {
    id: '03_solution',
    num: '03',
    category: 'Methodology',
    title: 'The Five-Stage Censoring-Aware Pipeline',
    subtitle: 'From GitHub ingestion to adjusted process triage',
    stages: [
      {
        step: '1. Auth & Ingest',
        desc: 'Supabase OAuth (read:user) or a fine-grained PAT; paginated PRs, details, and issue timelines.'
      },
      {
        step: '2. Censor',
        desc: 'First independent human review is the event. Open, closed-unreviewed, and self-merged PRs stay right-censored.'
      },
      {
        step: '3. Stratify',
        desc: 'Small ≤100 lines/≤5 files; Medium ≤1,000/≤20; Large above either cutoff; Unknown when metadata is missing.'
      },
      {
        step: '4. Estimate',
        desc: 'Kaplan–Meier median per cohort; bootstrap 95% interval only when sample and event support permit.'
      },
      {
        step: '5. Triage',
        desc: 'Huber regression on log latency plus the workload rule 1.5 + 0.15 × active queue. Signals are not quality scores.'
      }
    ],
    speakerNotes: "The pipeline has five stages. Authentication is first because the GitHub API budget determines whether a 50-PR audit can finish. The engine then builds one record per PR, identifies the first independent review, censors the rest, assigns a size cohort, estimates survival medians, and finally adds robust and workload-adjusted triage signals. Every stage preserves the evidence needed to audit the result.",
    diagramId: '02_sequence_audit_request'
  },
  {
    id: '04_validation',
    num: '04',
    category: 'Empirical Case Study',
    title: 'Live Validation: django/django',
    subtitle: '50 live pull requests across a nine-day window, including 30 censored observations',
    caseStudy: {
      repo: 'django/django',
      totalSample: 50,
      totalClosed: 30,
      mergedCount: 11,
      observedCount: 20,
      censoredCount: 30,
      anomaliesCount: 0,
      cohorts: [
        { name: 'Small (≤100 lines, ≤5 files)', n: 40, median: 'Median not reached', ci: 'Unavailable (15 events / 25 censored)', threshold: '1.5 + 0.15 × queue' },
        { name: 'Medium (≤1,000 lines, ≤20 files)', n: 10, median: '63.24 hours', ci: 'Unavailable (5 events)', threshold: '1.5 + 0.15 × queue' }
      ],
      note: 'Thirty PRs had no formal first review and remain censored. The Small cohort therefore reports “median not reached” instead of averaging only its 15 observed reviews. The Medium cohort has enough events to estimate a median, but not enough support for a stable 95% interval.'
    },
    speakerNotes: "This is a live django/django sample, not a mock. Fifty recent PRs produced 20 observed first reviews and 30 censored observations. The Small cohort has 40 PRs but only 15 observed reviews, so the survival curve never reaches 50% and the median is reported as not reached. The Medium cohort has a 63-hour median but too little event support for a stable interval. This is the behaviour we want: report what the data supports, and refuse to fabricate the rest.",
    diagramId: '04_sequence_statistical_baseline'
  },
  {
    id: '05_architecture',
    num: '05',
    category: 'System Design',
    title: 'Deployed Architecture and Least-Privilege Access',
    subtitle: 'One API contract shared by the web app, extension, webhooks, and reports',
    architecturePoints: [
      {
        layer: 'React SPA · GitHub Pages',
        details: 'Hash-routed overview, contributor, reviewer, and manager views; shared audit payload; print-ready manager report; private-token modal when access is denied.'
      },
      {
        layer: 'FastAPI · Render',
        details: 'Audit, history, webhook, OAuth exchange, and PDF endpoints. Stateless analysis, in-memory cache, and background PostgreSQL mirroring.'
      },
      {
        layer: 'Supabase · Auth + PostgreSQL',
        details: 'GitHub OAuth broker for identity, plus persisted users, repositories, PRs, review events, auth sessions, and audit history.'
      },
      {
        layer: 'GitHub REST API + Webhooks',
        details: 'Paginated PRs and issue timelines; signed pull_request.closed ingestion; 5,000 requests/hour for authenticated users.'
      },
      {
        layer: 'Manifest V3 Extension',
        details: 'Public mode, OAuth for public repositories and 5,000/hour, fine-grained token for private repositories, persisted service-worker audit state.'
      },
      {
        layer: 'Least-Privilege Access',
        details: 'OAuth requests read:user only. Private repositories use repository-scoped Pull requests/Issues/Metadata read tokens. No broad repo scope and no server-side token persistence.'
      }
    ],
    speakerNotes: "The deployed architecture is one engine with several surfaces. The SPA and extension call the same /api/audit contract. Supabase handles identity and stores the relational mirror. Render runs the statistical engine and PDF report builder. GitHub supplies PR data and signed webhooks. Access is deliberately split: read:user OAuth for identity and public reads, and a fine-grained read-only token for private repositories. The private-token modal turns an access error into a guided recovery step.",
    diagramId: '06_class_diagram'
  },
  {
    id: '06_team',
    num: '06',
    category: 'Team ArchCoders',
    title: 'Roles, Responsibilities, and Delivered Artifacts',
    subtitle: 'How the team moved from prototype to a deployed, documented system',
    members: [
      {
        name: 'Sparsh Khandelwal',
        role: 'Backend & Statistical Engine Lead',
        badge: 'Python / FastAPI / NumPy',
        deliverables: [
          'FastAPI routes, persistence, webhooks, and PDF reporting',
          'Censoring-aware engine: Kaplan–Meier, bootstrap, Huber, workload rule',
          'GitHub API ingestion, token precedence, and error handling',
          '25 backend tests covering auth, persistence, workload, and reports'
        ]
      },
      {
        name: 'Dheeraj',
        role: 'System Architecture & UML Lead',
        badge: 'PlantUML / Deployment',
        deliverables: [
          'Eight current sequence/class diagrams, including OAuth, audit, ingestion, statistical, workload, and private-token flows',
          'Formal report, implementation guide, and deployment configuration',
          'CORS, Pages/Render/Supabase integration, and least-privilege design',
          'This presentation and the project evolution report'
        ]
      },
      {
        name: 'Adityaraj Singh',
        role: 'Frontend & Extension Lead',
        badge: 'React 19 / Tailwind / MV3',
        deliverables: [
          'Role-based SPA: overview, contributor, reviewer, and manager views',
          'Contributor dashboard with merged-without-review visibility',
          'Browser extension with public, OAuth, and private-token modes',
          'Private-repository modal, inline validation, and PDF/print UX'
        ]
      },
      {
        name: 'Vaibhav Goyal',
        role: 'QA, Verification & Presentation Lead',
        badge: 'QA / Validation / Slides',
        deliverables: [
          'Live endpoint verification across public repositories and auth modes',
          'CORS, deployment, OAuth-scope, and private-token regression checks',
          'Report and slide review, rubric compliance, and demo rehearsal',
          'Edge cases: rate limits, 404s, self-merged PRs, and insufficient support'
        ]
      }
    ],
    speakerNotes: "The work split follows the system boundaries: backend and statistics, architecture and documentation, frontend and extension, and QA/verification. The important point is that the final artifacts are integrated: the diagrams describe the code, the report describes the deployed system, and the presentation uses the same audit payload you can open in the live demo.",
    diagramId: null
  },
  {
    id: '07_roadmap',
    num: '07',
    category: 'Future Scope',
    title: 'What Is Already Done and What Comes Next',
    subtitle: 'Production foundation delivered; next steps focus on access and scale',
    roadmapItems: [
      {
        title: '1. GitHub App for Private Repos',
        desc: 'Replace the manual PAT with a read-only GitHub App installed on selected repositories or all repositories. One-click private access without broad repo scope.'
      },
      {
        title: '2. Chrome Web Store Release',
        desc: 'Publish the Manifest V3 extension with automatic updates, store review, and managed enterprise deployment.'
      },
      {
        title: '3. Asynchronous Audit Jobs',
        desc: 'Move large-repository audits to queued workers with progress events, retries, and result caching beyond the current in-memory window.'
      },
      {
        title: '4. True Role-Based Access',
        desc: 'Add organization and repository roles, admin policy controls, retention rules, and audit-log export.'
      }
    ],
    speakerNotes: "Webhooks, persistence, role dashboards, PDF reporting, the extension, and least-privilege access are already implemented. The next major access improvement is a GitHub App: it would give one-click private-repository audits with read-only permissions, without requesting the broad repo scope. After that, store publication, async jobs, and true role-based access are the main scaling items.",
    diagramId: '08_sequence_private_token'
  },
  {
    id: '08_ethics',
    num: '08',
    category: 'Ethical Safeguards',
    title: 'Statistical Rigor Without Punitive Misuse',
    subtitle: 'Guardrails for interpreting review-process signals responsibly',
    principles: [
      {
        title: 'No Individual Verdicts',
        desc: 'RevAudit reports process patterns across cohorts. It never produces individual blame scores or developer rankings.'
      },
      {
        title: 'Merging Is Not Reviewing',
        desc: 'Self-merged and closed-unreviewed PRs remain censored. The contributor dashboard labels them explicitly instead of treating them as reviewed.'
      },
      {
        title: 'Uncertainty Is Visible',
        desc: 'Medians, intervals, and adjusted signals are shown only when sample and event support permit. “Median not reached” is a valid result.'
      },
      {
        title: 'Least-Privilege Access',
        desc: 'OAuth asks only for read:user; private repositories use fine-grained read-only tokens; user tokens are not stored in the database.'
      }
    ],
    speakerNotes: "The ethical guardrails follow directly from the statistics. A self-merge is not a fast review. A median that the data cannot support is not a failure. And a review audit should not require write access to every private repository. These choices make the tool safer to use and easier to defend in a formal review.",
    diagramId: null
  }
];

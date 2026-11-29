import React, { useState } from 'react';
import { 
  Layers, 
  GitPullRequest, 
  Filter, 
  AlertTriangle, 
  Scale, 
  Cpu, 
  Code2,
  Users,
  ShieldCheck,
  FileDown
} from 'lucide-react';
import PageHeader from './PageHeader';
import UMLDiagramViewer from './UMLDiagramViewer';

export default function MethodologyView() {
  const [activeStep, setActiveStep] = useState(1);

  const pipelineSteps = [
    {
      step: 1,
      name: 'Ingestion & Triage',
      title: '1. Live, Paginated GitHub REST API Ingestion',
      subtitle: 'Paginated sample of recent open and closed pull requests',
      icon: GitPullRequest,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            RevAudit queries GitHub's REST API with <code className="text-blue-300 font-mono">state=all</code>, follows Link-header pagination, and enriches sampled pull requests with change statistics and review timeline events. OAuth sign-in raises the rate-limit budget for public repositories; private repositories use a fine-grained personal access token. The sample window and audit timestamp are returned with the results.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1">
            <span className="text-blue-400 font-semibold block">// API Client Parameter Spec</span>
            <div>Endpoint: <span className="text-slate-200">https://api.github.com/repos/:owner/:repo/pulls</span></div>
            <div>Headers: <span className="text-slate-400">Accept: application/vnd.github+json, X-GitHub-Api-Version, User-Agent</span></div>
            <div>Pagination: <span className="text-slate-400">Link-header traversal with incremental sync stop</span></div>
            <div>Rate-Limit Handling: <span className="text-amber-400">HTTP 403 handling / X-RateLimit inspection</span></div>
          </div>
        </div>
      )
    },
    {
      step: 2,
      name: 'Censoring',
      title: '2. Include Open and Unmerged PRs',
      subtitle: 'Right-censor PRs without a first review',
      icon: Filter,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Open pull requests without a first human review are censored at audit time; closed unmerged PRs are censored at closure. Both remain in Kaplan–Meier latency estimates instead of being discarded or treated as completed review events.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <span className="text-emerald-400 font-semibold block">Mathematical Invariant:</span>
            <div className="text-slate-200">
              Event = first independent non-bot human review; otherwise the observation is right-censored.
            </div>
            <div className="text-slate-400 text-[10px]">
              Self-reviews and self-merges are excluded. A merged PR without a formal review remains censored because merging is not a review event.
            </div>
          </div>
        </div>
      )
    },
    {
      step: 3,
      name: 'Size Cohorts',
      title: '3. PR Complexity Stratification',
      subtitle: 'Coarse scope controls using changed lines and files',
      icon: Layers,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Per-PR detail provides additions, deletions, and changed file counts. These coarse measures define scope cohorts; missing values are kept in an explicit Unknown cohort.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-blue-400 font-semibold block">Small Cohort</span>
              <span className="text-slate-400 text-[10px]">≤100 changed lines and ≤5 files</span>
              <p className="text-slate-300 text-[10px] mt-1 font-sans">Minor bugfixes, typos, documentation updates</p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-blue-400 font-semibold block">Medium Cohort</span>
              <span className="text-slate-400 text-[10px]">≤1,000 lines and ≤20 files</span>
              <p className="text-slate-300 text-[10px] mt-1 font-sans">Standard feature updates, routine components</p>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800">
              <span className="text-blue-400 font-semibold block">Large Cohort</span>
              <span className="text-slate-400 text-[10px]">Above either medium cutoff</span>
              <p className="text-slate-300 text-[10px] mt-1 font-sans">Major subsystem refactors, database migrations</p>
            </div>
          </div>
        </div>
      )
    },
    {
      step: 4,
      name: 'Kaplan–Meier & CI₉₅',
      title: '4. Censoring-Aware Median & Bootstrap Interval',
      subtitle: 'Non-parametric estimate with uncertainty when support permits',
      icon: Scale,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Kaplan–Meier estimates the first-review latency distribution while retaining right-censored records. A percentile bootstrap 95% interval is shown only when cohort size and event support are sufficient; otherwise the interval is reported unavailable.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <div className="text-blue-300">
              x̃_C = median&#123; Δt_i | PR_i ∈ C &#125;
            </div>
            <div className="text-slate-300">
              CI₉₅ = percentile bootstrap interval of the Kaplan–Meier median
            </div>
          </div>
        </div>
      )
    },
    {
      step: 5,
      name: 'Adjusted Triage',
      title: '5. Robust Adjusted Process Signals',
      subtitle: 'Compare observed latency with a robust conditional expectation',
      icon: AlertTriangle,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Huber robust regression models log first-review latency using change churn, changed files, first-time contributor status, and recent reviewer activity. Residuals with absolute robust z-score at least 2.5 are shown as triage signals in either direction. This model is unavailable below the stated minimum sample size.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <div className="text-amber-300">
              Flag for process review when |robust residual z| ≥ 2.5
            </div>
            <div className="text-slate-400">
              R_i = Δt_i / x̃_C
            </div>
          </div>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <span className="text-amber-400 font-semibold block">Phase 3 workload-adjusted threshold</span>
            <div className="text-slate-200">
              Dynamic_Threshold = 1.5 + (0.15 × active_prs_in_queue)
            </div>
            <p className="text-slate-400 text-[10px] font-sans leading-relaxed">
              The active queue counts other sampled PRs still open at this PR's
              ready-for-review time that already had an explicit review request for
              the eventual first reviewer. Empty queues enforce the strict 1.5×
              baseline; busy queues widen the allowance. This rule is reported
              alongside the robust residual model, not as a replacement.
            </p>
          </div>
        </div>
      )
    },
    {
      step: 6,
      name: 'Reviewer Workload',
      title: '6. Review Events & Queue Workload',
      subtitle: 'Measuring reviewer context at first review',
      icon: Users,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Each sampled PR stores its review timeline. For the first independent review, RevAudit counts other sampled PRs previously reviewed by that reviewer that were still open at the event timestamp, together with explicit review requests for that reviewer.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <span className="text-teal-400 font-semibold block">Why this step exists:</span>
            <div className="text-slate-300">Raw review duration mixes code complexity with queue pressure. The workload snapshot provides a transparent context variable without claiming access to private assignment data.</div>
            <div className="text-slate-400">Output: first-review latency, concurrent workload, review count, review rounds, and workload correlation.</div>
          </div>
        </div>
      )
    },
    {
      step: 7,
      name: 'Access & Reporting',
      title: '7. Least-Privilege Access & PDF Reporting',
      subtitle: 'Supabase identity, public-only OAuth, fine-grained private tokens, and portable results',
      icon: ShieldCheck,
      content: (
        <div className="space-y-3 font-sans text-xs text-slate-300 leading-relaxed">
          <p>
            Supabase brokers GitHub OAuth with only the <code className="text-blue-300 font-mono">read:user</code> scope (plus <code className="text-blue-300 font-mono">user:email</code> for sign-in). That raises the API budget to 5,000 requests/hour and unlocks the role views. Public repository data needs no repository scope.
          </p>
          <p>
            Private repositories use a fine-grained personal access token with only <strong className="text-slate-200">Pull requests: Read</strong>, <strong className="text-slate-200">Issues: Read</strong>, and <strong className="text-slate-200">Metadata: Read</strong> on selected repositories. When an audit returns 401/403/404, the app opens a private-access modal with token instructions, verifies the token through <code className="text-blue-300 font-mono">/api/auth/me</code>, stores it only in the browser, and retries the audit.
          </p>
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 font-mono text-[11px] space-y-1.5">
            <div><span className="text-blue-400">OAuth:</span> <span className="text-slate-300">Supabase → GitHub authorize → Pages callback</span></div>
            <div><span className="text-amber-400">Private:</span> <span className="text-slate-300">fine-grained PAT → /api/auth/me → /api/audit</span></div>
            <div><span className="text-orange-400">Report:</span> <span className="text-slate-300">POST /api/reports/pdf → downloadable audit.pdf</span></div>
            <div><FileDown className="inline w-3 h-3 mr-1 text-orange-400" />The report preserves baselines, workload summary, and anomalies shown in the dashboard.</div>
          </div>
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Methodology &amp; System Architecture"
        subtitle="The seven-stage ingestion, statistical, workload, access, and reporting pipeline"
        badges={[
          { label: 'Non-Parametric Medians', color: 'bg-slate-800 text-slate-300 border-slate-700' },
          { label: 'Bootstrap 95% CI', color: 'bg-slate-800 text-slate-300 border-slate-700' },
          { label: 'Adjusted residual triage', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
          { label: 'Read-only private PAT', color: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' }
        ]}
      />

      {/* 7-Stage Pipeline Interactive Walkthrough */}
      <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900 space-y-5">
        <div>
          <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <Cpu className="w-4 h-4 text-orange-400" />
            <span>Seven-Stage RevAudit Implementation Pipeline</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            From paginated GitHub PRs to censoring-aware queue latency and adjusted process triage.
          </p>
        </div>

        {/* Pipeline Step Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 font-mono text-xs">
          {pipelineSteps.map((step) => {
            const Icon = step.icon;
            const isActive = activeStep === step.step;
            return (
              <button
                key={step.step}
                onClick={() => setActiveStep(step.step)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                  isActive
                    ? 'bg-orange-500/10 border-orange-500/40 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    isActive ? 'bg-orange-500 text-slate-950 font-bold' : 'bg-slate-800 text-slate-400'
                  }`}>
                    0{step.step}
                  </span>
                  <Icon className={`w-4 h-4 ${isActive ? 'text-orange-400' : 'text-slate-500'}`} />
                </div>
                <span className="font-sans font-medium text-xs truncate">{step.name}</span>
              </button>
            );
          })}
        </div>

        {/* Active Step Detailed Content Pane */}
        {(() => {
          const current = pipelineSteps.find(s => s.step === activeStep) || pipelineSteps[0];
          return (
            <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="border-b border-slate-800 pb-2.5 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    {current.title}
                  </h4>
                  <span className="text-[11px] text-slate-400 font-sans">
                    {current.subtitle}
                  </span>
                </div>
                <span className="text-xs font-mono font-medium text-orange-400 px-2 py-0.5 rounded bg-orange-500/10 border border-orange-500/20">
                  Stage {current.step} of 7
                </span>
              </div>
              {current.content}
            </div>
          );
        })()}
      </div>

      {/* UML Architectural Suite Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <Code2 className="w-4 h-4 text-blue-400" />
              <span>PlantUML Architecture &amp; Sequence Diagrams</span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Authored by Dheeraj (UML &amp; Architecture Lead) • UCS503 Software Engineering.
            </p>
          </div>
        </div>

        <UMLDiagramViewer initialDiagramId="01_sequence_oauth" />
      </div>
    </div>
  );
}

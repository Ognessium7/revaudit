import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import TopHeader from './components/TopHeader';
import PageHeader from './components/PageHeader';
import MetricCard from './components/MetricCard';
import CohortBaselines from './components/CohortBaselines';
import AnomalyTable from './components/AnomalyTable';
import { CohortLatencyChart, TurnaroundScatterChart } from './components/StatisticalCharts';
import MethodologyView from './components/MethodologyView';
import PresentationDeck from './components/PresentationDeck';
import EthicalSafeguardsView from './components/EthicalSafeguardsView';
import ReviewAnalysisView from './components/ReviewAnalysisView';
import DetectedPatternsView from './components/DetectedPatternsView';
import LandingPage from './components/LandingPage';
import ContributorDashboard from './components/ContributorDashboard';
import ReviewerDashboard from './components/ReviewerDashboard';
import ManagerDashboard from './components/ManagerDashboard';
import RequireAuth from './components/RequireAuth';
import PrivateRepoAccessModal from './components/PrivateRepoAccessModal';
import { ColdStartToast } from './components/SkeletonLoader';
import { ErrorState } from './components/States';
import { FALLBACK_AUDIT_DATA } from './data/sampleAudits';
import { apiUrl, getAuthHeaders } from './lib/api';
import {
  supabase,
  signInWithGitHub,
  signOut,
  setStoredGitHubToken,
  getStoredGitHubToken,
} from './lib/supabase';
import { 
  GitPullRequest, 
  AlertTriangle, 
  CheckCircle2, 
  Scale, 
  RefreshCw,
  FileDown,
  Users,
  ExternalLink
} from 'lucide-react';

const TAB_ROUTES = {
  home: '/',
  overview: '/overview',
  reviewer: '/reviewer',
  contributor: '/contributor',
  manager: '/manager',
  analysis: '/analysis',
  patterns: '/patterns',
  methodology: '/methodology',
  presentation: '/presentation',
  ethics: '/ethics',
};

const PATH_TABS = Object.fromEntries(
  Object.entries(TAB_ROUTES).map(([tab, path]) => [path, tab]),
);

function tabForPath(pathname) {
  const normalized = (pathname || '/').replace(/\/+$/, '') || '/';
  if (PATH_TABS[normalized]) return PATH_TABS[normalized];
  const bare = normalized.replace(/^\//, '').toLowerCase();
  if (TAB_ROUTES[bare]) return bare;
  if (['audit', 'app', 'dashboard'].includes(bare)) return 'overview';
  if (['deck', 'slides'].includes(bare)) return 'presentation';
  if (['home', 'landing'].includes(bare)) return 'home';
  return 'home';
}

function describeAuditError(status, detail, hasToken) {
  if (status === 404) {
    return {
      message: detail || (hasToken
        ? 'GitHub could not find this repository, or the token cannot access it.'
        : 'GitHub could not find this repository. It may be private, or the name may be wrong.'),
      hint: hasToken
        ? 'Check that the token has not expired and includes this repository with Pull requests: Read, Issues: Read, and Metadata: Read.'
        : 'Sign in with GitHub, or paste a fine-grained token with access to this repository.',
    };
  }
  if (status === 401) {
    return {
      message: detail || 'GitHub rejected the access token.',
      hint: 'Sign in again, or replace the expired or revoked token with a new fine-grained token.',
    };
  }
  if (status === 403) {
    return {
      message: detail || 'GitHub denied access to this repository.',
      hint: 'The token may lack Pull requests or Issues read access, or the organization may require SAML SSO authorization.',
    };
  }
  if (status === 429) {
    return {
      message: detail || 'GitHub API rate limit reached.',
      hint: 'Wait for the rate-limit reset, or sign in to use the authenticated 5,000 requests/hour limit.',
    };
  }
  if (status == null) {
    return {
      message: detail || 'Could not reach the RevAudit backend.',
      hint: 'Check your connection, or try again if the Render service is waking up.',
    };
  }
  return {
    message: detail || `Unable to load audit data (status ${status}).`,
    hint: 'Verify that the repository name follows the owner/repo syntax (for example fastapi/fastapi).',
  };
}

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = tabForPath(location.pathname);

  const [repoInput, setRepoInput] = useState('fastapi/fastapi');
  const [currentRepo, setCurrentRepo] = useState('fastapi/fastapi');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [errorHint, setErrorHint] = useState(null);
  const [privatePrompt, setPrivatePrompt] = useState(null);
  const [auditData, setAuditData] = useState(FALLBACK_AUDIT_DATA['fastapi/fastapi']);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [slowLoading, setSlowLoading] = useState(false);

  // Route navigation handler
  const handleNavigate = (tab) => {
    navigate(TAB_ROUTES[tab] || '/');
    setMobileOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Surface a cold-start toast when a Render free-tier instance is waking up.
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setTimeout(() => setSlowLoading(true), 4000);
    return () => {
      window.clearTimeout(timer);
      setSlowLoading(false);
    };
  }, [loading]);

  // Supabase's implicit OAuth flow returns an access token in the URL hash.
  // Capture it before the hash router shows a 404-style route.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash.includes('access_token=') || window.location.hash.includes('provider_token=')) {
      navigate('/overview', { replace: true });
    }
  }, [navigate]);

  // Parse repo from string or URL
  const parseRepo = (input) => {
    const cleaned = input.trim()
      .replace(/^https?:\/\/github\.com\//, '')
      .replace(/^git@github\.com:/, '')
      .replace(/\.git$/, '')
      .replace(/\/$/, '');
    const parts = cleaned.split('/');
    if (parts.length >= 2) {
      return { owner: parts[0], repo: parts[1], slug: `${parts[0]}/${parts[1]}` };
    }
    return null;
  };

  // Run live repository audit
  const handleRunAudit = async (target = repoInput) => {
    const parsed = parseRepo(target);
    if (!parsed) {
      setError("Please enter a valid repository format like 'owner/repo' (e.g. 'fastapi/fastapi') or a GitHub URL.");
      setErrorHint('Use the form owner/repository, or paste a full github.com URL.');
      return;
    }

    const repoChanged = Boolean(currentRepo) && currentRepo.toLowerCase() !== parsed.slug.toLowerCase();
    setLoading(true);
    setError(null);
    setErrorHint(null);
    setPrivatePrompt(null);
    if (repoChanged) setAuditData(null);
    setCurrentRepo(parsed.slug);
    let hasToken = Boolean(getStoredGitHubToken());

    try {
      const liveUrl = apiUrl(`/api/audit?owner=${encodeURIComponent(parsed.owner)}&repo=${encodeURIComponent(parsed.repo)}`);
      const runRequest = () => fetch(liveUrl, {
        method: 'GET',
        headers: getAuthHeaders(),
        credentials: 'include',
      }).catch(() => null);
      let response = await runRequest();
      if (response?.status === 401) {
        // A rejected browser or backend session token must not block a public repository.
        setStoredGitHubToken(null);
        await fetch(apiUrl('/api/auth/logout'), {
          method: 'POST',
          credentials: 'include',
        }).catch(() => null);
        hasToken = false;
        response = await runRequest();
      }
      const status = response?.status ?? null;

      if (response?.ok) {
        setAuditData(await response.json());
        setErrorHint(null);
        setPrivatePrompt(null);
      } else if (FALLBACK_AUDIT_DATA[parsed.slug]) {
        setAuditData(FALLBACK_AUDIT_DATA[parsed.slug]);
        setErrorHint(null);
        setPrivatePrompt(null);
      } else {
        const errBody = await response?.json().catch(() => ({}));
        const described = describeAuditError(status, errBody?.detail, hasToken);
        setError(described.message);
        setErrorHint(described.hint);
        if ([401, 403, 404].includes(status)) {
          setPrivatePrompt({ slug: parsed.slug, status });
        }
      }
    } catch (err) {
      if (FALLBACK_AUDIT_DATA[parsed.slug]) {
        setAuditData(FALLBACK_AUDIT_DATA[parsed.slug]);
        setErrorHint(null);
      } else {
        const described = describeAuditError(null, err.message, hasToken);
        setError(described.message);
        setErrorHint(described.hint);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClearTokenAndRetry = async () => {
    setStoredGitHubToken(null);
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
    }).catch(() => null);
    setPrivatePrompt(null);
    handleRunAudit(currentRepo);
  };

  const handlePrivateTokenConnected = (user) => {
    if (user) setAuthUser((prev) => ({ ...prev, ...user }));
    const slug = privatePrompt?.slug || currentRepo;
    setPrivatePrompt(null);
    handleRunAudit(slug);
  };

  const handleExportPdf = async () => {
    if (!auditData || exporting) return;
    setExporting(true);
    setError(null);
    try {
      const response = await fetch(apiUrl('/api/reports/pdf'), {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({
          owner: parsedActiveRepo.owner,
          repo: parsedActiveRepo.repo,
          ...auditData,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.detail || `PDF export failed with status ${response.status}`);
      }
      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = `RevAudit_${parsedActiveRepo.owner}_${parsedActiveRepo.repo}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (exportError) {
      setError(exportError.message || 'Unable to export the audit PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleLogin = async () => {
    try {
      await signInWithGitHub();
    } catch (loginErr) {
      console.error('Sign-in failed:', loginErr);
      setError(loginErr.message || 'GitHub sign-in initialization failed');
    }
  };

  const handleTokenLogin = (user) => {
    setAuthUser((prev) => ({ ...prev, ...user }));
    navigate('/overview', { replace: true });
  };

  const handleLogout = async () => {
    await signOut();
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
    }).catch(() => null);
    setAuthUser(null);
  };

  // Observe Supabase authentication session and capture GitHub provider token
  useEffect(() => {
    if (supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          if (session.provider_token) {
            setStoredGitHubToken(session.provider_token);
          }
          const meta = session.user?.user_metadata || {};
          const login = meta.user_name || meta.preferred_username || session.user?.email || 'authenticated';
          setAuthUser({
            login,
            avatar_url: meta.avatar_url,
            github_id: meta.provider_id,
          });
          if (window.location.hash.includes('access_token=') || window.location.hash.includes('provider_token=')) {
            navigate('/overview', { replace: true });
          }
        }
      }).catch(() => null);

      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (session?.provider_token) {
          setStoredGitHubToken(session.provider_token);
        }
        if (session?.user) {
          const meta = session.user?.user_metadata || {};
          const login = meta.user_name || meta.preferred_username || session.user?.email || 'authenticated';
          setAuthUser({
            login,
            avatar_url: meta.avatar_url,
            github_id: meta.provider_id,
          });
          if (event === 'SIGNED_IN') {
            navigate('/overview', { replace: true });
          }
        } else if (event === 'SIGNED_OUT') {
          setAuthUser(null);
          setStoredGitHubToken(null);
        }
      });

      return () => {
        subscription?.unsubscribe();
      };
    }
    return undefined;
  }, [navigate]);

  // Sync with backend /api/auth/me forwarding the provider token
  useEffect(() => {
    fetch(apiUrl('/api/auth/me'), { 
      headers: getAuthHeaders(),
      credentials: 'include' 
    })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => {
        if (payload?.authenticated && payload.user) {
          setAuthUser((prev) => ({ ...prev, ...payload.user }));
        } else if (payload?.authenticated === false && getStoredGitHubToken()) {
          // A stale provider token must not be sent on public audits.
          setStoredGitHubToken(null);
        }
      })
      .catch(() => null)
      .finally(() => setAuthChecked(true));
  }, []);

  // Initial load
  useEffect(() => {
    let ignore = false;
    const init = async () => {
      if (!ignore) {
        await handleRunAudit('fastapi/fastapi');
      }
    };
    init();
    return () => { ignore = true; };
    // The initial audit is intentionally run once; handleRunAudit closes over the initial state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parsedActiveRepo = parseRepo(currentRepo) || { owner: 'fastapi', repo: 'fastapi' };
  const anomaliesCount = auditData?.anomalies_count || auditData?.anomalies?.length || 0;
  const anomalyModel = auditData?.model || {};
  const anomalyStatus = auditData?.anomaly_analysis_status || anomalyModel.status || 'unknown';
  const anomalyAnalysisAvailable = auditData?.anomaly_analysis_available ?? anomalyStatus === 'fitted';
  const anomalyStatusLabel = String(anomalyStatus).replaceAll('_', ' ');
  const mergedCount = auditData?.merged_prs_count || 0;
  const sampleCount = auditData?.total_prs_in_sample ?? mergedCount;
  const firstReviewCount = auditData?.first_review_observed_count ?? mergedCount;
  const censoredCount = auditData?.first_review_censored_count ?? 0;
  const baselineMedians = auditData?.baseline_medians || {};
  const anomalies = auditData?.anomalies || [];
  const workloadSummary = auditData?.workload_summary || {};
  const authError = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('auth_error')
    : null;
  const displayError = error || (authError ? `GitHub sign-in failed: ${authError}` : null);
  const auditMatchesCurrentRepo = Boolean(
    auditData && (
      !auditData.owner || !auditData.repo ||
      (String(auditData.owner).toLowerCase() === parsedActiveRepo.owner.toLowerCase() &&
        String(auditData.repo).toLowerCase() === parsedActiveRepo.repo.toLowerCase())
    )
  );

  // =========================================================================
  // 1. PRODUCT LANDING PAGE VIEW
  // =========================================================================
  if (activeTab === 'home' || activeTab === 'landing') {
    return (
      <>
        <LandingPage
          onOpenAudit={() => handleNavigate('overview')}
          onNavigateToMethodology={() => handleNavigate('methodology')}
          onNavigateToPresentation={() => handleNavigate('presentation')}
          currentRepo={currentRepo}
          authUser={authUser}
          onLogin={handleLogin}
          onLogout={handleLogout}
          onTokenLogin={handleTokenLogin}
        />
        {privatePrompt && (
          <PrivateRepoAccessModal
            repo={privatePrompt.slug}
            status={privatePrompt.status}
            onClose={() => setPrivatePrompt(null)}
            onConnected={handlePrivateTokenConnected}
            onClearToken={handleClearTokenAndRetry}
          />
        )}
      </>
    );
  }

  // =========================================================================
  // 2. ANALYTICAL APPLICATION WORKSPACE (WITH SIDEBAR & TOPHEADER)
  // =========================================================================
  return (
    <div className="app-shell min-h-screen bg-[#07090e] text-slate-100 flex flex-col md:flex-row font-sans selection:bg-orange-500/30 selection:text-orange-200">
      {privatePrompt && (
        <PrivateRepoAccessModal
          repo={privatePrompt.slug}
          status={privatePrompt.status}
          onClose={() => setPrivatePrompt(null)}
          onConnected={handlePrivateTokenConnected}
          onClearToken={handleClearTokenAndRetry}
        />
      )}
      
      {/* Desktop Left Navigation Sidebar */}
      <div className="no-print hidden md:block">
        <Sidebar
          activeTab={activeTab}
          onNavigate={handleNavigate}
          anomaliesCount={anomaliesCount}
          currentRepo={currentRepo}
        />
      </div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden bg-slate-950/80 backdrop-blur-sm animate-fade-in flex">
          <div className="w-64 h-full">
            <Sidebar
              activeTab={activeTab}
              onNavigate={handleNavigate}
              anomaliesCount={anomaliesCount}
              currentRepo={currentRepo}
            />
          </div>
          <div className="flex-1" onClick={() => setMobileOpen(false)}></div>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Header */}
        <TopHeader
          activeTab={activeTab}
          onNavigate={handleNavigate}
          repoInput={repoInput}
          setRepoInput={setRepoInput}
          onRunAudit={() => handleRunAudit(repoInput)}
          loading={loading}
          currentRepo={currentRepo}
          mobileOpen={mobileOpen}
          setMobileOpen={setMobileOpen}
          authUser={authUser}
          onLogin={handleLogin}
          onLogout={handleLogout}
        />

        {/* Dynamic Main Content Area */}
        <main className="app-main flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          
          {/* ========================================================================= */}
          {/* OVERVIEW & LIVE AUDIT DASHBOARD                                           */}
          {/* ========================================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6 animate-fade-in">
              
              {/* Page Title & Repo Metadata */}
              <PageHeader
                title={`Repository Overview: ${currentRepo}`}
                subtitle="Repository review queue latency, censored open work, and adjusted process triage signals."
                badges={[
                  { label: 'GitHub REST API v3', color: 'bg-slate-800 text-slate-300 border-slate-700' },
                  { label: 'Non-Parametric Medians', color: 'bg-slate-800 text-slate-300 border-slate-700' },
                  { label: 'Censored PRs Included', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' }
                ]}
                actions={
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleRunAudit(currentRepo)}
                      disabled={loading}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 rounded-lg text-xs font-mono transition-colors flex items-center space-x-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>Refresh Audit</span>
                    </button>
                    <button
                      onClick={handleExportPdf}
                      disabled={exporting || loading}
                      className="px-3 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-slate-950 border border-orange-400 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>{exporting ? 'Exporting...' : 'PDF Report'}</span>
                    </button>
                  </div>
                }
              />

              {/* Error Message */}
              {displayError && (
                <ErrorState
                  error={displayError}
                  hint={errorHint}
                  stale={auditMatchesCurrentRepo}
                  onRetry={() => handleRunAudit(currentRepo)}
                />
              )}

              {/* Keep the dashboard visible while a live refresh is in progress. */}
              {loading && (
                <div className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-2 text-xs text-slate-400" aria-live="polite">
                  Refreshing audit data for <span className="font-mono text-slate-200">{currentRepo}</span>… Existing results remain visible.
                </div>
              )}

              {/* Main Analytical Dashboard Content */}
              {auditData && auditMatchesCurrentRepo && (
                <div className="space-y-6 animate-fade-in">
                  <section className="rounded-lg border border-slate-800 bg-slate-900/70 px-4 py-3 text-xs text-slate-400">
                    {auditData.metadata?.analysis_version !== '2.0.0' && (
                      <p className="mb-2 text-amber-300">Legacy or sample audit data is displayed. It does not include event-based first-review timing, censoring, or the adjusted model.</p>
                    )}
                    <div className="flex flex-wrap gap-x-5 gap-y-1">
                      <span>Sample: {auditData.metadata?.sample_window_start ? new Date(auditData.metadata.sample_window_start).toLocaleDateString() : 'unknown'} – {auditData.metadata?.sample_window_end ? new Date(auditData.metadata.sample_window_end).toLocaleDateString() : 'unknown'}</span>
                      <span>As of: {auditData.metadata?.as_of ? new Date(auditData.metadata.as_of).toLocaleString() : 'unknown'}</span>
                      <span>Timeline coverage: {auditData.data_quality?.timeline_coverage_pct ?? '—'}%</span>
                      <span>{auditData.metadata?.github_authenticated ? 'Authenticated GitHub API' : 'Unauthenticated GitHub API'}</span>
                    </div>
                    {auditData.data_quality?.warnings?.length > 0 && (
                      <ul className="mt-2 list-disc pl-4 text-amber-300/90">
                        {auditData.data_quality.warnings.slice(0, 3).map((warning, index) => <li key={index}>{warning}</li>)}
                      </ul>
                    )}
                  </section>
                  
                  {/* High Density Metric Cards Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <MetricCard
                      label="PRs in sample"
                      value={sampleCount}
                      unit={`${auditData?.open_prs_count || 0} open`}
                      subtext={`${mergedCount} merged · ${auditData?.unmerged_closed_prs_count || 0} closed unmerged`}
                      status="neutral"
                      icon={GitPullRequest}
                      footnote="Paginated recent sample"
                    />

                    <MetricCard
                      label="Flagged Anomalies"
                      value={anomalyAnalysisAvailable ? anomaliesCount : '—'}
                      unit={anomalyAnalysisAvailable ? `PR${anomaliesCount === 1 ? '' : 's'}` : 'Not scored'}
                      subtext={anomalyAnalysisAvailable
                        ? (anomaliesCount > 0 ? 'Adjusted residual triage signals' : 'No adjusted outliers detected')
                        : `Analysis unavailable: ${anomalyStatusLabel}`}
                      status={anomalyAnalysisAvailable ? (anomaliesCount > 0 ? 'warning' : 'success') : 'neutral'}
                      icon={AlertTriangle}
                      footnote="|robust z| ≥ 2.5"
                    />

                    <MetricCard
                      label="First reviews observed"
                      value={firstReviewCount}
                      unit={`${censoredCount} censored`}
                      subtext="Right-censored PRs remain in latency estimates"
                      status="neutral"
                      icon={CheckCircle2}
                      footnote="Queue latency"
                    />

                    <MetricCard
                      label="Audit Target"
                      value={parsedActiveRepo.repo}
                      unit={`@${parsedActiveRepo.owner}`}
                      subtext="Live open-source repository"
                      status="info"
                      icon={Scale}
                      footnote="v3 REST"
                    />

                    <MetricCard
                      label="Reviewer Queue"
                      value={Number(workloadSummary.average_concurrent_prs || 0).toFixed(1)}
                      unit="active PRs"
                      subtext={`${workloadSummary.review_event_count || 0} review events synced`}
                      status="info"
                      icon={Users}
                      footnote="First-review snapshot"
                    />
                  </div>

                  <section className="grid grid-cols-1 sm:grid-cols-3 gap-3" aria-label="Review lifecycle stage medians">
                    {[
                      ['Request to first review', auditData.stage_metrics?.request_to_first_review],
                      ['Author response after review', auditData.stage_metrics?.author_response_after_first_review],
                      ['Approval to merge', auditData.stage_metrics?.approval_to_merge],
                    ].map(([label, stage]) => (
                      <div key={label} className="rounded-lg border border-slate-800 bg-slate-900 p-3">
                        <div className="text-xs text-slate-400">{label}</div>
                        <div className="mt-1 font-mono text-lg text-slate-100">{stage?.median_hours == null ? '—' : `${stage.median_hours.toFixed(1)}h`}</div>
                        <div className="text-[11px] text-slate-500">n = {stage?.sample_size || 0}{stage?.measurement_note ? ' · comment proxy' : ''}</div>
                      </div>
                    ))}
                  </section>

                  {/* Size-Controlled Review Baselines Breakdown */}
                  <CohortBaselines baselineMedians={baselineMedians} />

                  {/* Interactive Statistical Charts */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <CohortLatencyChart
                      baselineMedians={baselineMedians}
                      anomalies={anomalies}
                    />
                    <TurnaroundScatterChart
                      anomalies={anomalies}
                      baselineMedians={baselineMedians}
                      pullRequests={auditData.pull_requests}
                    />
                  </div>

                  {/* Flagged Review Anomalies Table */}
                  <AnomalyTable
                    anomalies={anomalies}
                    repoOwner={parsedActiveRepo.owner}
                    repoName={parsedActiveRepo.repo}
                    analysisAvailable={anomalyAnalysisAvailable}
                    analysisStatus={anomalyStatus}
                  />
                </div>
              )}
            </div>
          )}

          {activeTab === 'reviewer' && (
            <div className="animate-fade-in">
              <RequireAuth
                authUser={authUser}
                checking={!authChecked}
                onLogin={handleLogin}
                role="reviewer"
              >
                <ReviewerDashboard
                  auditData={auditData}
                  currentRepo={currentRepo}
                  loading={loading}
                  error={error}
                  onRefresh={() => handleRunAudit(currentRepo)}
                />
              </RequireAuth>
            </div>
          )}

          {activeTab === 'contributor' && (
            <div className="animate-fade-in">
              <RequireAuth
                authUser={authUser}
                checking={!authChecked}
                onLogin={handleLogin}
                role="contributor"
              >
                <ContributorDashboard
                  auditData={auditData}
                  currentRepo={currentRepo}
                  loading={loading}
                  error={error}
                  onRefresh={() => handleRunAudit(currentRepo)}
                  authUser={authUser}
                />
              </RequireAuth>
            </div>
          )}

          {activeTab === 'manager' && (
            <div className="animate-fade-in">
              <RequireAuth
                authUser={authUser}
                checking={!authChecked}
                onLogin={handleLogin}
                role="manager"
              >
                <ManagerDashboard
                  auditData={auditData}
                  currentRepo={currentRepo}
                  loading={loading}
                  error={error}
                  onRefresh={() => handleRunAudit(currentRepo)}
                />
              </RequireAuth>
            </div>
          )}

          {/* ========================================================================= */}
          {/* REVIEW EFFORT ANALYSIS VIEW                                               */}
          {/* ========================================================================= */}
          {activeTab === 'analysis' && (
            <div className="animate-fade-in">
              <ReviewAnalysisView
                auditData={auditData}
                currentRepo={currentRepo}
                repoOwner={parsedActiveRepo.owner}
                repoName={parsedActiveRepo.repo}
                loading={loading}
                error={error}
                onRefresh={() => handleRunAudit(currentRepo)}
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* DETECTED ANOMALY PATTERNS VIEW                                            */}
          {/* ========================================================================= */}
          {activeTab === 'patterns' && (
            <div className="animate-fade-in">
              <DetectedPatternsView
                auditData={auditData}
                currentRepo={currentRepo}
                repoOwner={parsedActiveRepo.owner}
                repoName={parsedActiveRepo.repo}
                loading={loading}
                error={error}
                onRefresh={() => handleRunAudit(currentRepo)}
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* METHODOLOGY & UML ARCHITECTURE VIEW                                       */}
          {/* ========================================================================= */}
          {activeTab === 'methodology' && (
            <div className="animate-fade-in">
              <MethodologyView />
            </div>
          )}

          {/* ========================================================================= */}
          {/* ACADEMIC PRESENTATION DECK VIEW                                           */}
          {/* ========================================================================= */}
          {activeTab === 'presentation' && (
            <div className="animate-fade-in">
              <PresentationDeck
                onNavigateToAudit={() => handleNavigate('overview')}
              />
            </div>
          )}

          {/* ========================================================================= */}
          {/* ETHICAL SAFEGUARDS & BOUNDARIES VIEW                                      */}
          {/* ========================================================================= */}
          {activeTab === 'ethics' && (
            <div className="animate-fade-in">
              <EthicalSafeguardsView />
            </div>
          )}

        </main>

        {/* Global Engineered Footer */}
        <footer className="no-print border-t border-slate-900 bg-slate-950 px-4 sm:px-6 lg:px-8 py-4 text-[11px] font-mono text-slate-500 select-none">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5">
            <div className="flex items-center space-x-2">
              <span className="font-semibold text-slate-400">RevAudit</span>
              <span>•</span>
              <span>Statistical Audit of Code-Review Consistency and Workload</span>
            </div>

            <div className="flex items-center space-x-3 text-slate-400">
              <span>UCS503 Software Engineering Laboratory • Team ArchCoders</span>
              <span>•</span>
              <a
                href="https://github.com/adityaraj868/revaudit"
                target="_blank"
                rel="noreferrer"
                className="text-slate-400 hover:text-slate-200 flex items-center space-x-1"
              >
                <span>GitHub</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </footer>

      </div>

      <ColdStartToast show={slowLoading} />
    </div>
  );
}

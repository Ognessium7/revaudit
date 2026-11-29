import React, { useRef, useEffect, useState } from 'react';
import { 
  ArrowRight, 
  BarChart3, 
  ShieldCheck, 
  Layers, 
  Scale, 
  ExternalLink,
  Filter,
  Eye,
  ChevronRight,
  LogOut,
  Zap
} from 'lucide-react';
import logoMarkSrc from '../../../design/rev_audit_monogram.png';
import { setStoredGitHubToken } from '../lib/supabase';
import { apiUrl } from '../lib/api';

function GithubIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path fillRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" clipRule="evenodd" />
    </svg>
  );
}

const heroVideoSrc = `${import.meta.env.BASE_URL}hero-background.mp4`;

export default function LandingPage({ 
  onOpenAudit, 
  onNavigateToMethodology, 
  onNavigateToPresentation,
  authUser,
  onLogin,
  onLogout,
  onTokenLogin
}) {
  const videoRef = useRef(null);
  const [showToken, setShowToken] = useState(false);
  const [tokenValue, setTokenValue] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);

  const handleTokenConnect = async () => {
    const token = tokenValue.trim();
    if (!token) {
      setTokenError('Paste a GitHub personal access token first.');
      return;
    }
    setTokenLoading(true);
    setTokenError('');
    try {
      setStoredGitHubToken(token);
      const response = await fetch(apiUrl('/api/auth/me'), {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.authenticated || !payload.user) {
        setStoredGitHubToken(null);
        throw new Error('GitHub rejected this token. Check its expiry and repository access.');
      }
      setTokenValue('');
      setShowToken(false);
      onTokenLogin(payload.user);
    } catch (err) {
      setStoredGitHubToken(null);
      setTokenError(err.message || 'Token verification failed.');
    } finally {
      setTokenLoading(false);
    }
  };

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = 0.8;
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 font-sans selection:bg-orange-500/30 selection:text-orange-200">
      
      {/* ========================================================================= */}
      {/* 1. HERO SECTION WITH CINEMATIC BACKGROUND VIDEO                           */}
      {/* ========================================================================= */}
      <div className="relative min-h-[90vh] sm:min-h-screen flex flex-col justify-between overflow-hidden">
        
        {/* Background Video Layer */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <video
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            onLoadedMetadata={(e) => {
              e.target.playbackRate = 0.8;
            }}
            key={heroVideoSrc}
            className="w-full h-full object-cover scale-105"
            src={heroVideoSrc}
          >
            <source src={heroVideoSrc} type="video/mp4" />
          </video>
          {/* Subtle Dark Overlay to preserve crisp readability (60% opacity) */}
          <div className="absolute inset-0 bg-[#07090e]/60 bg-gradient-to-b from-[#07090e]/60 via-[#07090e]/50 to-[#07090e]" />
        </div>

        {/* Minimal Transparent Top Navigation Layer */}
        <nav className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full h-20 flex items-center justify-between">
          
          {/* Brand with RevAudit logo */}
          <div className="flex items-center space-x-3">
            <img 
              src={logoMarkSrc || "/design/rev_audit_monogram.png"} 
              alt="RevAudit Logo" 
              className="w-9 h-9 object-contain"
              onError={(e) => {
                e.target.src = '/icon.svg';
              }}
            />
            <span className="font-semibold text-lg tracking-tight text-white">
              RevAudit
            </span>
          </div>

          {/* Minimal Nav Links */}
          <div className="hidden md:flex items-center space-x-8 text-sm text-slate-300 font-medium">
            <a 
              href="#features" 
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors"
            >
              Features
            </a>
            <a 
              href="#methodology" 
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('methodology-section')?.scrollIntoView({ behavior: 'smooth' });
              }} 
              className="hover:text-white transition-colors"
            >
              Methodology
            </a>
            <button 
              onClick={onNavigateToPresentation} 
              className="hover:text-white transition-colors cursor-pointer"
            >
              Presentation
            </button>
            <a 
              href="https://github.com/adityaraj868/revaudit" 
              target="_blank" 
              rel="noreferrer" 
              className="hover:text-white transition-colors flex items-center space-x-1"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
            </a>
          </div>

          {/* Nav Primary CTA */}
          <div className="flex items-center space-x-3">
            {authUser ? (
              <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-lg text-xs text-slate-200">
                  {authUser.avatar_url ? (
                    <img src={authUser.avatar_url} alt="" className="w-4 h-4 rounded-full" />
                  ) : null}
                  <span>@{authUser.login}</span>
                </div>
                <button
                  onClick={onLogout}
                  title="Sign out"
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-lg text-xs transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
                <button
                  onClick={onOpenAudit}
                  className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-medium text-sm rounded-lg transition-all shadow-sm flex items-center space-x-1.5 cursor-pointer"
                >
                  <span>Open Audit</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <button
                  onClick={onLogin}
                  className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm rounded-lg transition-all shadow-sm flex items-center space-x-2 cursor-pointer"
                  title="Sign in with GitHub via Supabase"
                >
                  <GithubIcon className="w-4 h-4" />
                  <span>Sign in with GitHub</span>
                </button>
                <button
                  onClick={onOpenAudit}
                  className="hidden sm:flex px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-medium text-sm rounded-lg border border-slate-700/80 transition-all items-center space-x-1.5 cursor-pointer"
                >
                  <span>Demo</span>
                </button>
              </div>
            )}
          </div>

        </nav>

        {/* Hero Content Area - Left Aligned */}
        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-16 sm:py-24 my-auto space-y-8 text-left">
          
          <div className="max-w-3xl space-y-8 mr-auto">
            {/* Eyebrow Label */}
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-900/80 border border-slate-700/60 text-slate-300 text-xs font-mono tracking-wider uppercase backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse"></span>
              <span>Statistical Code-Review Analysis</span>
            </div>

            {/* Large Clean Heading */}
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold text-white tracking-tight leading-[1.08]">
              Understand <br />
              how code reviews <br />
              <span className="text-orange-400">actually behave.</span>
            </h1>

            {/* Short Description */}
            <p className="text-base sm:text-xl text-slate-300 max-w-2xl leading-relaxed font-normal">
              RevAudit analyzes GitHub pull-request and review history to identify unusual review-effort patterns while accounting for repository, pull-request and reviewer workload.
            </p>

            {/* Action CTAs */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3.5">
                {authUser ? (
                  <button
                    onClick={onOpenAudit}
                    className="px-6 py-3.5 bg-orange-600 hover:bg-orange-500 text-white font-medium text-sm sm:text-base rounded-lg transition-all shadow-lg flex items-center space-x-2 cursor-pointer"
                  >
                    <span>Launch Audit Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <button
                      onClick={onLogin}
                      className="px-6 py-3.5 bg-white hover:bg-slate-100 text-slate-950 font-bold text-sm sm:text-base rounded-lg transition-all shadow-xl flex items-center space-x-2.5 cursor-pointer ring-2 ring-white/20"
                    >
                      <GithubIcon className="w-5 h-5" />
                      <span>Sign in with GitHub</span>
                    </button>

                    <button
                      onClick={onOpenAudit}
                      className="px-6 py-3.5 bg-orange-600 hover:bg-orange-500 text-white font-medium text-sm sm:text-base rounded-lg transition-all shadow-lg flex items-center space-x-2 cursor-pointer"
                    >
                      <span>Explore Demo Audit</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                )}

                <button
                  onClick={onNavigateToMethodology}
                  className="px-6 py-3.5 bg-slate-900/80 hover:bg-slate-800 text-slate-200 hover:text-white font-medium text-sm sm:text-base rounded-lg border border-slate-700/80 backdrop-blur-sm transition-all cursor-pointer"
                >
                  Explore Methodology
                </button>
              </div>

              {authUser ? (
                <div className="flex items-center space-x-2 text-xs text-emerald-400 font-mono pt-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span>Active Session: @{authUser.login} • GitHub rate limit unlocked (5,000 requests/hour).</span>
                </div>
              ) : (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Sign in with GitHub via Supabase to unlock 5,000 requests/hour. Public repositories only.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowToken((value) => !value)}
                    className="text-xs text-slate-500 hover:text-orange-300 underline underline-offset-2 transition-colors"
                  >
                    Private repo? Use a fine-grained personal access token
                  </button>
                  {showToken && (
                    <div className="max-w-xl rounded-lg border border-slate-700 bg-slate-950/80 p-3 space-y-2">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="password"
                          value={tokenValue}
                          onChange={(event) => setTokenValue(event.target.value)}
                          onKeyDown={(event) => event.key === 'Enter' && handleTokenConnect()}
                          placeholder="github_pat_..."
                          autoComplete="off"
                          className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-slate-200 outline-none focus:border-orange-400"
                        />
                        <button
                          type="button"
                          onClick={handleTokenConnect}
                          disabled={tokenLoading}
                          className="rounded-md bg-orange-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-orange-400 disabled:opacity-50"
                        >
                          {tokenLoading ? 'Checking…' : 'Connect'}
                        </button>
                      </div>
                      <p className="text-[11px] leading-relaxed text-slate-500">
                        Create a token with <strong>Contents: Read</strong>, <strong>Pull requests: Read</strong>,
                        <strong> Issues: Read</strong>, and <strong>Metadata: Read</strong> on the repositories you need.{' '}
                        <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer" className="text-orange-300 hover:underline">
                          Create one on GitHub
                        </a>
                        .
                      </p>
                      {tokenError && <p className="text-[11px] text-rose-400">{tokenError}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Hero Bottom subtle fade */}
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 w-full flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/40 font-mono">
          <span>Kaplan–Meier Medians • Bootstrap 95% Bounds</span>
          <span>UCS503 Software Engineering</span>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 2. AFTER THE HERO: CORE CONCEPT SECTION                                   */}
      {/* ========================================================================= */}
      <section className="border-t border-b border-slate-800/80 bg-[#090c12] py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          
          <div className="max-w-3xl space-y-3">
            <h2 className="text-2xl sm:text-4xl font-bold text-white tracking-tight">
              Review activity isn't enough.
            </h2>
            <p className="text-base sm:text-lg text-slate-400 leading-relaxed">
              RevAudit accounts for the factors that naturally affect review effort, controlling for confounding variables before flagging deviations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-12 pt-4">
            
            {/* Column 01 */}
            <div className="space-y-3 border-t border-slate-800 pt-6">
              <div className="text-xs font-mono font-bold text-orange-400">01</div>
              <h3 className="text-lg font-semibold text-white">Pull-request complexity</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Uses changed lines and file counts to estimate code scope, with an Unknown group when GitHub cannot provide change statistics.
              </p>
            </div>

            {/* Column 02 */}
            <div className="space-y-3 border-t border-slate-800 pt-6">
              <div className="text-xs font-mono font-bold text-orange-400">02</div>
              <h3 className="text-lg font-semibold text-white">Reviewer workload</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Measures turnaround latency distribution and queue backpressure across cohorts to detect systemic bottlenecks rather than evaluating individual developers.
              </p>
            </div>

            {/* Column 03 */}
            <div className="space-y-3 border-t border-slate-800 pt-6">
              <div className="text-xs font-mono font-bold text-orange-400">03</div>
              <h3 className="text-lg font-semibold text-white">Repository context</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Estimates time to first human review while retaining censored PRs and reports uncertainty where sample support permits.
              </p>
            </div>

          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 3. FEATURE SECTION                                                        */}
      {/* ========================================================================= */}
      <section id="features" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        
        <div className="max-w-2xl space-y-3">
          <div className="text-xs font-mono font-semibold text-orange-400 uppercase tracking-wider">
            Analytical Foundation
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Engineered for empirical rigor.
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            Six statistical principles replace arbitrary velocity thresholds with reproducible, confounder-controlled bounds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <BarChart3 className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Statistical Analysis</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Kaplan–Meier estimates account for open and unreviewed pull requests instead of dropping them.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <Layers className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Hierarchical Modeling</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Stratifies by repository, size bucket, and complexity tier before computing deviation metrics.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <Eye className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Uncertainty Estimation</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Uses Kaplan–Meier survival estimates and bootstrap 95% intervals when cohort data supports them.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <Scale className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Repository Comparison</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Benchmark review process health against real open-source repositories like FastAPI, Flask, and React.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <Filter className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Survival-Bias Correction</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Discards rejected and abandoned branches to isolate completed integration cycles.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2.5">
            <ShieldCheck className="w-5 h-5 text-orange-400 mb-2" />
            <h3 className="text-base font-semibold text-white">Evidence-Based Patterns</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every flagged anomaly links to a 6-tier credibility dossier with measured deviation and confounder context.
            </p>
          </div>

        </div>

      </section>

      {/* ========================================================================= */}
      {/* 4. METHODOLOGY PIPELINE SECTION                                           */}
      {/* ========================================================================= */}
      <section id="methodology-section" className="border-t border-slate-800/80 bg-[#090c12] py-20 sm:py-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-mono font-semibold text-orange-400 uppercase tracking-wider">
              Data Processing
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              End-to-end analytical pipeline.
            </h2>
            <p className="text-base text-slate-400 leading-relaxed">
              From raw GitHub REST API events to size-controlled outlier classification.
            </p>
          </div>

          {/* Minimal Pipeline Diagram */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
            
            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">01</span>
              <strong className="text-white block font-sans">GitHub API</strong>
              <p className="text-[11px] text-slate-400 font-sans">REST v3 closed PRs ingestion</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">02</span>
              <strong className="text-white block font-sans">Survival Filter</strong>
              <p className="text-[11px] text-slate-400 font-sans">Discard unmerged proposals</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">03</span>
              <strong className="text-white block font-sans">Stratification</strong>
              <p className="text-[11px] text-slate-400 font-sans">Small / Medium / Large proxy</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">04</span>
              <strong className="text-white block font-sans">Medians &amp; CI₉₀</strong>
              <p className="text-[11px] text-slate-400 font-sans">50% breakdown-point modeling</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">05</span>
              <strong className="text-white block font-sans">Robust Adjusted Model</strong>
              <p className="text-[11px] text-slate-400 font-sans">Size-relative anomaly rule</p>
            </div>

            <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <span className="text-[10px] text-orange-400 font-bold block">06</span>
              <strong className="text-white block font-sans">Evidence Dossier</strong>
              <p className="text-[11px] text-slate-400 font-sans">6-level credibility verification</p>
            </div>

          </div>

          <div className="flex items-center space-x-4 pt-2">
            <button
              onClick={onNavigateToMethodology}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-lg border border-slate-700 transition-colors flex items-center space-x-1.5 cursor-pointer"
            >
              <span>Explore Full Pipeline &amp; PlantUML Models</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>
      </section>

      {/* ========================================================================= */}
      {/* 5. ETHICS & SAFEGUARDS SECTION                                            */}
      {/* ========================================================================= */}
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        
        <div className="max-w-2xl space-y-3">
          <div className="text-xs font-mono font-semibold text-emerald-400 uppercase tracking-wider">
            Responsible Engineering
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Patterns, not accusations.
          </h2>
          <p className="text-base text-slate-400 leading-relaxed">
            RevAudit explicitly evaluates organizational review processes and queue latency. It does not rank individual developers or label reviewers as biased.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          
          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2">
            <div className="text-xs font-mono font-semibold text-emerald-400">Process Health</div>
            <h3 className="text-sm font-semibold text-white">No Individual Blame</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Identifies queueing friction, CI bottlenecks, and delegation lag rather than assigning developer verdicts.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2">
            <div className="text-xs font-mono font-semibold text-blue-400">Bootstrap 95% Bounds</div>
            <h3 className="text-sm font-semibold text-white">Explicit Uncertainty</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Bootstrap 95% confidence intervals appear when data supports them; otherwise the interval is explicitly unavailable.
            </p>
          </div>

          <div className="p-6 rounded-xl border border-slate-800 bg-slate-900/60 space-y-2">
            <div className="text-xs font-mono font-semibold text-slate-400">Triage Filter</div>
            <h3 className="text-sm font-semibold text-white">Human-in-the-Loop</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Anomaly flags serve purely as qualitative triage signals for engineering leads inspecting commit context.
            </p>
          </div>

        </div>

      </section>

      {/* ========================================================================= */}
      {/* 6. FINAL CTA BANNER                                                       */}
      {/* ========================================================================= */}
      <section className="border-t border-slate-800/80 bg-[#090c12] py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-6">
          <h2 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            Audit review processes with evidence.
          </h2>
          <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto leading-relaxed">
            Run live statistical audits on any open-source GitHub repository or explore the complete evaluation deck.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={onOpenAudit}
              className="px-6 py-3 bg-orange-600 hover:bg-orange-500 text-white font-medium text-sm rounded-lg transition-all shadow-md flex items-center space-x-2 cursor-pointer"
            >
              <span>Open RevAudit</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onNavigateToPresentation}
              className="px-5 py-3 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white font-medium text-sm rounded-lg border border-slate-800 transition-all cursor-pointer"
            >
              Explore Presentation Deck
            </button>
          </div>
        </div>
      </section>

      {/* ========================================================================= */}
      {/* 7. PRODUCT FOOTER                                                         */}
      {/* ========================================================================= */}
      <footer className="border-t border-slate-800/60 bg-[#07090e] py-8 text-xs text-slate-500 font-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <span className="font-semibold text-slate-400">RevAudit</span>
            <span>•</span>
            <span>Statistical Audit of Code-Review Consistency</span>
          </div>

          <div className="flex items-center space-x-4 text-slate-400">
            <span>UCS503 Software Engineering • Team ArchCoders</span>
            <span>•</span>
            <a
              href="https://github.com/adityaraj868/revaudit"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-200 flex items-center space-x-1"
            >
              <span>GitHub</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>

    </div>
  );
}

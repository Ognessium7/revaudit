import React from 'react';
import { RefreshCw, AlertTriangle, Search } from 'lucide-react';

export function LoadingState({ repo = '' }) {
  return (
    <div className="p-12 rounded-2xl border border-slate-800 bg-slate-900/90 text-center space-y-4 shadow-sm animate-fade-in">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-400">
        <RefreshCw className="w-6 h-6 animate-spin" />
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
          Executing Statistical Audit for {repo || 'Repository'}
        </h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed font-sans">
          Paginating recent open and closed pull requests, loading review events and change statistics, then estimating first-review latency with censoring...
        </p>
      </div>

      <div className="inline-flex items-center space-x-2 text-[11px] font-mono text-orange-400/90 bg-orange-950/30 px-3 py-1 rounded-full border border-orange-800/30">
        <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping"></span>
        <span>Right Censoring • Code Scope • Robust Process Triage</span>
      </div>
    </div>
  );
}

export function ErrorState({ error, hint, stale, onRetry }) {
  return (
    <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-500/5 space-y-3 font-mono text-xs animate-fade-in">
      <div className="flex items-start space-x-3">
        <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h4 className="font-bold text-rose-300 uppercase tracking-wide">
            Audit Request Encountered An Error
          </h4>
          <p className="text-slate-300 font-sans text-xs leading-relaxed">
            {error || 'Unable to retrieve repository data from GitHub REST API or RevAudit backend.'}
          </p>
          <p className="text-slate-400 text-[11px] pt-1">
            {hint || (
              <>
                Tip: Verify that the repository name follows the <code className="text-slate-300 bg-slate-950 px-1 py-0.5 rounded">owner/repo</code> syntax (e.g. <code className="text-orange-300 bg-slate-950 px-1 py-0.5 rounded">fastapi/fastapi</code>) and check if GitHub API rate limits apply.
              </>
            )}
          </p>
          {stale && (
            <p className="text-amber-300/90 text-[11px]">
              The dashboard below is from the previous successful audit of this repository.
            </p>
          )}
        </div>
      </div>

      {onRetry && (
        <div className="pt-2 border-t border-rose-500/20 flex justify-end">
          <button
            onClick={onRetry}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
          >
            Retry Request
          </button>
        </div>
      )}
    </div>
  );
}

export function EmptyAuditState({ onSampleClick }) {
  return (
    <div className="p-10 rounded-2xl border border-slate-800 bg-slate-900/90 text-center space-y-4 font-mono text-xs">
      <div className="w-10 h-10 rounded-xl bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
        <Search className="w-5 h-5" />
      </div>

      <div className="space-y-1">
        <h3 className="text-sm font-bold text-white uppercase tracking-wide">
          Ready to Audit GitHub Repository
        </h3>
        <p className="text-xs text-slate-400 max-w-sm mx-auto font-sans leading-relaxed">
          Enter any public GitHub repository URL or slug to estimate first-review queue latency and surface process triage signals.
        </p>
      </div>

      {onSampleClick && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <span className="text-slate-500 text-[11px]">Quick Audits:</span>
          {['fastapi/fastapi', 'pallets/flask', 'psf/requests', 'django/django'].map((slug) => (
            <button
              key={slug}
              onClick={() => onSampleClick(slug)}
              className="px-2.5 py-1 rounded bg-slate-950 hover:bg-orange-500/10 text-slate-300 hover:text-orange-300 border border-slate-800 hover:border-orange-500/30 text-[11px] transition-colors cursor-pointer"
            >
              {slug}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

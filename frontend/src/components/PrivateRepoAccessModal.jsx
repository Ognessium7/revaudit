import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, KeyRound, Loader2, ShieldCheck, X } from 'lucide-react';
import { apiUrl } from '../lib/api';
import { setStoredGitHubToken } from '../lib/supabase';

const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

export default function PrivateRepoAccessModal({ repo, status, onClose, onConnected, onClearToken }) {
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [connecting, setConnecting] = useState(false);
  const inputRef = useRef(null);
  const authFailure = status === 401;
  const accessDenied = status === 403;
  const title = authFailure ? 'GitHub token rejected' : accessDenied ? 'Repository access denied' : 'Repository access';
  const description = authFailure
    ? `GitHub rejected the saved token for ${repo}. It may be expired or revoked. Sign in again, or paste a new fine-grained token.`
    : accessDenied
      ? `GitHub denied access to ${repo}. The token may lack Pull requests/Issues read access, or the organization may require SAML SSO.`
      : `GitHub did not allow this audit of ${repo}. It may be private, missing, or your current token may not include it.`;

  useEffect(() => {
    inputRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !connecting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [connecting, onClose]);

  const handleConnect = async () => {
    const value = token.trim();
    if (!value) {
      setError('Paste a fine-grained GitHub token first.');
      return;
    }

    setConnecting(true);
    setError('');
    try {
      const response = await fetch(apiUrl('/api/auth/me'), {
        headers: { Authorization: `Bearer ${value}` },
        credentials: 'include',
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.authenticated || !payload.user) {
        throw new Error('GitHub rejected this token. Check that it has not expired and that you copied it correctly.');
      }
      setStoredGitHubToken(value);
      onConnected(payload.user);
    } catch (err) {
      setError(err.message || 'Token verification failed. Try again.');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="private-repo-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-orange-500/30 bg-orange-500/10 text-orange-300">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 id="private-repo-title" className="text-sm font-semibold text-white">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={connecting}
            aria-label="Close"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div className="rounded-lg border border-sky-500/25 bg-sky-500/5 p-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
              <p className="text-[11px] leading-relaxed text-sky-100/80">
                RevAudit only needs read access to pull requests, their timeline, and repository metadata.
                Do not grant write access or select repositories you do not need.
              </p>
            </div>
          </div>

          <ol className="space-y-2.5 text-xs leading-relaxed text-slate-400">
            <li className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 font-mono text-[10px] text-slate-300">1</span>
              <span>
                Create a fine-grained token at{' '}
                <a
                  href={TOKEN_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-orange-300 hover:underline"
                >
                  GitHub token settings <ExternalLink className="h-3 w-3" />
                </a>
                .
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 font-mono text-[10px] text-slate-300">2</span>
              <span>
                Under <strong className="text-slate-200">Repository access</strong>, choose
                {' '}<strong className="text-slate-200">Only select repositories</strong> and select
                {' '}<span className="font-mono text-slate-200">{repo}</span>.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 font-mono text-[10px] text-slate-300">3</span>
              <span>
                Under <strong className="text-slate-200">Permissions</strong>, grant:
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {['Pull requests: Read', 'Issues: Read', 'Metadata: Read'].map((permission) => (
                    <span key={permission} className="rounded-full border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                      {permission}
                    </span>
                  ))}
                </span>
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-950 font-mono text-[10px] text-slate-300">4</span>
              <span>Generate the token and paste it below.</span>
            </li>
          </ol>

          <div className="space-y-2">
            <label htmlFor="private-repo-token" className="block text-xs font-medium text-slate-200">Fine-grained token</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                ref={inputRef}
                id="private-repo-token"
                type="password"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && !connecting && handleConnect()}
                placeholder="github_pat_..."
                autoComplete="off"
                className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-600 focus:border-orange-400"
              />
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {connecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {connecting ? 'Connecting…' : 'Connect and retry'}
              </button>
            </div>
            {error && <p className="text-[11px] leading-relaxed text-rose-400">{error}</p>}
            <p className="text-[10px] leading-relaxed text-slate-500">
              The token stays in this browser and is sent to the RevAudit API for GitHub reads. It is not stored in the database.
              If the repository belongs to an organization with SAML SSO, approve the token for that organization.
            </p>
            {onClearToken && (
              <button
                type="button"
                onClick={onClearToken}
                disabled={connecting}
                className="text-[11px] text-slate-400 underline underline-offset-2 transition-colors hover:text-orange-300 disabled:opacity-50"
              >
                Public repository? Clear the saved token and retry
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            disabled={connecting}
            className="text-xs text-slate-400 transition-colors hover:text-slate-200 disabled:opacity-50"
          >
            Not now
          </button>
          <span className="text-[10px] font-mono text-slate-600">Read-only access</span>
        </div>
      </div>
    </div>
  );
}

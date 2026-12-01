import { useEffect, useState, type FormEvent } from 'react';
import { Lock, X } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Language } from '../types.ts';

interface AdminLoginModalProps {
  open: boolean;
  configured: boolean;
  lang: Language;
  onClose: () => void;
  onSuccess: (token: string) => void;
}

export function AdminLoginModal({
  open,
  configured,
  lang,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const t = getCopy(lang);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setUsername('');
    setPassword('');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onSuccess(data.token);
      onClose();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">
              {configured ? t.adminLoginTitle : t.adminClaimTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeButton}
            className="inline-flex items-center justify-center w-8 h-8 rounded-md text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {!configured && (
            <p className="text-xs leading-relaxed text-stone-600 dark:text-zinc-400 bg-stone-100 dark:bg-zinc-950/70 p-3 rounded-lg border border-stone-200 dark:border-zinc-800">
              {t.adminClaimHint}
            </p>
          )}

          <div>
            <label htmlFor="admin-username" className="block text-sm font-medium mb-1.5">
              {t.usernameLabel}
            </label>
            <input
              id="admin-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-sm font-medium mb-1.5">
              {t.passwordLabel}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-lg text-sm font-semibold bg-stone-900 text-white hover:bg-stone-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading
              ? t.signingIn
              : configured
              ? t.loginSubmit
              : t.claimSubmit}
          </button>
        </form>
      </div>
    </div>
  );
}

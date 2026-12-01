import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { AdminLoginModal } from './components/AdminLoginModal.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { Hero } from './components/Hero.tsx';
import { LeakCard } from './components/LeakCard.tsx';
import { LeakDetailModal } from './components/LeakDetailModal.tsx';
import { LeakFormModal } from './components/LeakFormModal.tsx';
import { getCopy } from './i18n.ts';
import type { Language, LeakFormPayload, LeakItem, LeakSummary, Theme } from './types.ts';

const PAGE_SIZE = 12;

function readLeakIdFromLocation(): string | null {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get('leak');
  if (fromQuery) return fromQuery;

  const pathMatch = window.location.pathname.match(/^\/leak\/([a-zA-Z0-9_-]+)$/);
  if (pathMatch) return pathMatch[1];

  return null;
}

function getInitialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem('sokaryt_lang');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'en';
}

function getInitialTheme(): Theme {
  try {
    const saved = window.localStorage.getItem('sokaryt_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore storage restriction
  }
  return 'dark';
}

function summaryToFallbackItem(summary: LeakSummary): LeakItem {
  return {
    id: summary.id,
    name: summary.name,
    description: summary.excerpt,
    imageUrl: summary.imageUrl,
    scheduledTime: summary.scheduledTime,
    eventType: summary.eventType,
    createdAt: summary.createdAt,
    updatedAt: summary.updatedAt,
  };
}

export default function App() {
  const [lang, setLang] = useState<Language>(getInitialLanguage);
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  const [leaks, setLeaks] = useState<LeakSummary[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const versionRef = useRef<number>(0);

  // Admin token kept strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingLeak, setEditingLeak] = useState<LeakItem | null>(null);

  const [selectedLeakId, setSelectedLeakId] = useState<string | null>(readLeakIdFromLocation);
  const [deepLinkLeak, setDeepLinkLeak] = useState<LeakItem | null>(null);
  const [deepLinkNotFound, setDeepLinkNotFound] = useState(false);

  const t = getCopy(lang);
  const isAdmin = Boolean(adminToken);

  // Sync HTML dir/lang attributes for EN/AR
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try {
      window.localStorage.setItem('sokaryt_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  // Sync HTML dark class for Dark/Light theme
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('sokaryt_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const fetchLeaksPage = useCallback(async (targetPage: number, append: boolean) => {
    try {
      const res = await fetch(`/api/leaks?page=${targetPage}&limit=${PAGE_SIZE}`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Failed to load leaks');
      const data = (await res.json()) as {
        leaks?: LeakSummary[];
        hasMore?: boolean;
        version?: number;
      };
      if (Array.isArray(data.leaks)) {
        setLeaks((prev) => {
          if (!append) return data.leaks!;
          const seen = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const item of data.leaks!) {
            if (!seen.has(item.id)) {
              merged.push(item);
            }
          }
          return merged;
        });
        setPage(targetPage);
        setHasMore(Boolean(data.hasMore));
        if (typeof data.version === 'number') {
          versionRef.current = data.version;
        }
        setLoadError(null);
      }
    } catch {
      if (!append) {
        setLoadError('Unable to reach server.');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  const checkForUpdates = useCallback(async () => {
    try {
      const res = await fetch('/api/leaks/version', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: number };
      if (typeof data.version === 'number' && data.version !== versionRef.current) {
        await fetchLeaksPage(1, false);
      }
    } catch {
      // ignore transient network glitches
    }
  }, [fetchLeaksPage]);

  // Initial paginated fetch + lightweight delta SSE + edge-cached version check fallback
  useEffect(() => {
    void fetchLeaksPage(1, false);

    let sseConnected = false;
    let eventSource: EventSource | null = null;

    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/leaks/stream');

      eventSource.addEventListener('hello', (event) => {
        sseConnected = true;
        try {
          const parsed = JSON.parse((event as MessageEvent<string>).data) as { version?: number };
          if (typeof parsed.version === 'number' && versionRef.current !== 0 && parsed.version !== versionRef.current) {
            void fetchLeaksPage(1, false);
          }
        } catch {
          // ignore
        }
      });

      eventSource.addEventListener('delta', (event) => {
        sseConnected = true;
        try {
          const parsed = JSON.parse((event as MessageEvent<string>).data) as
            | { action: 'created'; leak: LeakSummary; version: number }
            | { action: 'updated'; leak: LeakSummary; version: number }
            | { action: 'deleted'; id: string; version: number };

          if (typeof parsed.version === 'number') {
            versionRef.current = parsed.version;
          }

          if (parsed.action === 'created') {
            setLeaks((prev) => {
              if (prev.some((item) => item.id === parsed.leak.id)) return prev;
              return [parsed.leak, ...prev];
            });
          } else if (parsed.action === 'updated') {
            setLeaks((prev) =>
              prev.map((item) => (item.id === parsed.leak.id ? parsed.leak : item))
            );
          } else if (parsed.action === 'deleted') {
            setLeaks((prev) => prev.filter((item) => item.id !== parsed.id));
          }
        } catch {
          // ignore malformed delta event
        }
      });

      eventSource.onerror = () => {
        sseConnected = false;
      };
    }

    // Light version check every 15s when SSE is inactive (e.g. serverless Vercel)
    const pollInterval = window.setInterval(() => {
      if (!sseConnected && document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    }, 15_000);

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);

    return () => {
      eventSource?.close();
      window.clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [fetchLeaksPage, checkForUpdates]);

  // Sync URL popstate for back/forward navigation
  useEffect(() => {
    const handlePopState = () => {
      setSelectedLeakId(readLeakIdFromLocation());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Fetch full leak details whenever a leak ID is selected or deep-linked
  useEffect(() => {
    if (!selectedLeakId) {
      setDeepLinkLeak(null);
      setDeepLinkNotFound(false);
      return;
    }

    const matched = leaks.find((item) => item.id === selectedLeakId);
    if (matched && !matched.hasFullDescription) {
      setDeepLinkLeak(summaryToFallbackItem(matched));
      setDeepLinkNotFound(false);
    }

    let cancelled = false;
    fetch(`/api/leaks/${encodeURIComponent(selectedLeakId)}`, { cache: 'no-store' })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) {
          setDeepLinkLeak(null);
          setDeepLinkNotFound(true);
          return;
        }
        const data = (await res.json()) as { leak?: LeakItem };
        if (data.leak) {
          setDeepLinkLeak(data.leak);
          setDeepLinkNotFound(false);
        } else {
          setDeepLinkNotFound(true);
        }
      })
      .catch(() => {
        if (!cancelled && !matched) {
          setDeepLinkNotFound(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedLeakId, leaks]);

  const handleOpenAdminModal = async () => {
    try {
      const res = await fetch('/api/admin/status', { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { configured?: boolean };
        setAdminConfigured(Boolean(data.configured));
      }
    } catch {
      // default to true
    }
    setLoginModalOpen(true);
  };

  const handleSelectLeak = (leak: LeakSummary) => {
    setSelectedLeakId(leak.id);
    if (!leak.hasFullDescription) {
      setDeepLinkLeak(summaryToFallbackItem(leak));
    }
    setDeepLinkNotFound(false);
    window.history.pushState({ leakId: leak.id }, '', `/?leak=${encodeURIComponent(leak.id)}`);
  };

  const handleEditFromSummary = async (summary: LeakSummary) => {
    if (!summary.hasFullDescription) {
      setEditingLeak(summaryToFallbackItem(summary));
      setFormModalOpen(true);
      return;
    }
    try {
      const res = await fetch(`/api/leaks/${encodeURIComponent(summary.id)}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as { leak?: LeakItem };
        if (data.leak) {
          setEditingLeak(data.leak);
          setFormModalOpen(true);
          return;
        }
      }
    } catch {
      // fallback below
    }
    setEditingLeak(summaryToFallbackItem(summary));
    setFormModalOpen(true);
  };

  const handleCloseDetailModal = () => {
    setSelectedLeakId(null);
    setDeepLinkLeak(null);
    setDeepLinkNotFound(false);
    if (window.location.search.includes('leak=') || window.location.pathname.startsWith('/leak/')) {
      window.history.pushState({}, '', '/');
    }
  };

  const handleSaveLeak = async (payload: LeakFormPayload, editingId?: string) => {
    if (!adminToken) {
      throw new Error('Admin session required.');
    }

    const url = editingId ? `/api/leaks/${encodeURIComponent(editingId)}` : '/api/leaks';
    const method = editingId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (res.status === 401) {
      setAdminToken(null);
      throw new Error('Session expired. Please sign in as Admin again.');
    }

    const data = (await res.json()) as {
      leak?: LeakItem;
      summary?: LeakSummary;
      version?: number;
      error?: string;
    };
    if (!res.ok || !data.summary) {
      throw new Error(data.error || 'Failed to save leak item.');
    }

    if (typeof data.version === 'number') {
      versionRef.current = data.version;
    }

    setLeaks((prev) => {
      if (editingId) {
        return prev.map((item) => (item.id === editingId ? data.summary! : item));
      }
      if (prev.some((item) => item.id === data.summary!.id)) {
        return prev;
      }
      return [data.summary!, ...prev];
    });
  };

  const handleDeleteLeak = async (id: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/leaks/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${adminToken}`,
      },
    });
    if (res.status === 401) {
      setAdminToken(null);
      return;
    }
    if (res.ok) {
      const data = (await res.json()) as { version?: number };
      if (typeof data.version === 'number') {
        versionRef.current = data.version;
      }
      setLeaks((prev) => prev.filter((item) => item.id !== id));
      if (selectedLeakId === id) {
        handleCloseDetailModal();
      }
    }
  };

  const handleLoadMore = () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    void fetchLeaksPage(page + 1, true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900 dark:bg-zinc-950 dark:text-zinc-100 selection:bg-amber-500/20">
      <Header
        lang={lang}
        theme={theme}
        isAdmin={isAdmin}
        onToggleLang={() => setLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenAdmin={handleOpenAdminModal}
        onLogoutAdmin={() => setAdminToken(null)}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <Hero lang={lang} />

        {/* Leaks Section */}
        <section className="pt-10">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-3">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-zinc-100">
                {t.leaksHeading}
              </h2>
              {isAdmin && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 dark:text-amber-400">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.adminActiveLabel}</span>
                </span>
              )}
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingLeak(null);
                  setFormModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg text-sm font-semibold bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{t.createButton}</span>
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
              {t.loadingLeaks}
            </div>
          ) : loadError && leaks.length === 0 ? (
            <div className="py-16 px-4 text-center rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50">
              <p className="text-sm text-red-600 dark:text-red-400">{loadError}</p>
            </div>
          ) : leaks.length === 0 ? (
            <div className="py-16 px-6 text-center rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50">
              <h3 className="font-display text-xl font-semibold text-stone-800 dark:text-zinc-200">
                {t.emptyTitle}
              </h3>
              <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400 max-w-md mx-auto">
                {t.emptyBody}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLeak(null);
                    setFormModalOpen(true);
                  }}
                  className="mt-6 inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg text-sm font-semibold bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.createButton}</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {leaks.map((leak) => (
                  <LeakCard
                    key={leak.id}
                    leak={leak}
                    lang={lang}
                    isAdmin={isAdmin}
                    onSelect={handleSelectLeak}
                    onEdit={handleEditFromSummary}
                    onDelete={handleDeleteLeak}
                  />
                ))}
              </div>

              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                    className="inline-flex items-center justify-center h-11 px-6 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-medium text-stone-800 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {loadingMore ? t.loadingMoreButton : t.loadMoreButton}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      <Footer lang={lang} />

      <AdminLoginModal
        open={loginModalOpen}
        configured={adminConfigured}
        lang={lang}
        onClose={() => setLoginModalOpen(false)}
        onSuccess={(token) => setAdminToken(token)}
      />

      <LeakFormModal
        open={formModalOpen}
        editingLeak={editingLeak}
        lang={lang}
        onClose={() => {
          setFormModalOpen(false);
          setEditingLeak(null);
        }}
        onSubmit={handleSaveLeak}
      />

      <LeakDetailModal
        leak={deepLinkLeak}
        notFound={deepLinkNotFound}
        lang={lang}
        isAdmin={isAdmin}
        onClose={handleCloseDetailModal}
        onEdit={(item) => {
          handleCloseDetailModal();
          setEditingLeak(item);
          setFormModalOpen(true);
        }}
        onDelete={handleDeleteLeak}
      />
    </div>
  );
}

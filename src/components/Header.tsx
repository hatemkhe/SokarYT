import { Globe, Lock, LogOut, Moon, Sun } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Language, Theme } from '../types.ts';

interface HeaderProps {
  lang: Language;
  theme: Theme;
  isAdmin: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onOpenAdmin: () => void;
  onLogoutAdmin: () => void;
}

export function Header({
  lang,
  theme,
  isAdmin,
  onToggleLang,
  onToggleTheme,
  onOpenAdmin,
  onLogoutAdmin,
}: HeaderProps) {
  const t = getCopy(lang);

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/90 dark:border-zinc-800/90 bg-stone-50/90 dark:bg-zinc-950/90 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <a
          href="/"
          className="font-display text-xl font-bold tracking-tight text-stone-900 dark:text-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400 rounded-sm"
        >
          {t.brand}
        </a>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-md text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-200/70 dark:hover:bg-zinc-800/80 border border-stone-200 dark:border-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
            aria-label={lang === 'en' ? 'Switch to Arabic' : 'Switch to English'}
          >
            <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t.langSwitch}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-md text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-200/70 dark:hover:bg-zinc-800/80 border border-stone-200 dark:border-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {theme === 'dark' ? t.themeToLight : t.themeToDark}
            </span>
          </button>

          {isAdmin ? (
            <button
              type="button"
              onClick={onLogoutAdmin}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-md text-xs font-semibold bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.logoutButton}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center justify-center gap-1.5 h-10 px-3.5 rounded-md text-xs font-semibold bg-stone-900 text-stone-50 hover:bg-stone-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{t.adminButton}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

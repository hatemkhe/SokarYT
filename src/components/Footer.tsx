import { getCopy } from '../i18n.ts';
import type { Language } from '../types.ts';
import { InstagramIcon } from './SocialIcons.tsx';

interface FooterProps {
  lang: Language;
}

export function Footer({ lang }: FooterProps) {
  const t = getCopy(lang);

  return (
    <footer className="border-t border-stone-200 dark:border-zinc-800 py-8 mt-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <span className="font-display text-sm font-semibold text-stone-600 dark:text-zinc-400">
          {t.brand}
        </span>

        <a
          href="https://www.instagram.com/hatemkhe.12/?__pwa=1"
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs sm:text-sm font-medium text-stone-800 dark:text-zinc-200 hover:border-pink-500/50 hover:text-pink-600 dark:hover:text-pink-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
        >
          <InstagramIcon className="w-4 h-4 shrink-0" />
          <span>{t.footerCreatedBy}</span>
        </a>
      </div>
    </footer>
  );
}

import { getCopy } from '../i18n.ts';
import type { Language } from '../types.ts';
import { InstagramIcon, KickIcon, TikTokIcon, YouTubeIcon } from './SocialIcons.tsx';

interface HeroProps {
  lang: Language;
}

export function Hero({ lang }: HeroProps) {
  const t = getCopy(lang);

  const socialLinks = [
    {
      id: 'youtube',
      label: t.socialYouTube,
      href: 'https://www.youtube.com/@Sokar_yt',
      icon: <YouTubeIcon className="w-5 h-5 shrink-0" />,
      hoverAccent: 'hover:border-red-500/50 hover:text-red-600 dark:hover:text-red-400',
    },
    {
      id: 'instagram',
      label: t.socialInstagram,
      href: 'https://www.instagram.com/sokar_100k?igshid=OTJhZDVkZWE%3D',
      icon: <InstagramIcon className="w-5 h-5 shrink-0" />,
      hoverAccent: 'hover:border-pink-500/50 hover:text-pink-600 dark:hover:text-pink-400',
    },
    {
      id: 'tiktok',
      label: t.socialTikTok,
      href: 'https://www.tiktok.com/@sokarv2',
      icon: <TikTokIcon className="w-5 h-5 shrink-0" />,
      hoverAccent: 'hover:border-stone-500/60 hover:text-stone-950 dark:hover:text-white',
    },
    {
      id: 'kick',
      label: t.socialKick,
      href: 'https://kick.com/sokar_yt',
      icon: <KickIcon className="w-5 h-5 shrink-0" />,
      hoverAccent: 'hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400',
    },
  ];

  return (
    <section className="pt-10 pb-10 sm:pt-14 sm:pb-12 border-b border-stone-200 dark:border-zinc-800">
      <div className="max-w-3xl mx-auto text-center">
        <h1 className="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-stone-900 dark:text-zinc-50 text-balance">
          {t.brand}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-stone-600 dark:text-zinc-400">
          {t.heroSubtitle}
        </p>

        {/* Four social buttons strictly in one single row across all screen widths */}
        <div
          className="mt-7 grid grid-cols-4 gap-2 sm:gap-3.5 max-w-xl mx-auto"
          role="navigation"
          aria-label="SokarYT social links"
        >
          {socialLinks.map((item) => (
            <a
              key={item.id}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.label}
              title={item.label}
              className={`group flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 min-h-[48px] px-2 sm:px-4 py-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 text-stone-800 dark:text-zinc-200 transition-all duration-150 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400 ${item.hoverAccent}`}
            >
              {item.icon}
              <span className="text-[11px] sm:text-sm font-medium whitespace-nowrap truncate max-w-full">
                {item.label}
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

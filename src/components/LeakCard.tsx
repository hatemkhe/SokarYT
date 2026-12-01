import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { formatDisplayTime, getCopy } from '../i18n.ts';
import type { Language, LeakSummary } from '../types.ts';

interface LeakCardProps {
  leak: LeakSummary;
  lang: Language;
  isAdmin: boolean;
  onSelect: (leak: LeakSummary) => void;
  onEdit: (leak: LeakSummary) => void;
  onDelete: (id: string) => Promise<void>;
}

export function LeakCard({
  leak,
  lang,
  isAdmin,
  onSelect,
  onEdit,
  onDelete,
}: LeakCardProps) {
  const t = getCopy(lang);
  const [imageFailed, setImageFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const formattedTime = formatDisplayTime(leak.scheduledTime, lang);

  const handleDeleteClick = async () => {
    setDeleting(true);
    try {
      await onDelete(leak.id);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <article className="group flex flex-col justify-between rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 overflow-hidden transition-colors duration-150 hover:border-stone-300 dark:hover:border-zinc-700">
      <button
        type="button"
        onClick={() => onSelect(leak)}
        className="text-start flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-600 dark:focus-visible:ring-amber-400"
      >
        {leak.imageUrl && !imageFailed ? (
          <div className="w-full aspect-[16/10] bg-stone-100 dark:bg-zinc-800 overflow-hidden border-b border-stone-200/80 dark:border-zinc-800">
            <img
              src={leak.imageUrl}
              alt={leak.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        ) : leak.imageUrl && imageFailed ? (
          <div className="w-full aspect-[16/10] bg-stone-100 dark:bg-zinc-800/80 border-b border-stone-200/80 dark:border-zinc-800 flex items-center justify-center px-6 text-center">
            <span className="font-display text-base text-stone-500 dark:text-zinc-400">
              {leak.name}
            </span>
          </div>
        ) : null}

        <div className="p-5 flex-1 flex flex-col">
          {/* Unboxed clean typographic metadata */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-zinc-400 mb-2">
            {leak.eventType && (
              <>
                <span className="font-medium text-amber-800 dark:text-amber-400">
                  {leak.eventType}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-mono-num">{formattedTime}</span>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-semibold text-stone-900 dark:text-zinc-100 leading-snug group-hover:text-amber-800 dark:group-hover:text-amber-400 transition-colors">
            {leak.name}
          </h3>

          {leak.excerpt && (
            <p className="mt-2.5 text-sm text-stone-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
              {leak.excerpt}
            </p>
          )}

          <div className="mt-auto pt-4 text-xs font-medium text-stone-700 dark:text-zinc-300 group-hover:text-amber-800 dark:group-hover:text-amber-400 transition-colors">
            {t.viewDetails}
          </div>
        </div>
      </button>

      {isAdmin && (
        <div className="px-5 py-3 border-t border-stone-200/80 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-950/40 flex items-center justify-end gap-2">
          {!confirmingDelete ? (
            <>
              <button
                type="button"
                onClick={() => onEdit(leak)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-200/70 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.editButton}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.deleteButton}</span>
              </button>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-xs text-red-700 dark:text-red-400 font-medium truncate">
                {t.confirmDeleteTitle}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className="h-8 px-2.5 rounded text-xs font-medium text-stone-600 dark:text-zinc-400 hover:bg-stone-200/70 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                >
                  {t.cancelButton}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteClick}
                  className="h-8 px-2.5 rounded text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  {t.confirmDeleteAction}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

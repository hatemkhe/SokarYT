import { useEffect, useState } from 'react';
import { Check, Copy, Pencil, Trash2, X } from 'lucide-react';
import { formatCreatedAt, formatDisplayTime, getCopy } from '../i18n.ts';
import type { Language, LeakItem } from '../types.ts';

interface LeakDetailModalProps {
  leak: LeakItem | null;
  notFound?: boolean;
  lang: Language;
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (leak: LeakItem) => void;
  onDelete: (id: string) => Promise<void>;
}

export function LeakDetailModal({
  leak,
  notFound = false,
  lang,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}: LeakDetailModalProps) {
  const t = getCopy(lang);
  const [copied, setCopied] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setCopied(false);
    setImageFailed(false);
    setConfirmingDelete(false);
  }, [leak?.id]);

  useEffect(() => {
    if (!leak && !notFound) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [leak, notFound, onClose]);

  if (!leak && !notFound) {
    return null;
  }

  const handleCopyLink = async () => {
    if (!leak) return;
    const url = `${window.location.origin}/?leak=${encodeURIComponent(leak.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleDelete = async () => {
    if (!leak) return;
    setDeleting(true);
    try {
      await onDelete(leak.id);
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-stone-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm">
          <div className="min-w-0">
            {leak ? (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 dark:text-zinc-400">
                {leak.eventType && (
                  <>
                    <span className="font-medium text-amber-800 dark:text-amber-400">
                      {leak.eventType}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono-num">
                  {formatDisplayTime(leak.scheduledTime, lang)}
                </span>
              </div>
            ) : (
              <span className="text-xs font-medium text-stone-500 dark:text-zinc-400">
                {t.brand}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeButton}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 hover:text-stone-900 dark:hover:text-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {notFound || !leak ? (
          <div className="p-8 text-center">
            <h2 className="font-display text-2xl font-bold text-stone-900 dark:text-zinc-100">
              {t.notFoundTitle}
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-zinc-400">
              {t.notFoundBody}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 inline-flex items-center justify-center h-10 px-5 rounded-md text-sm font-semibold bg-stone-900 text-white dark:bg-zinc-100 dark:text-zinc-950 cursor-pointer"
            >
              {t.closeButton}
            </button>
          </div>
        ) : (
          <div>
            {leak.imageUrl && !imageFailed && (
              <div className="w-full bg-stone-100 dark:bg-zinc-950 border-b border-stone-200 dark:border-zinc-800">
                <img
                  src={leak.imageUrl}
                  alt={leak.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImageFailed(true)}
                  className="w-full max-h-[440px] object-contain mx-auto"
                />
              </div>
            )}

            <div className="p-5 sm:p-6 space-y-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 dark:text-zinc-50 leading-tight text-balance">
                {leak.name}
              </h2>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 py-4 border-y border-stone-200 dark:border-zinc-800 text-sm">
                <div>
                  <dt className="text-xs text-stone-500 dark:text-zinc-400 mb-1">
                    {t.timeLabel}
                  </dt>
                  <dd className="font-medium font-mono-num text-stone-900 dark:text-zinc-100">
                    {formatDisplayTime(leak.scheduledTime, lang)}
                  </dd>
                </div>
                {leak.eventType && (
                  <div>
                    <dt className="text-xs text-stone-500 dark:text-zinc-400 mb-1">
                      {t.eventTypeLabel}
                    </dt>
                    <dd className="font-medium text-amber-800 dark:text-amber-400">
                      {leak.eventType}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-stone-500 dark:text-zinc-400 mb-1">
                    {t.publishedOn}
                  </dt>
                  <dd className="font-medium font-mono-num text-stone-900 dark:text-zinc-100">
                    {formatCreatedAt(leak.createdAt, lang)}
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-xs font-medium text-stone-500 dark:text-zinc-400 mb-2">
                  {t.descriptionLabel}
                </h3>
                {leak.description ? (
                  <p className="text-sm sm:text-base text-stone-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {leak.description}
                  </p>
                ) : (
                  <p className="text-sm text-stone-500 dark:text-zinc-500 italic">
                    {t.noDescription}
                  </p>
                )}
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md text-sm font-semibold bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>{copied ? t.linkCopied : t.copyLink}</span>
                </button>

                {isAdmin && (
                  <div className="flex items-center gap-2">
                    {!confirmingDelete ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(leak)}
                          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md text-xs font-medium border border-stone-200 dark:border-zinc-700 text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer whitespace-nowrap"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.editButton}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(true)}
                          className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md text-xs font-medium border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{t.deleteButton}</span>
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmingDelete(false)}
                          className="h-10 px-3 rounded-md text-xs font-medium text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          {t.cancelButton}
                        </button>
                        <button
                          type="button"
                          disabled={deleting}
                          onClick={handleDelete}
                          className="h-10 px-3.5 rounded-md text-xs font-semibold bg-red-600 text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                          {t.confirmDeleteAction}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

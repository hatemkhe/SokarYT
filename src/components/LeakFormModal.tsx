import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { getCopy } from '../i18n.ts';
import type { Language, LeakFormPayload, LeakItem } from '../types.ts';
import { compressImageFile } from '../utils/imageCompress.ts';

interface LeakFormModalProps {
  open: boolean;
  editingLeak: LeakItem | null;
  lang: Language;
  onClose: () => void;
  onSubmit: (payload: LeakFormPayload, editingId?: string) => Promise<void>;
}

function toDateInputValue(isoOrText: string | null): string {
  if (!isoOrText) return '';
  const dateOnlyMatch = isoOrText.match(/^(\d{4}-\d{2}-\d{2})$/);
  if (dateOnlyMatch) return dateOnlyMatch[1];
  const d = new Date(isoOrText);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function LeakFormModal({
  open,
  editingLeak,
  lang,
  onClose,
  onSubmit,
}: LeakFormModalProps) {
  const t = getCopy(lang);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [timeMode, setTimeMode] = useState<'unspecified' | 'specify'>('unspecified');
  const [scheduledTime, setScheduledTime] = useState('');
  const [eventType, setEventType] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingLeak) {
      setName(editingLeak.name);
      setDescription(editingLeak.description ?? '');
      setImageUrl(editingLeak.imageUrl);
      if (editingLeak.scheduledTime) {
        setTimeMode('specify');
        setScheduledTime(toDateInputValue(editingLeak.scheduledTime) || editingLeak.scheduledTime);
      } else {
        setTimeMode('unspecified');
        setScheduledTime('');
      }
      setEventType(editingLeak.eventType ?? '');
    } else {
      setName('');
      setDescription('');
      setImageUrl(null);
      setTimeMode('unspecified');
      setScheduledTime('');
      setEventType('');
    }
  }, [open, editingLeak]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file);
      setImageUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(t.itemNameRequired);
      return;
    }

    let finalTime: string | null = null;
    if (timeMode === 'specify' && scheduledTime.trim()) {
      finalTime = scheduledTime.trim();
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(
        {
          name: trimmedName,
          description: description.trim() ? description.trim() : null,
          imageUrl: imageUrl || null,
          scheduledTime: finalTime,
          eventType: eventType.trim() ? eventType.trim() : null,
        },
        editingLeak?.id
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save item.');
    } finally {
      setSubmitting(false);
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
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 sm:px-6 py-4 border-b border-stone-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/95 backdrop-blur-sm">
          <h2 className="font-display text-xl font-bold">
            {editingLeak ? t.editModalTitle : t.createModalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeButton}
            className="inline-flex items-center justify-center w-9 h-9 rounded-md text-stone-500 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {/* Image Upload (Optional) */}
          <div>
            <label className="block text-sm font-medium text-stone-800 dark:text-zinc-200 mb-2">
              {t.imageLabel}
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />

            {imageUrl ? (
              <div className="space-y-2.5">
                <div className="relative rounded-lg overflow-hidden border border-stone-200 dark:border-zinc-800 bg-stone-100 dark:bg-zinc-950">
                  <img
                    src={imageUrl}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-56 object-contain"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.uploadImageButton}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{t.removeImageButton}</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center gap-2 py-6 px-4 rounded-lg border border-dashed border-stone-300 dark:border-zinc-700 hover:border-amber-700 dark:hover:border-amber-500 bg-stone-50 dark:bg-zinc-950/50 text-stone-600 dark:text-zinc-400 transition-colors cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" aria-hidden="true" />
                <span className="text-sm font-medium text-stone-800 dark:text-zinc-200">
                  {t.uploadImageButton}
                </span>
                <span className="text-xs text-stone-500 dark:text-zinc-500">
                  {t.imageHint}
                </span>
              </button>
            )}
          </div>

          {/* Item Name (Required) */}
          <div>
            <label htmlFor="leak-name" className="block text-sm font-medium text-stone-800 dark:text-zinc-200 mb-1.5">
              {t.itemNameLabel} <span className="text-red-600 dark:text-red-400">*</span>
            </label>
            <input
              id="leak-name"
              type="text"
              required
              maxLength={160}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400"
            />
          </div>

          {/* Description (Optional) */}
          <div>
            <label htmlFor="leak-description" className="block text-sm font-medium text-stone-800 dark:text-zinc-200 mb-1.5">
              {t.descriptionOptionalLabel}
            </label>
            <textarea
              id="leak-description"
              rows={4}
              maxLength={4000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400 resize-y"
            />
          </div>

          {/* Time (Specify or Unspecified) */}
          <div>
            <span className="block text-sm font-medium text-stone-800 dark:text-zinc-200 mb-2">
              {t.timeSectionLabel}
            </span>
            <div className="inline-flex p-1 rounded-lg bg-stone-100 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 mb-2.5">
              <button
                type="button"
                onClick={() => setTimeMode('unspecified')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  timeMode === 'unspecified'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                }`}
              >
                {t.timeUnspecifiedOption}
              </button>
              <button
                type="button"
                onClick={() => setTimeMode('specify')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  timeMode === 'specify'
                    ? 'bg-white dark:bg-zinc-900 text-stone-900 dark:text-zinc-100 shadow-xs'
                    : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-200'
                }`}
              >
                {t.timeSpecifyOption}
              </button>
            </div>

            {timeMode === 'specify' && (
              <input
                type="date"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                aria-label={t.timeSectionLabel}
                className="w-full h-11 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-mono-num text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400"
              />
            )}
          </div>

          {/* Event Type (Optional free-text) */}
          <div>
            <label htmlFor="leak-event-type" className="block text-sm font-medium text-stone-800 dark:text-zinc-200 mb-1.5">
              {t.eventTypeOptionalLabel}
            </label>
            <input
              id="leak-event-type"
              type="text"
              maxLength={80}
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600 dark:focus:ring-amber-400"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 dark:text-red-400 font-medium" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-stone-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-md text-sm font-medium text-stone-700 dark:text-zinc-300 hover:bg-stone-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {t.cancelButton}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 rounded-md text-sm font-semibold bg-amber-700 text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting
                ? t.savingButton
                : editingLeak
                ? t.saveChangesButton
                : t.publishButton}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

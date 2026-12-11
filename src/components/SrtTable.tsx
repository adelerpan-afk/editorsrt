import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Clock,
  Merge,
  Minus,
  Plus,
  Scissors,
  Trash2,
  Wrench,
} from 'lucide-react';
import type { AnalyzedCue, SplitTextMode } from '../types/srt';
import { formatDurationCompact, normalizeTimestamp } from '../utils/srt';

interface AutoResizeTextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  value: string;
  inputRef?: (el: HTMLTextAreaElement | null) => void;
}

const AutoResizeTextarea: React.FC<AutoResizeTextareaProps> = ({
  value,
  className = '',
  onChange,
  inputRef,
  ...rest
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);

  const setRefs = useCallback(
    (el: HTMLTextAreaElement | null) => {
      ref.current = el;
      inputRef?.(el);
    },
    [inputRef]
  );

  const adjustHeight = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    // Add 2px for 1px top+bottom border under border-box sizing so all text lines stay visible
    el.style.height = `${el.scrollHeight + 2}px`;
  }, []);

  useLayoutEffect(() => {
    adjustHeight();
  }, [value, adjustHeight]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      adjustHeight();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [adjustHeight]);

  return (
    <textarea
      ref={setRefs}
      rows={1}
      value={value}
      onChange={(e) => {
        onChange?.(e);
        adjustHeight();
      }}
      className={`${className} overflow-hidden resize-none`}
      {...rest}
    />
  );
};

interface SrtTableProps {
  cues: AnalyzedCue[];
  totalCount: number;
  hasActiveFilter: boolean;
  splitTextMode: SplitTextMode;
  onResetFilters: () => void;
  onUpdateCue: (
    id: string,
    patch: Partial<{ startTime: string; endTime: string; text: string }>
  ) => void;
  onNudgeCueTime: (
    id: string,
    field: 'startTime' | 'endTime',
    deltaMs: number
  ) => void;
  onOpenRowTimeModal: (id: string) => void;
  onFixRowFormat: (id: string) => void;
  onInsertAfter: (id: string) => void;
  onSplitCue: (id: string, cursorPos?: number, forceDialog?: boolean) => void;
  onMergeNext: (id: string, isLast: boolean) => void;
  onDeleteCue: (id: string) => void;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}

export const SrtTable: React.FC<SrtTableProps> = ({
  cues,
  totalCount,
  hasActiveFilter,
  splitTextMode,
  onResetFilters,
  onUpdateCue,
  onNudgeCueTime,
  onOpenRowTimeModal,
  onFixRowFormat,
  onInsertAfter,
  onSplitCue,
  onMergeNext,
  onDeleteCue,
}) => {
  const isMobile = useIsMobileViewport();
  const cursorPositionsRef = useRef<Record<string, number>>({});
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const recordCursorPos = (id: string, target: HTMLTextAreaElement) => {
    cursorPositionsRef.current[id] = target.selectionStart ?? 0;
  };

  const getEffectiveCursorPos = (id: string): number | undefined => {
    const el = textareaRefs.current[id];
    if (el && typeof el.selectionStart === 'number') {
      return el.selectionStart;
    }
    return cursorPositionsRef.current[id];
  };

  const splitButtonTitle =
    splitTextMode === 'cursor'
      ? 'Pecah di posisi kursor (atau Shift+Klik untuk dialog pilih titik potong)'
      : splitTextMode === 'punctuation'
        ? 'Pecah di tanda baca / baris baru (Shift+Klik untuk dialog)'
        : splitTextMode === 'manual'
          ? 'Buka dialog pecah baris manual'
          : 'Pecah di tengah teks (Shift+Klik untuk dialog)';

  const handleSubtitleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>,
    id: string
  ) => {
    if (
      e.key === 'Enter' &&
      (e.altKey || ((e.ctrlKey || e.metaKey) && e.shiftKey))
    ) {
      e.preventDefault();
      const pos = e.currentTarget.selectionStart ?? 0;
      cursorPositionsRef.current[id] = pos;
      onSplitCue(id, pos, false);
    }
  };

  const handleTimeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    id: string,
    field: 'startTime' | 'endTime'
  ) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onNudgeCueTime(id, field, e.shiftKey ? 1000 : 100);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onNudgeCueTime(id, field, e.shiftKey ? -1000 : -100);
    }
  };

  if (cues.length === 0 && totalCount > 0 && hasActiveFilter) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <p className="text-sm font-medium text-slate-900">
          Tidak ada baris subtitle yang cocok dengan pencarian atau filter.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Coba ubah kata kunci pencarian atau tampilkan semua baris.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="cursor-pointer mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
        >
          Tampilkan Semua Baris
        </button>
      </div>
    );
  }

  if (isMobile) {
    return (
      <div data-testid="srt-mobile-list" className="space-y-3">
        {cues.map((cue, visibleIdx) => {
          const hasRangeError = cue.issues.some((i) => i.type === 'range');
          const canAutoFixFormat =
            normalizeTimestamp(cue.startTime) !== cue.startTime ||
            normalizeTimestamp(cue.endTime) !== cue.endTime;
          const isLastInVisible = visibleIdx === cues.length - 1;

          return (
            <article
              key={cue.id}
              data-testid="srt-row"
              className={`rounded-xl border p-3.5 ${
                cue.hasError
                  ? 'border-red-200 bg-red-50/40'
                  : cue.hasWarning
                    ? 'border-amber-200 bg-amber-50/30'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-slate-900">#{cue.index}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={
                      cue.durationMs !== null && cue.durationMs <= 0
                        ? 'font-medium text-red-700'
                        : 'text-slate-600'
                    }
                  >
                    {formatDurationCompact(cue.durationMs)}
                  </span>
                  {cue.cps !== null && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-slate-500">
                        {cue.cps.toFixed(0)} kar/dtk
                      </span>
                    </>
                  )}
                </div>

                {cue.issues.length === 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Valid
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-medium ${
                      cue.hasError ? 'text-red-700' : 'text-amber-700'
                    }`}
                  >
                    {cue.hasError ? (
                      <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {cue.hasError ? 'Perlu perbaikan' : 'Peringatan'}
                  </span>
                )}
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor={`m-start-${cue.id}`}
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Mulai
                  </label>
                  <input
                    id={`m-start-${cue.id}`}
                    type="text"
                    value={cue.startTime}
                    onChange={(e) =>
                      onUpdateCue(cue.id, { startTime: e.target.value })
                    }
                    onKeyDown={(e) => handleTimeKeyDown(e, cue.id, 'startTime')}
                    aria-label={`Waktu mulai baris ${cue.index}`}
                    spellCheck={false}
                    className={`mt-1 w-full rounded-md border px-2.5 py-2 font-mono text-xs tabular-nums focus:outline-none ${
                      !cue.isStrictStart
                        ? 'border-red-400 bg-white text-red-800 focus:border-red-600'
                        : 'border-slate-200 bg-white text-slate-800 focus:border-blue-600'
                    }`}
                  />
                  <div className="mt-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onNudgeCueTime(cue.id, 'startTime', -100)}
                      aria-label={`Kurangi waktu mulai baris ${cue.index} sebesar 100 ms`}
                      className="flex-1 rounded border border-slate-200 bg-slate-50 py-1 font-mono text-[11px] tabular-nums text-slate-700 hover:bg-slate-100"
                    >
                      -0.1s
                    </button>
                    <button
                      type="button"
                      onClick={() => onNudgeCueTime(cue.id, 'startTime', 100)}
                      aria-label={`Tambah waktu mulai baris ${cue.index} sebesar 100 ms`}
                      className="flex-1 rounded border border-slate-200 bg-slate-50 py-1 font-mono text-[11px] tabular-nums text-slate-700 hover:bg-slate-100"
                    >
                      +0.1s
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`m-end-${cue.id}`}
                    className="block text-[11px] font-medium text-slate-500"
                  >
                    Selesai
                  </label>
                  <input
                    id={`m-end-${cue.id}`}
                    type="text"
                    value={cue.endTime}
                    onChange={(e) =>
                      onUpdateCue(cue.id, { endTime: e.target.value })
                    }
                    onKeyDown={(e) => handleTimeKeyDown(e, cue.id, 'endTime')}
                    aria-label={`Waktu selesai baris ${cue.index}`}
                    spellCheck={false}
                    className={`mt-1 w-full rounded-md border px-2.5 py-2 font-mono text-xs tabular-nums focus:outline-none ${
                      !cue.isStrictEnd || hasRangeError
                        ? 'border-red-400 bg-white text-red-800 focus:border-red-600'
                        : 'border-slate-200 bg-white text-slate-800 focus:border-blue-600'
                    }`}
                  />
                  <div className="mt-1.5 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onNudgeCueTime(cue.id, 'endTime', -100)}
                      aria-label={`Kurangi waktu selesai baris ${cue.index} sebesar 100 ms`}
                      className="flex-1 rounded border border-slate-200 bg-slate-50 py-1 font-mono text-[11px] tabular-nums text-slate-700 hover:bg-slate-100"
                    >
                      -0.1s
                    </button>
                    <button
                      type="button"
                      onClick={() => onNudgeCueTime(cue.id, 'endTime', 100)}
                      aria-label={`Tambah waktu selesai baris ${cue.index} sebesar 100 ms`}
                      className="flex-1 rounded border border-slate-200 bg-slate-50 py-1 font-mono text-[11px] tabular-nums text-slate-700 hover:bg-slate-100"
                    >
                      +0.1s
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-2.5">
                <label
                  htmlFor={`m-text-${cue.id}`}
                  className="block text-[11px] font-medium text-slate-500"
                >
                  Teks Subtitle
                </label>
                <AutoResizeTextarea
                  id={`m-text-${cue.id}`}
                  value={cue.text}
                  inputRef={(el) => {
                    textareaRefs.current[cue.id] = el;
                  }}
                  onChange={(e) => {
                    recordCursorPos(cue.id, e.currentTarget);
                    onUpdateCue(cue.id, { text: e.target.value });
                  }}
                  onClick={(e) => recordCursorPos(cue.id, e.currentTarget)}
                  onKeyUp={(e) => recordCursorPos(cue.id, e.currentTarget)}
                  onSelect={(e) => recordCursorPos(cue.id, e.currentTarget)}
                  onBlur={(e) => recordCursorPos(cue.id, e.currentTarget)}
                  onKeyDown={(e) => handleSubtitleKeyDown(e, cue.id)}
                  aria-label={`Teks subtitle baris ${cue.index}`}
                  placeholder="Ketik teks subtitle..."
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {cue.issues.length > 0 && (
                <div className="mt-2 space-y-1 text-xs">
                  {cue.issues.map((issue, idx) => (
                    <p
                      key={`${issue.type}-${idx}`}
                      className={
                        issue.severity === 'error'
                          ? 'font-medium text-red-700'
                          : 'text-amber-700'
                      }
                    >
                      {issue.message}
                    </p>
                  ))}
                  {canAutoFixFormat && (
                    <button
                      type="button"
                      onClick={() => onFixRowFormat(cue.id)}
                      aria-label={`Normalkan format baris ${cue.index}`}
                      className="cursor-pointer mt-1 inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                    >
                      <Wrench className="h-3 w-3" aria-hidden="true" />
                      Normalkan format
                    </button>
                  )}
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                <button
                  type="button"
                  onClick={() => onOpenRowTimeModal(cue.id)}
                  aria-label={`Atur waktu baris ${cue.index}`}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Clock className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                  Atur Waktu
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onInsertAfter(cue.id)}
                    aria-label={`Tambah baris setelah baris ${cue.index}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) =>
                      onSplitCue(
                        cue.id,
                        getEffectiveCursorPos(cue.id),
                        e.shiftKey
                      )
                    }
                    aria-label={`Pecah baris ${cue.index}`}
                    title={splitButtonTitle}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
                  >
                    <Scissors className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onMergeNext(cue.id, isLastInVisible)}
                    disabled={isLastInVisible}
                    aria-label={`Gabung baris ${cue.index} dengan berikutnya`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                  >
                    <Merge className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCue(cue.id)}
                    aria-label={`Hapus baris ${cue.index}`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="overflow-x-auto">
        <table
          data-testid="srt-table"
          className="w-full min-w-[1060px] border-collapse text-left text-sm"
        >
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-semibold text-slate-600">
              <th scope="col" className="w-12 px-3 py-3 text-right font-mono">
                No
              </th>
              <th scope="col" className="w-48 min-w-[184px] px-3 py-3">
                Mulai
              </th>
              <th scope="col" className="w-48 min-w-[184px] px-3 py-3">
                Selesai
              </th>
              <th scope="col" className="w-24 px-3 py-3 text-right">
                Durasi
              </th>
              <th scope="col" className="min-w-[280px] px-3 py-3">
                Teks Subtitle
              </th>
              <th scope="col" className="w-52 px-3 py-3">
                Status
              </th>
              <th scope="col" className="w-44 px-3 py-3 text-right">
                Aksi
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {cues.map((cue, visibleIdx) => {
              const hasRangeError = cue.issues.some((i) => i.type === 'range');
              const canAutoFixFormat =
                normalizeTimestamp(cue.startTime) !== cue.startTime ||
                normalizeTimestamp(cue.endTime) !== cue.endTime;
              const isLastInVisible = visibleIdx === cues.length - 1;

              return (
                <tr
                  key={cue.id}
                  data-testid="srt-row"
                  className={`align-top transition-colors ${
                    cue.hasError
                      ? 'bg-red-50/35 hover:bg-red-50/60'
                      : cue.hasWarning
                        ? 'bg-amber-50/25 hover:bg-amber-50/50'
                        : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="px-3 py-2.5 text-right font-mono text-xs font-medium tabular-nums text-slate-500">
                    <span className="inline-block pt-2">{cue.index}</span>
                  </td>

                  <td className="min-w-[184px] px-2 py-2.5">
                    <div
                      className={`flex items-center overflow-hidden rounded-md border bg-white transition-colors focus-within:border-blue-600 ${
                        !cue.isStrictStart
                          ? 'border-red-400 focus-within:border-red-600'
                          : 'border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onNudgeCueTime(cue.id, 'startTime', -100)}
                        aria-label={`Kurangi waktu mulai baris ${cue.index} sebesar 100 ms`}
                        title="Kurangi 100 ms"
                        className="cursor-pointer inline-flex h-8 w-7 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <input
                        type="text"
                        value={cue.startTime}
                        onChange={(e) =>
                          onUpdateCue(cue.id, { startTime: e.target.value })
                        }
                        onKeyDown={(e) => handleTimeKeyDown(e, cue.id, 'startTime')}
                        aria-label={`Waktu mulai baris ${cue.index}`}
                        title="Ketik langsung atau tekan Atas/Bawah untuk ±100 ms"
                        spellCheck={false}
                        className={`min-w-0 flex-1 bg-transparent px-2 py-1.5 text-center font-mono text-xs tabular-nums focus:outline-none ${
                          !cue.isStrictStart ? 'text-red-800' : 'text-slate-800'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onNudgeCueTime(cue.id, 'startTime', 100)}
                        aria-label={`Tambah waktu mulai baris ${cue.index} sebesar 100 ms`}
                        title="Tambah 100 ms"
                        className="cursor-pointer inline-flex h-8 w-7 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </td>

                  <td className="min-w-[184px] px-2 py-2.5">
                    <div
                      className={`flex items-center overflow-hidden rounded-md border bg-white transition-colors focus-within:border-blue-600 ${
                        !cue.isStrictEnd || hasRangeError
                          ? 'border-red-400 focus-within:border-red-600'
                          : 'border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onNudgeCueTime(cue.id, 'endTime', -100)}
                        aria-label={`Kurangi waktu selesai baris ${cue.index} sebesar 100 ms`}
                        title="Kurangi 100 ms"
                        className="cursor-pointer inline-flex h-8 w-7 shrink-0 items-center justify-center border-r border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Minus className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <input
                        type="text"
                        value={cue.endTime}
                        onChange={(e) =>
                          onUpdateCue(cue.id, { endTime: e.target.value })
                        }
                        onKeyDown={(e) => handleTimeKeyDown(e, cue.id, 'endTime')}
                        aria-label={`Waktu selesai baris ${cue.index}`}
                        title="Ketik langsung atau tekan Atas/Bawah untuk ±100 ms"
                        spellCheck={false}
                        className={`min-w-0 flex-1 bg-transparent px-2 py-1.5 text-center font-mono text-xs tabular-nums focus:outline-none ${
                          !cue.isStrictEnd || hasRangeError
                            ? 'text-red-800'
                            : 'text-slate-800'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => onNudgeCueTime(cue.id, 'endTime', 100)}
                        aria-label={`Tambah waktu selesai baris ${cue.index} sebesar 100 ms`}
                        title="Tambah 100 ms"
                        className="cursor-pointer inline-flex h-8 w-7 shrink-0 items-center justify-center border-l border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums">
                    <div
                      className={`pt-1.5 font-medium ${
                        cue.durationMs !== null && cue.durationMs <= 0
                          ? 'text-red-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatDurationCompact(cue.durationMs)}
                    </div>
                    {cue.cps !== null && (
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {cue.cps.toFixed(0)} kar/dtk
                      </div>
                    )}
                  </td>

                  <td className="px-2 py-2.5">
                    <AutoResizeTextarea
                      value={cue.text}
                      inputRef={(el) => {
                        textareaRefs.current[cue.id] = el;
                      }}
                      onChange={(e) => {
                        recordCursorPos(cue.id, e.currentTarget);
                        onUpdateCue(cue.id, { text: e.target.value });
                      }}
                      onClick={(e) => recordCursorPos(cue.id, e.currentTarget)}
                      onKeyUp={(e) => recordCursorPos(cue.id, e.currentTarget)}
                      onSelect={(e) => recordCursorPos(cue.id, e.currentTarget)}
                      onBlur={(e) => recordCursorPos(cue.id, e.currentTarget)}
                      onKeyDown={(e) => handleSubtitleKeyDown(e, cue.id)}
                      aria-label={`Teks subtitle baris ${cue.index}`}
                      placeholder="Ketik teks subtitle..."
                      title="Tinggi otomatis mengikuti teks. Tekan Alt+Enter untuk memecah tepat di kursor."
                      className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:outline-none"
                    />
                  </td>

                  <td className="px-3 py-2.5 text-xs">
                    {cue.issues.length === 0 ? (
                      <div className="inline-flex items-center gap-1.5 pt-1.5 font-medium text-emerald-700">
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Valid</span>
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-1">
                        {cue.issues.map((issue, idx) => (
                          <div
                            key={`${issue.type}-${idx}`}
                            className={`flex items-start gap-1.5 leading-snug ${
                              issue.severity === 'error'
                                ? 'font-medium text-red-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {issue.severity === 'error' ? (
                              <AlertCircle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            ) : (
                              <AlertTriangle
                                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            <span>{issue.message}</span>
                          </div>
                        ))}
                        {canAutoFixFormat && (
                          <button
                            type="button"
                            onClick={() => onFixRowFormat(cue.id)}
                            aria-label={`Normalkan format baris ${cue.index}`}
                            className="cursor-pointer inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Wrench className="h-3 w-3" aria-hidden="true" />
                            Normalkan format
                          </button>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center justify-end gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onOpenRowTimeModal(cue.id)}
                        aria-label={`Atur waktu baris ${cue.index}`}
                        title="Atur waktu detail (Jam/Menit/Detik/Durasi)"
                        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-700"
                      >
                        <Clock className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertAfter(cue.id)}
                        aria-label={`Tambah baris setelah baris ${cue.index}`}
                        title="Tambah baris di bawah"
                        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) =>
                          onSplitCue(
                            cue.id,
                            getEffectiveCursorPos(cue.id),
                            e.shiftKey
                          )
                        }
                        aria-label={`Pecah baris ${cue.index}`}
                        title={splitButtonTitle}
                        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <Scissors className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onMergeNext(cue.id, isLastInVisible)}
                        disabled={isLastInVisible}
                        aria-label={`Gabung baris ${cue.index} dengan berikutnya`}
                        title="Gabung dengan baris berikutnya"
                        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Merge className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCue(cue.id)}
                        aria-label={`Hapus baris ${cue.index}`}
                        title="Hapus baris"
                        className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

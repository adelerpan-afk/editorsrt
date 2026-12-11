import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Scissors, X } from 'lucide-react';
import type { SplitSettings, SplitTimingMode, SrtCue } from '../types/srt';
import {
  calculateSplitTimestamps,
  formatDurationCompact,
  parseLenientTimestampToMs,
  splitTextAtMidpoint,
  splitTextAtPosition,
  splitTextByPunctuation,
} from '../utils/srt';

interface SplitCueModalProps {
  cue: SrtCue | null;
  initialCursorPos: number | null;
  settings: SplitSettings;
  onClose: () => void;
  onConfirmSplit: (
    cueId: string,
    cursorPos: number,
    timingMode: SplitTimingMode,
    gapMs: number
  ) => void;
}

interface WordSegment {
  word: string;
  startIdx: number;
  endIdx: number;
}

function tokenizeWords(text: string): WordSegment[] {
  const segments: WordSegment[] = [];
  const regex = /\S+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    segments.push({
      word: match[0],
      startIdx: match.index,
      endIdx: match.index + match[0].length,
    });
  }
  return segments;
}

export const SplitCueModal: React.FC<SplitCueModalProps> = ({
  cue,
  initialCursorPos,
  settings,
  onClose,
  onConfirmSplit,
}) => {
  const [splitPos, setSplitPos] = useState(0);
  const [timingMode, setTimingMode] = useState<SplitTimingMode>(
    settings.timingMode
  );
  const [gapMs, setGapMs] = useState<number>(settings.gapMs);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!cue) return;
    setTimingMode(settings.timingMode);
    setGapMs(settings.gapMs);

    const text = cue.text;
    let defaultPos = Math.floor(text.length / 2);
    if (
      initialCursorPos !== null &&
      initialCursorPos > 0 &&
      initialCursorPos < text.length
    ) {
      defaultPos = initialCursorPos;
    } else {
      const mid = splitTextAtMidpoint(text);
      if (mid.firstText.length > 0 && mid.firstText.length < text.length) {
        defaultPos = mid.firstText.length;
      }
    }
    setSplitPos(defaultPos);

    window.setTimeout(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(defaultPos, defaultPos);
      }
    }, 30);
  }, [cue, initialCursorPos, settings.gapMs, settings.timingMode]);

  const wordSegments = useMemo(
    () => (cue ? tokenizeWords(cue.text) : []),
    [cue]
  );

  if (!cue) return null;

  const { firstText, secondText } = splitTextAtPosition(cue.text, splitPos);
  const { firstEnd, secondStart } = calculateSplitTimestamps(
    cue.startTime,
    cue.endTime,
    firstText,
    secondText,
    timingMode,
    gapMs
  );

  const startMs = parseLenientTimestampToMs(cue.startTime);
  const firstEndMs = parseLenientTimestampToMs(firstEnd);
  const secondStartMs = parseLenientTimestampToMs(secondStart);
  const endMs = parseLenientTimestampToMs(cue.endTime);

  const firstDurMs =
    startMs !== null && firstEndMs !== null ? firstEndMs - startMs : null;
  const secondDurMs =
    secondStartMs !== null && endMs !== null ? endMs - secondStartMs : null;

  const canSplit = firstText.length > 0 && secondText.length > 0;

  const syncCursorFromTextarea = () => {
    const el = textareaRef.current;
    if (!el) return;
    const pos = el.selectionStart ?? 0;
    setSplitPos(pos);
  };

  const selectPresetPos = (mode: 'midpoint' | 'punctuation') => {
    const res =
      mode === 'punctuation'
        ? splitTextByPunctuation(cue.text)
        : splitTextAtMidpoint(cue.text);
    const nextPos = Math.max(
      0,
      Math.min(cue.text.length, res.firstText.length)
    );
    setSplitPos(nextPos);
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSplit) return;
    onConfirmSplit(cue.id, splitPos, timingMode, gapMs);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="split-cue-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="split-cue-modal-title"
              className="flex items-center gap-2 text-lg font-bold text-slate-900"
            >
              <Scissors className="h-5 w-5 text-blue-600" aria-hidden="true" />
              Pecah Baris #{cue.index} Menjadi 2 Baris
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Klik di dalam kotak teks untuk memindahkan kursor, atau klik tombol potong antar kata.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog pecah baris"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Interactive Cursor Textbox */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="split-cursor-textarea"
                className="text-xs font-semibold text-slate-800"
              >
                Letakkan Kursor di Titik Potong (Posisi karakter: {splitPos}/{cue.text.length})
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => selectPresetPos('midpoint')}
                  className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Tengah Teks
                </button>
                <button
                  type="button"
                  onClick={() => selectPresetPos('punctuation')}
                  className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  Tanda Baca / Baris
                </button>
              </div>
            </div>

            <textarea
              ref={textareaRef}
              id="split-cursor-textarea"
              readOnly
              value={cue.text}
              rows={Math.max(2, cue.text.split('\n').length + 1)}
              onClick={syncCursorFromTextarea}
              onKeyUp={syncCursorFromTextarea}
              onSelect={syncCursorFromTextarea}
              className="mt-2 w-full cursor-text resize-none rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Clickable word boundaries */}
          {wordSegments.length > 1 && (
            <div>
              <span className="block text-xs font-semibold text-slate-800">
                Atau Klik Celah Antar Kata
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                {wordSegments.map((seg, idx) => {
                  const isLast = idx === wordSegments.length - 1;
                  const boundaryPos = seg.endIdx;
                  const isActiveCut =
                    splitPos >= seg.endIdx &&
                    (isLast || splitPos <= wordSegments[idx + 1].startIdx);

                  return (
                    <React.Fragment key={`${seg.startIdx}-${seg.word}`}>
                      <span className="text-sm text-slate-800">{seg.word}</span>
                      {!isLast && (
                        <button
                          type="button"
                          onClick={() => {
                            setSplitPos(boundaryPos);
                            const el = textareaRef.current;
                            if (el) {
                              el.focus();
                              el.setSelectionRange(boundaryPos, boundaryPos);
                            }
                          }}
                          aria-label={`Potong setelah kata ${seg.word}`}
                          title={`Potong setelah "${seg.word}"`}
                          className={`cursor-pointer inline-flex h-6 items-center justify-center rounded border px-1.5 text-[11px] transition-colors ${
                            isActiveCut
                              ? 'border-blue-600 bg-blue-600 font-semibold text-white'
                              : 'border-slate-200 bg-white text-slate-400 hover:border-blue-400 hover:text-blue-600'
                          }`}
                        >
                          <Scissors className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          )}

          {/* Timing Mode & Gap */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-800">Waktu:</span>
              <button
                type="button"
                aria-pressed={timingMode === 'proportional'}
                onClick={() => setTimingMode('proportional')}
                className={`cursor-pointer rounded border px-2.5 py-1 font-medium transition-colors ${
                  timingMode === 'proportional'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Proporsional Teks
              </button>
              <button
                type="button"
                aria-pressed={timingMode === 'equal'}
                onClick={() => setTimingMode('equal')}
                className={`cursor-pointer rounded border px-2.5 py-1 font-medium transition-colors ${
                  timingMode === 'equal'
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bagi Rata (50:50)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="modal-split-gap" className="font-semibold text-slate-800">
                Jeda (ms):
              </label>
              <input
                id="modal-split-gap"
                type="number"
                min={0}
                max={1000}
                step={1}
                value={gapMs}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value || '0', 10);
                  setGapMs(Number.isNaN(val) ? 0 : Math.max(0, Math.min(1000, val)));
                }}
                className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          {/* 2-Row Result Preview */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Hasil Baris #{cue.index}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {formatDurationCompact(firstDurMs)}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                {cue.startTime} --&gt; {firstEnd}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-900">
                {firstText || (
                  <span className="italic text-red-600">(Bagian pertama kosong)</span>
                )}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900">
                  Hasil Baris #{cue.index + 1}
                </span>
                <span className="font-mono tabular-nums text-slate-600">
                  {formatDurationCompact(secondDurMs)}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                {secondStart} --&gt; {cue.endTime}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-900">
                {secondText || (
                  <span className="italic text-red-600">(Bagian kedua kosong)</span>
                )}
              </p>
            </div>
          </div>

          {!canSplit && (
            <p className="text-xs font-medium text-red-700">
              Letakkan titik potong di tengah teks agar kedua baris hasil tetap berisi teks.
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!canSplit}
              className="cursor-pointer rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Pecah Menjadi 2 Baris
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

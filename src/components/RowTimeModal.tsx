import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, X } from 'lucide-react';
import type { SrtCue } from '../types/srt';
import {
  composeTimestamp,
  decomposeTimestamp,
  formatDurationCompact,
  formatMsToTimestamp,
  parseLenientTimestampToMs,
  type TimestampParts,
} from '../utils/srt';

interface RowTimeModalProps {
  cue: SrtCue | null;
  prevCue: SrtCue | null;
  nextCue: SrtCue | null;
  onClose: () => void;
  onSave: (id: string, startTime: string, endTime: string) => void;
}

const DEFAULT_PARTS: TimestampParts = { hours: 0, minutes: 0, seconds: 0, ms: 0 };

function toPartsOrDefault(raw: string): TimestampParts {
  return decomposeTimestamp(raw) ?? DEFAULT_PARTS;
}

export const RowTimeModal: React.FC<RowTimeModalProps> = ({
  cue,
  prevCue,
  nextCue,
  onClose,
  onSave,
}) => {
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [durationInput, setDurationInput] = useState('');

  useEffect(() => {
    if (!cue) return;
    const sMs = parseLenientTimestampToMs(cue.startTime);
    const eMs = parseLenientTimestampToMs(cue.endTime);
    setStartTime(sMs !== null ? formatMsToTimestamp(sMs) : cue.startTime);
    setEndTime(eMs !== null ? formatMsToTimestamp(eMs) : cue.endTime);
    if (sMs !== null && eMs !== null && eMs > sMs) {
      setDurationInput(((eMs - sMs) / 1000).toFixed(2));
    } else {
      setDurationInput('2.00');
    }
  }, [cue]);

  if (!cue) return null;

  const startParts = toPartsOrDefault(startTime);
  const endParts = toPartsOrDefault(endTime);
  const startMs = parseLenientTimestampToMs(startTime);
  const endMs = parseLenientTimestampToMs(endTime);
  const durationMs = startMs !== null && endMs !== null ? endMs - startMs : null;
  const charCount = cue.text.replace(/\n/g, '').length;
  const cps =
    durationMs !== null && durationMs > 0 ? charCount / (durationMs / 1000) : null;
  const prevEndMs = prevCue ? parseLenientTimestampToMs(prevCue.endTime) : null;
  const nextStartMs = nextCue ? parseLenientTimestampToMs(nextCue.startTime) : null;
  const isValidRange = durationMs !== null && durationMs > 0;

  const updatePart = (
    target: 'start' | 'end',
    key: keyof TimestampParts,
    rawVal: string
  ) => {
    const num = Number.parseInt(rawVal || '0', 10);
    const safeNum = Number.isNaN(num) ? 0 : num;
    const current = target === 'start' ? startParts : endParts;
    const nextFormatted = composeTimestamp({ ...current, [key]: safeNum });
    if (target === 'start') {
      setStartTime(nextFormatted);
    } else {
      setEndTime(nextFormatted);
    }
  };

  const nudgeField = (target: 'start' | 'end', deltaMs: number) => {
    const base = target === 'start' ? (startMs ?? 0) : (endMs ?? 0);
    const nextFormatted = formatMsToTimestamp(Math.max(0, base + deltaMs));
    if (target === 'start') {
      setStartTime(nextFormatted);
    } else {
      setEndTime(nextFormatted);
    }
  };

  const shiftBoth = (deltaMs: number) => {
    if (startMs === null || endMs === null) return;
    setStartTime(formatMsToTimestamp(Math.max(0, startMs + deltaMs)));
    setEndTime(formatMsToTimestamp(Math.max(0, endMs + deltaMs)));
  };

  const applyDurationSeconds = (sec: number) => {
    const baseStart = startMs ?? 0;
    const targetMs = Math.max(100, Math.round(sec * 1000));
    setStartTime(formatMsToTimestamp(baseStart));
    setEndTime(formatMsToTimestamp(baseStart + targetMs));
    setDurationInput((targetMs / 1000).toFixed(2));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(cue.id, startTime, endTime);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="row-time-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="row-time-modal-title"
              className="flex items-center gap-2 text-lg font-bold text-slate-900"
            >
              <Clock className="h-5 w-5 text-blue-600" aria-hidden="true" />
              Atur Waktu Baris #{cue.index}
            </h2>
            <p className="mt-1 line-clamp-2 text-xs text-slate-600">
              {cue.text.trim() || '(Teks subtitle kosong)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog atur waktu baris"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Start Time */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Waktu Mulai
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                {startTime}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
              {(
                [
                  { key: 'hours', label: 'Jam', max: 99 },
                  { key: 'minutes', label: 'Menit', max: 59 },
                  { key: 'seconds', label: 'Detik', max: 59 },
                  { key: 'ms', label: 'Milidetik', max: 999 },
                ] as const
              ).map(({ key, label, max }) => (
                <div key={`start-${key}`}>
                  <label
                    htmlFor={`modal-start-${key}`}
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    {label}
                  </label>
                  <input
                    id={`modal-start-${key}`}
                    type="number"
                    min={0}
                    max={max}
                    value={startParts[key]}
                    onChange={(e) => updatePart('start', key, e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {[-500, -100, 100, 500].map((delta) => (
                <button
                  key={`start-nudge-${delta}`}
                  type="button"
                  onClick={() => nudgeField('start', delta)}
                  className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tabular-nums text-slate-700 transition-colors hover:bg-slate-100"
                >
                  {delta > 0 ? `+${delta}` : delta} ms
                </button>
              ))}
              {prevEndMs !== null && (
                <button
                  type="button"
                  onClick={() => setStartTime(formatMsToTimestamp(prevEndMs))}
                  className="cursor-pointer ml-auto rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Sambung dari akhir baris #{cue.index - 1}
                </button>
              )}
            </div>
          </div>

          {/* End Time */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Waktu Selesai
              </span>
              <span className="font-mono text-xs tabular-nums text-slate-600">
                {endTime}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2">
              {(
                [
                  { key: 'hours', label: 'Jam', max: 99 },
                  { key: 'minutes', label: 'Menit', max: 59 },
                  { key: 'seconds', label: 'Detik', max: 59 },
                  { key: 'ms', label: 'Milidetik', max: 999 },
                ] as const
              ).map(({ key, label, max }) => (
                <div key={`end-${key}`}>
                  <label
                    htmlFor={`modal-end-${key}`}
                    className="block text-[11px] font-medium text-slate-600"
                  >
                    {label}
                  </label>
                  <input
                    id={`modal-end-${key}`}
                    type="number"
                    min={0}
                    max={max}
                    value={endParts[key]}
                    onChange={(e) => updatePart('end', key, e.target.value)}
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {[-500, -100, 100, 500].map((delta) => (
                <button
                  key={`end-nudge-${delta}`}
                  type="button"
                  onClick={() => nudgeField('end', delta)}
                  className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tabular-nums text-slate-700 transition-colors hover:bg-slate-100"
                >
                  {delta > 0 ? `+${delta}` : delta} ms
                </button>
              ))}
              {nextStartMs !== null && (
                <button
                  type="button"
                  onClick={() => setEndTime(formatMsToTimestamp(nextStartMs))}
                  className="cursor-pointer ml-auto rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  Tutup celah ke baris #{cue.index + 1}
                </button>
              )}
            </div>
          </div>

          {/* Duration & Single-Row Shift */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <label
                htmlFor="modal-duration-sec"
                className="block text-xs font-semibold text-slate-800"
              >
                Atur Durasi (detik)
              </label>
              <div className="mt-2 flex items-center gap-2">
                <input
                  id="modal-duration-sec"
                  type="number"
                  step="0.1"
                  min="0.2"
                  value={durationInput}
                  onChange={(e) => {
                    setDurationInput(e.target.value);
                    const val = Number.parseFloat(e.target.value);
                    if (!Number.isNaN(val) && val > 0) {
                      const baseStart = startMs ?? 0;
                      setEndTime(
                        formatMsToTimestamp(baseStart + Math.round(val * 1000))
                      );
                    }
                  }}
                  className="w-24 rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <div className="flex flex-wrap gap-1">
                  {[1.5, 2.0, 3.0].map((sec) => (
                    <button
                      key={`dur-${sec}`}
                      type="button"
                      onClick={() => applyDurationSeconds(sec)}
                      className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] tabular-nums text-slate-700 hover:bg-slate-100"
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3.5">
              <span className="block text-xs font-semibold text-slate-800">
                Geser Baris Ini (Mulai &amp; Selesai)
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[-500, -100, 100, 500].map((delta) => (
                  <button
                    key={`shift-both-${delta}`}
                    type="button"
                    onClick={() => shiftBoth(delta)}
                    className="cursor-pointer rounded border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs tabular-nums text-slate-700 hover:bg-slate-100"
                  >
                    {delta > 0 ? `+${delta}` : delta} ms
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Live Summary */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-2.5 text-xs ${
              isValidRange
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {isValidRange ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isValidRange
                  ? 'Rentang waktu valid'
                  : 'Waktu selesai harus lebih besar dari waktu mulai'}
              </span>
            </div>
            <div className="font-mono tabular-nums">
              Durasi: {formatDurationCompact(durationMs)}
              {cps !== null ? ` · ${cps.toFixed(0)} kar/dtk` : ''}
            </div>
          </div>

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
              className="cursor-pointer rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              Simpan Waktu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

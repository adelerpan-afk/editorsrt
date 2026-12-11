import React, { useState } from 'react';
import { X } from 'lucide-react';

interface TimeShiftPanelProps {
  filteredCount: number;
  totalCount: number;
  isFiltered: boolean;
  onShift: (deltaMs: number, onlyFiltered: boolean) => void;
  onClose: () => void;
}

export const TimeShiftPanel: React.FC<TimeShiftPanelProps> = ({
  filteredCount,
  totalCount,
  isFiltered,
  onShift,
  onClose,
}) => {
  const [deltaInput, setDeltaInput] = useState('500');
  const [onlyFiltered, setOnlyFiltered] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(deltaInput, 10);
    if (Number.isNaN(parsed) || parsed === 0) return;
    onShift(parsed, isFiltered && onlyFiltered);
  };

  const applyPreset = (ms: number) => {
    setDeltaInput(String(ms));
    onShift(ms, isFiltered && onlyFiltered);
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label
            htmlFor="timeshift-ms"
            className="text-xs font-medium text-slate-700 whitespace-nowrap"
          >
            Geser waktu (ms)
          </label>
          <input
            id="timeshift-ms"
            type="number"
            step={50}
            value={deltaInput}
            onChange={(e) => setDeltaInput(e.target.value)}
            className="w-28 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {[-1000, -500, 500, 1000].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => applyPreset(preset)}
                className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 font-mono text-xs tabular-nums text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                {preset > 0 ? `+${preset}` : preset} ms
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isFiltered && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap">
              <input
                type="checkbox"
                checked={onlyFiltered}
                onChange={(e) => setOnlyFiltered(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              Hanya {filteredCount} baris terfilter (dari {totalCount})
            </label>
          )}

          <button
            type="submit"
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Terapkan Geser
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel geser waktu"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
};

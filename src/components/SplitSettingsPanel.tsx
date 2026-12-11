import React from 'react';
import { Scissors, X } from 'lucide-react';
import type { SplitSettings, SplitTextMode, SplitTimingMode } from '../types/srt';

interface SplitSettingsPanelProps {
  settings: SplitSettings;
  onChange: (next: SplitSettings) => void;
  onClose: () => void;
}

const TEXT_MODE_OPTIONS: {
  value: SplitTextMode;
  label: string;
  hint: string;
}[] = [
  {
    value: 'cursor',
    label: 'Posisi Kursor',
    hint: 'Potong tepat di letak kursor terakhir pada kotak teks (atau tekan Alt+Enter).',
  },
  {
    value: 'midpoint',
    label: 'Tengah Teks',
    hint: 'Potong otomatis di tengah jumlah kata atau baris.',
  },
  {
    value: 'punctuation',
    label: 'Tanda Baca / Jeda',
    hint: 'Utamakan potongan di baris baru, koma, titik, atau kata sambung.',
  },
  {
    value: 'manual',
    label: 'Pilih di Dialog',
    hint: 'Selalu buka dialog pratinjau untuk memilih titik potong secara manual.',
  },
];

const TIMING_MODE_OPTIONS: { value: SplitTimingMode; label: string }[] = [
  { value: 'proportional', label: 'Proporsional Teks' },
  { value: 'equal', label: 'Bagi Rata (50:50)' },
];

export const SplitSettingsPanel: React.FC<SplitSettingsPanelProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const activeOption = TEXT_MODE_OPTIONS.find(
    (o) => o.value === settings.textMode
  );

  return (
    <section
      aria-label="Setelan cara pecah baris subtitle"
      className="border-b border-slate-200 bg-slate-50"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                <Scissors className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                Cara Pecah 2 Baris:
              </span>
              <div
                role="group"
                aria-label="Metode pemotongan teks"
                className="flex flex-wrap items-center gap-1.5"
              >
                {TEXT_MODE_OPTIONS.map((opt) => {
                  const active = settings.textMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onChange({ ...settings, textMode: opt.value })
                      }
                      className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-slate-700 whitespace-nowrap">
                  Pembagian Waktu:
                </span>
                <div
                  role="group"
                  aria-label="Pembagian waktu saat pecah baris"
                  className="inline-flex items-center rounded-md border border-slate-200 bg-white p-0.5"
                >
                  {TIMING_MODE_OPTIONS.map((opt) => {
                    const active = settings.timingMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onChange({ ...settings, timingMode: opt.value })
                        }
                        className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="split-gap-ms"
                  className="font-medium text-slate-700 whitespace-nowrap"
                >
                  Jeda (ms):
                </label>
                <input
                  id="split-gap-ms"
                  type="number"
                  min={0}
                  max={1000}
                  step={1}
                  value={settings.gapMs}
                  onChange={(e) => {
                    const num = Number.parseInt(e.target.value || '0', 10);
                    onChange({
                      ...settings,
                      gapMs: Number.isNaN(num) ? 0 : Math.max(0, Math.min(1000, num)),
                    });
                  }}
                  className="w-20 rounded-md border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                <div className="flex items-center gap-1">
                  {[0, 1, 50, 100].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onChange({ ...settings, gapMs: preset })}
                      className={`cursor-pointer rounded border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                        settings.gapMs === preset
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {activeOption && (
                <p className="text-xs text-slate-500">{activeOption.hint}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup setelan pecah baris"
            className="cursor-pointer inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};

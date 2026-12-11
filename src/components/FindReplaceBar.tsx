import React, { useState } from 'react';
import { X } from 'lucide-react';

interface FindReplaceBarProps {
  onReplaceAll: (find: string, replace: string, caseSensitive: boolean) => void;
  onClose: () => void;
}

export const FindReplaceBar: React.FC<FindReplaceBarProps> = ({
  onReplaceAll,
  onClose,
}) => {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!findText) return;
    onReplaceAll(findText, replaceText, caseSensitive);
  };

  return (
    <div className="border-b border-slate-200 bg-slate-50">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <label htmlFor="find-input" className="text-xs font-medium text-slate-700 whitespace-nowrap">
            Cari
          </label>
          <input
            id="find-input"
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Kata yang dicari..."
            className="min-w-[160px] flex-1 max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <label htmlFor="replace-input" className="text-xs font-medium text-slate-700 whitespace-nowrap">
            Ganti dengan
          </label>
          <input
            id="replace-input"
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Teks pengganti..."
            className="min-w-[160px] flex-1 max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => setCaseSensitive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            Cocokkan huruf kapital
          </label>

          <button
            type="submit"
            disabled={!findText}
            className="cursor-pointer rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            Ganti Semua
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel cari dan ganti"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-200 hover:text-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </div>
  );
};

import React from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  FileUp,
  Plus,
  Redo2,
  Replace,
  Scissors,
  Search,
  Trash2,
  Undo2,
  AlertTriangle,
  FileText,
  Wrench,
} from 'lucide-react';
import type { FilterMode, SplitTextMode } from '../types/srt';

interface ToolbarProps {
  fileName: string;
  onFileNameChange: (name: string) => void;
  totalCues: number;
  issueCount: number;
  totalDurationLabel: string;
  filterMode: FilterMode;
  onFilterModeChange: (mode: FilterMode) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onAddCue: () => void;
  showFindReplace: boolean;
  onToggleFindReplace: () => void;
  showTimeShift: boolean;
  onToggleTimeShift: () => void;
  showSplitSettings: boolean;
  onToggleSplitSettings: () => void;
  splitTextMode: SplitTextMode;
  onNormalizeAll: () => void;
  onSortByTime: () => void;
  onClearAll: () => void;
  onTriggerUpload: () => void;
  onOpenPasteModal: () => void;
  onOpenPreviewModal: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  fileName,
  onFileNameChange,
  totalCues,
  issueCount,
  totalDurationLabel,
  filterMode,
  onFilterModeChange,
  searchQuery,
  onSearchQueryChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onAddCue,
  showFindReplace,
  onToggleFindReplace,
  showTimeShift,
  onToggleTimeShift,
  showSplitSettings,
  onToggleSplitSettings,
  splitTextMode,
  onNormalizeAll,
  onSortByTime,
  onClearAll,
  onTriggerUpload,
  onOpenPasteModal,
  onOpenPreviewModal,
}) => {
  return (
    <section
      aria-label="Ringkasan dokumen dan alat penyuntingan"
      className="border-b border-slate-200 bg-white"
    >
      <div className="mx-auto max-w-[1440px] px-4 py-4 sm:px-6">
        {/* Document title & unboxed metadata */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 min-w-0">
            <label htmlFor="srt-filename" className="sr-only">
              Nama file SRT
            </label>
            <input
              id="srt-filename"
              type="text"
              value={fileName}
              onChange={(e) => onFileNameChange(e.target.value)}
              className="min-w-[180px] max-w-[300px] rounded-md border border-transparent bg-slate-100/70 px-2.5 py-1 text-base font-semibold text-slate-900 transition-colors hover:border-slate-300 focus:border-blue-600 focus:bg-white focus:outline-none"
              aria-label="Nama file SRT"
            />
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-mono tabular-nums">
              <span>{totalCues} baris</span>
              <span aria-hidden="true">·</span>
              <span>Total {totalDurationLabel}</span>
              <span aria-hidden="true">·</span>
              {issueCount > 0 ? (
                <span className="inline-flex items-center gap-1 font-sans font-medium text-amber-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {issueCount} baris perlu dicek
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-sans font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Semua waktu valid
                </span>
              )}
            </div>
          </div>

          {/* Mobile quick actions + desktop secondary actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 md:hidden whitespace-nowrap shrink-0"
            >
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              Unggah SRT
            </button>
            <button
              type="button"
              onClick={onOpenPasteModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 md:hidden whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="h-3.5 w-3.5" aria-hidden="true" />
              Tempel
            </button>
            <button
              type="button"
              onClick={onOpenPreviewModal}
              disabled={totalCues === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 md:hidden whitespace-nowrap shrink-0"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Pratinjau
            </button>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => onFilterModeChange('all')}
                className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({totalCues})
              </button>
              <button
                type="button"
                onClick={() => onFilterModeChange('issues')}
                className={`cursor-pointer rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === 'issues'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Bermasalah ({issueCount})
              </button>
            </div>
          </div>
        </div>

        {/* Main editor controls row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-1 flex-wrap items-center gap-2 min-w-[240px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchQueryChange(e.target.value)}
                placeholder="Cari teks atau waktu..."
                aria-label="Cari teks atau waktu subtitle"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 border-l border-slate-200 pl-2">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Urungkan perubahan"
                title="Urungkan (Ctrl+Z)"
                className="cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                aria-label="Ulangi perubahan"
                title="Ulangi (Ctrl+Y)"
                className="cursor-pointer inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAddCue}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
              Tambah Baris
            </button>

            <button
              type="button"
              onClick={onToggleFindReplace}
              aria-expanded={showFindReplace}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showFindReplace
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Replace className="h-3.5 w-3.5" aria-hidden="true" />
              Cari &amp; Ganti
            </button>

            <button
              type="button"
              onClick={onToggleTimeShift}
              aria-expanded={showTimeShift}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showTimeShift
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Geser Waktu
            </button>

            <button
              type="button"
              onClick={onToggleSplitSettings}
              aria-expanded={showSplitSettings}
              title={`Atur cara pecah baris (Aktif: ${
                splitTextMode === 'cursor'
                  ? 'Posisi Kursor'
                  : splitTextMode === 'midpoint'
                    ? 'Tengah Teks'
                    : splitTextMode === 'punctuation'
                      ? 'Tanda Baca'
                      : 'Pilih di Dialog'
              })`}
              className={`cursor-pointer inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                showSplitSettings
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
              Setelan Pecah
            </button>

            <button
              type="button"
              onClick={onNormalizeAll}
              disabled={totalCues === 0}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
              Normalkan Format
            </button>

            <button
              type="button"
              onClick={onSortByTime}
              disabled={totalCues < 2}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
              Urutkan Waktu
            </button>

            <button
              type="button"
              onClick={onClearAll}
              disabled={totalCues === 0}
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Kosongkan
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

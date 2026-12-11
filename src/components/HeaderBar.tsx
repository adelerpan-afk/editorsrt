import React from 'react';

interface HeaderBarProps {
  onTriggerUpload: () => void;
  onOpenPasteModal: () => void;
  onOpenPreviewModal: () => void;
  onLoadSample: () => void;
  onDownload: () => void;
  hasCues: boolean;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  onTriggerUpload,
  onOpenPasteModal,
  onOpenPreviewModal,
  onLoadSample,
  onDownload,
  hasCues,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-4 py-3 sm:px-6">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
        >
          SubTabel
        </a>

        <nav
          aria-label="Menu dokumen"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={onTriggerUpload}
            className="cursor-pointer py-1 text-slate-600 transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Unggah SRT
          </button>
          <button
            type="button"
            onClick={onOpenPasteModal}
            className="cursor-pointer py-1 text-slate-600 transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Tempel Teks
          </button>
          <button
            type="button"
            onClick={onOpenPreviewModal}
            disabled={!hasCues}
            className="cursor-pointer py-1 text-slate-600 transition-colors hover:text-slate-900 hover:underline underline-offset-4 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Pratinjau SRT
          </button>
          <button
            type="button"
            onClick={onLoadSample}
            className="cursor-pointer py-1 text-slate-600 transition-colors hover:text-slate-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            Muat Contoh
          </button>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onDownload}
            disabled={!hasCues}
            className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Unduh .SRT
          </button>
        </div>
      </div>
    </header>
  );
};

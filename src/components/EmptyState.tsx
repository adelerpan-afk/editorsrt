import React from 'react';
import { ClipboardPaste, FileUp, Plus, RotateCcw } from 'lucide-react';

interface EmptyStateProps {
  onTriggerUpload: () => void;
  onOpenPasteModal: () => void;
  onLoadSample: () => void;
  onAddFirstCue: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  onTriggerUpload,
  onOpenPasteModal,
  onLoadSample,
  onAddFirstCue,
}) => {
  return (
    <div
      data-testid="empty-state"
      className="mx-auto my-8 max-w-2xl rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center sm:px-10"
    >
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
        <FileUp className="h-6 w-6" aria-hidden="true" />
      </div>

      <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 text-balance">
        Unggah file .SRT untuk mulai menyunting
      </h1>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600">
        Seret dan lepaskan file subtitle ke area ini, pilih file dari perangkat,
        atau tempel teks SRT secara langsung. Semua baris akan ditampilkan dalam
        tabel siap edit.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={onTriggerUpload}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap"
        >
          <FileUp className="h-4 w-4" aria-hidden="true" />
          Pilih File .SRT
        </button>

        <button
          type="button"
          onClick={onOpenPasteModal}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
          Tempel Teks SRT
        </button>

        <button
          type="button"
          onClick={onLoadSample}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Muat Contoh SRT
        </button>

        <button
          type="button"
          onClick={onAddFirstCue}
          className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Buat Baris Kosong
        </button>
      </div>
    </div>
  );
};

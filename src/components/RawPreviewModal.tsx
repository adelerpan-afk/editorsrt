import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';

interface RawPreviewModalProps {
  isOpen: boolean;
  fileName: string;
  srtText: string;
  onClose: () => void;
  onDownload: () => void;
}

export const RawPreviewModal: React.FC<RawPreviewModalProps> = ({
  isOpen,
  fileName,
  srtText,
  onClose,
  onDownload,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(srtText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2
              id="preview-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              Pratinjau Output .SRT
            </h2>
            <p className="mt-0.5 font-mono text-xs text-slate-500">{fileName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau SRT"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 flex-1 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4">
          <pre
            data-testid="raw-srt-preview"
            className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-800"
          >
            {srtText}
          </pre>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={handleCopy}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Salin Teks
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onDownload}
            className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh .SRT
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { X } from 'lucide-react';

interface PasteSrtModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (rawText: string, fileName: string) => void;
}

export const PasteSrtModal: React.FC<PasteSrtModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('subtitle-baru.srt');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim()) {
      setError('Tempel isi teks SRT terlebih dahulu sebelum memuat ke tabel.');
      return;
    }
    setError('');
    onSubmit(rawText, fileName.trim() || 'subtitle-baru.srt');
    setRawText('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="paste-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <h2 id="paste-modal-title" className="text-lg font-bold text-slate-900">
            Tempel Teks SRT
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog tempel teks SRT"
            className="cursor-pointer inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="paste-filename"
              className="block text-xs font-semibold text-slate-700"
            >
              Nama File
            </label>
            <input
              id="paste-filename"
              type="text"
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="paste-srt-textarea"
              className="block text-xs font-semibold text-slate-700"
            >
              Isi Teks SRT
            </label>
            <textarea
              id="paste-srt-textarea"
              rows={10}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (error) setError('');
              }}
              placeholder={`1\n00:00:00,000 --> 00:00:02,150\nContoh baris subtitle pertama.`}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            {error && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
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
              Muat ke Tabel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileUp, X } from 'lucide-react';
import type { FilterMode, SplitSettings, SplitTimingMode, SrtCue } from './types/srt';
import {
  analyzeCues,
  findAndReplaceCues,
  formatMsToTimestamp,
  insertCueAfter,
  mergeCueWithNext,
  normalizeAllCueFormats,
  normalizeTimestamp,
  nudgeCueTimestamp,
  parseSrt,
  serializeSrt,
  shiftCuesTime,
  sortCuesByStartTime,
  splitCueCustom,
  splitTextAtPosition,
} from './utils/srt';
import { SAMPLE_SRT_CONTENT, SAMPLE_SRT_FILENAME } from './data/sampleSrt';
import { HeaderBar } from './components/HeaderBar';
import { Toolbar } from './components/Toolbar';
import { FindReplaceBar } from './components/FindReplaceBar';
import { TimeShiftPanel } from './components/TimeShiftPanel';
import { SplitSettingsPanel } from './components/SplitSettingsPanel';
import { SrtTable } from './components/SrtTable';
import { EmptyState } from './components/EmptyState';
import { PasteSrtModal } from './components/PasteSrtModal';
import { RawPreviewModal } from './components/RawPreviewModal';
import { RowTimeModal } from './components/RowTimeModal';
import { SplitCueModal } from './components/SplitCueModal';

const STORAGE_KEY = 'subtabel_workspace_v1';
const SPLIT_SETTINGS_KEY = 'subtabel_split_settings_v1';

const DEFAULT_SPLIT_SETTINGS: SplitSettings = {
  textMode: 'cursor',
  timingMode: 'proportional',
  gapMs: 1,
};

function loadSplitSettings(): SplitSettings {
  if (typeof window === 'undefined') return DEFAULT_SPLIT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SPLIT_SETTINGS_KEY);
    if (!raw) return DEFAULT_SPLIT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SplitSettings>;
    const validTextModes = ['cursor', 'midpoint', 'punctuation', 'manual'];
    const validTimingModes = ['proportional', 'equal'];
    return {
      textMode: validTextModes.includes(parsed.textMode ?? '')
        ? (parsed.textMode as SplitSettings['textMode'])
        : DEFAULT_SPLIT_SETTINGS.textMode,
      timingMode: validTimingModes.includes(parsed.timingMode ?? '')
        ? (parsed.timingMode as SplitSettings['timingMode'])
        : DEFAULT_SPLIT_SETTINGS.timingMode,
      gapMs:
        typeof parsed.gapMs === 'number' && parsed.gapMs >= 0 && parsed.gapMs <= 1000
          ? parsed.gapMs
          : DEFAULT_SPLIT_SETTINGS.gapMs,
    };
  } catch {
    return DEFAULT_SPLIT_SETTINGS;
  }
}

interface StoredWorkspace {
  fileName: string;
  cues: SrtCue[];
}

interface Notice {
  type: 'success' | 'error';
  message: string;
}

function loadInitialWorkspace(): StoredWorkspace {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('empty') === '1') {
      return { fileName: 'subtitle-baru.srt', cues: [] };
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredWorkspace;
        if (parsed && Array.isArray(parsed.cues) && typeof parsed.fileName === 'string') {
          return parsed;
        }
      }
    } catch {
      // Fallback to sample SRT if localStorage is unavailable or malformed
    }
  }
  const { cues } = parseSrt(SAMPLE_SRT_CONTENT);
  return { fileName: SAMPLE_SRT_FILENAME, cues };
}

export default function App() {
  const initial = useMemo(() => loadInitialWorkspace(), []);

  const [fileName, setFileName] = useState<string>(initial.fileName);
  const [cues, setCues] = useState<SrtCue[]>(initial.cues);
  const [past, setPast] = useState<SrtCue[][]>([]);
  const [future, setFuture] = useState<SrtCue[][]>([]);

  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [showTimeShift, setShowTimeShift] = useState(false);
  const [showSplitSettings, setShowSplitSettings] = useState(false);
  const [splitSettings, setSplitSettings] = useState<SplitSettings>(() =>
    loadSplitSettings()
  );
  const [splittingCue, setSplittingCue] = useState<{
    id: string;
    cursorPos: number | null;
  } | null>(null);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [editingTimeCueId, setEditingTimeCueId] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const lastEditKeyRef = useRef<{ id: string; timestamp: number } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ fileName, cues })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [fileName, cues]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SPLIT_SETTINGS_KEY,
        JSON.stringify(splitSettings)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [splitSettings]);

  const showNotice = useCallback((type: Notice['type'], message: string) => {
    setNotice({ type, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const commitCues = useCallback(
    (nextCues: SrtCue[], coalesceKey?: string) => {
      setCues((prev) => {
        const now = Date.now();
        const prevEdit = lastEditKeyRef.current;
        const shouldCoalesce =
          Boolean(coalesceKey) &&
          prevEdit !== null &&
          prevEdit.id === coalesceKey &&
          now - prevEdit.timestamp < 900;

        if (!shouldCoalesce) {
          setPast((p) => [...p.slice(-39), prev]);
        }
        lastEditKeyRef.current = coalesceKey
          ? { id: coalesceKey, timestamp: now }
          : null;
        setFuture([]);
        return nextCues;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setFuture((f) => [cues, ...f.slice(0, 39)]);
      setCues(previous);
      lastEditKeyRef.current = null;
      return prevPast.slice(0, -1);
    });
  }, [cues]);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const [next, ...rest] = prevFuture;
      setPast((p) => [...p.slice(-39), cues]);
      setCues(next);
      lastEditKeyRef.current = null;
      return rest;
    });
  }, [cues]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (isEditingField) return;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const analyzedCues = useMemo(() => analyzeCues(cues), [cues]);

  const issueCount = useMemo(
    () => analyzedCues.filter((c) => c.issues.length > 0).length,
    [analyzedCues]
  );

  const totalDurationLabel = useMemo(() => {
    const validEnds = analyzedCues
      .map((c) => c.endMs)
      .filter((v): v is number => v !== null);
    if (validEnds.length === 0) return '00:00:00';
    const maxEnd = Math.max(...validEnds);
    return formatMsToTimestamp(maxEnd).slice(0, 8);
  }, [analyzedCues]);

  const filteredCues = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analyzedCues.filter((cue) => {
      if (filterMode === 'issues' && cue.issues.length === 0) {
        return false;
      }
      if (!q) return true;
      return (
        cue.text.toLowerCase().includes(q) ||
        cue.startTime.toLowerCase().includes(q) ||
        cue.endTime.toLowerCase().includes(q) ||
        String(cue.index).includes(q)
      );
    });
  }, [analyzedCues, filterMode, searchQuery]);

  const serializedSrt = useMemo(() => serializeSrt(cues), [cues]);

  const loadSrtContent = useCallback(
    (rawText: string, nextFileName: string) => {
      const { cues: parsedCues } = parseSrt(rawText);
      if (parsedCues.length === 0) {
        showNotice(
          'error',
          'Tidak ditemukan format waktu SRT (-->) yang valid pada file atau teks tersebut.'
        );
        return;
      }
      commitCues(parsedCues);
      setFileName(nextFileName);
      setFilterMode('all');
      setSearchQuery('');
      showNotice(
        'success',
        `Berhasil memuat ${parsedCues.length} baris subtitle dari ${nextFileName}.`
      );
    },
    [commitCues, showNotice]
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        loadSrtContent(text, file.name || 'subtitle.srt');
      } catch {
        showNotice('error', 'Gagal membaca file yang dipilih.');
      }
    },
    [loadSrtContent, showNotice]
  );

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
    e.target.value = '';
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const handleLoadSample = () => {
    loadSrtContent(SAMPLE_SRT_CONTENT, SAMPLE_SRT_FILENAME);
  };

  const handleDownload = () => {
    if (cues.length === 0) return;
    const normalizedName = fileName.trim().toLowerCase().endsWith('.srt')
      ? fileName.trim()
      : `${fileName.trim() || 'subtitle'}.srt`;

    const blob = new Blob([serializedSrt], {
      type: 'application/x-subrip;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = normalizedName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showNotice('success', `File ${normalizedName} siap diunduh.`);
  };

  const handleUpdateCue = (
    id: string,
    patch: Partial<{ startTime: string; endTime: string; text: string }>
  ) => {
    const next = cues.map((cue) =>
      cue.id === id ? { ...cue, ...patch } : cue
    );
    commitCues(next, `edit-${id}`);
  };

  const handleNudgeCueTime = (
    id: string,
    field: 'startTime' | 'endTime',
    deltaMs: number
  ) => {
    const next = cues.map((cue) =>
      cue.id === id ? nudgeCueTimestamp(cue, field, deltaMs) : cue
    );
    commitCues(next, `nudge-${id}-${field}`);
  };

  const handleSaveRowTime = (
    id: string,
    startTime: string,
    endTime: string
  ) => {
    const next = cues.map((cue) =>
      cue.id === id ? { ...cue, startTime, endTime } : cue
    );
    commitCues(next);
    showNotice('success', 'Waktu mulai dan selesai baris diperbarui.');
  };

  const handleFixRowFormat = (id: string) => {
    const next = cues.map((cue) =>
      cue.id === id
        ? {
            ...cue,
            startTime: normalizeTimestamp(cue.startTime),
            endTime: normalizeTimestamp(cue.endTime),
          }
        : cue
    );
    commitCues(next);
    showNotice('success', 'Format waktu baris berhasil dinormalkan.');
  };

  const handleInsertAfter = (id?: string) => {
    commitCues(insertCueAfter(cues, id));
  };

  const handleSplitCue = (
    id: string,
    cursorPos?: number,
    forceDialog = false
  ) => {
    const targetCue = cues.find((c) => c.id === id);
    if (!targetCue) return;
    if (targetCue.text.trim().length < 2) {
      showNotice('error', 'Teks baris terlalu pendek untuk dipecah menjadi dua.');
      return;
    }

    if (forceDialog || splitSettings.textMode === 'manual') {
      setSplittingCue({
        id,
        cursorPos: typeof cursorPos === 'number' ? cursorPos : null,
      });
      return;
    }

    if (splitSettings.textMode === 'cursor') {
      if (
        typeof cursorPos === 'number' &&
        cursorPos > 0 &&
        cursorPos < targetCue.text.length
      ) {
        const preview = splitTextAtPosition(targetCue.text, cursorPos);
        if (preview.firstText.length > 0 && preview.secondText.length > 0) {
          commitCues(
            splitCueCustom(cues, id, {
              mode: 'cursor',
              cursorPos,
              timingMode: splitSettings.timingMode,
              gapMs: splitSettings.gapMs,
            })
          );
          showNotice('success', 'Baris subtitle dipecah tepat di posisi kursor.');
          return;
        }
      }
      // If cursor is not placed inside the middle of the text yet, open interactive chooser
      setSplittingCue({
        id,
        cursorPos: typeof cursorPos === 'number' ? cursorPos : null,
      });
      return;
    }

    commitCues(
      splitCueCustom(cues, id, {
        mode: splitSettings.textMode,
        timingMode: splitSettings.timingMode,
        gapMs: splitSettings.gapMs,
      })
    );
    showNotice(
      'success',
      splitSettings.textMode === 'punctuation'
        ? 'Baris subtitle dipecah di tanda baca / baris baru.'
        : 'Baris subtitle dipecah di tengah teks.'
    );
  };

  const handleConfirmManualSplit = (
    cueId: string,
    cursorPos: number,
    timingMode: SplitTimingMode,
    gapMs: number
  ) => {
    commitCues(
      splitCueCustom(cues, cueId, {
        mode: 'cursor',
        cursorPos,
        timingMode,
        gapMs,
      })
    );
    showNotice('success', 'Baris subtitle berhasil dipecah menjadi dua.');
  };

  const handleMergeNext = (id: string, isLastVisible: boolean) => {
    if (isLastVisible) return;
    const idx = cues.findIndex((c) => c.id === id);
    if (idx === -1 || idx >= cues.length - 1) return;
    commitCues(mergeCueWithNext(cues, id));
    showNotice('success', 'Dua baris subtitle berhasil digabung.');
  };

  const handleDeleteCue = (id: string) => {
    const next = cues
      .filter((c) => c.id !== id)
      .map((c, idx) => ({ ...c, index: idx + 1 }));
    commitCues(next);
  };

  const handleNormalizeAll = () => {
    const { cues: next, fixedCount } = normalizeAllCueFormats(cues);
    commitCues(next);
    if (fixedCount > 0) {
      showNotice(
        'success',
        `${fixedCount} baris disesuaikan ke format standar HH:MM:SS,mmm.`
      );
    } else {
      showNotice('success', 'Semua format waktu dan nomor urut sudah rapi.');
    }
  };

  const handleSortByTime = () => {
    commitCues(sortCuesByStartTime(cues));
    showNotice('success', 'Baris diurutkan ulang berdasarkan waktu mulai.');
  };

  const handleClearAll = () => {
    commitCues([]);
    setFilterMode('all');
    setSearchQuery('');
    setShowFindReplace(false);
    setShowTimeShift(false);
    setShowSplitSettings(false);
    showNotice('success', 'Tabel dikosongkan. Unggah file .SRT baru kapan saja.');
  };

  const handleFindReplaceAll = (
    find: string,
    replace: string,
    caseSensitive: boolean
  ) => {
    const targetIds =
      searchQuery.trim() || filterMode === 'issues'
        ? new Set(filteredCues.map((c) => c.id))
        : undefined;
    const { cues: next, replacedCount } = findAndReplaceCues(
      cues,
      find,
      replace,
      { caseSensitive, targetIds }
    );
    if (replacedCount === 0) {
      showNotice('error', `Teks "${find}" tidak ditemukan.`);
      return;
    }
    commitCues(next);
    showNotice('success', `${replacedCount} kecocokan berhasil diganti.`);
  };

  const handleTimeShift = (deltaMs: number, onlyFiltered: boolean) => {
    const targetIds = onlyFiltered
      ? new Set(filteredCues.map((c) => c.id))
      : undefined;
    const next = shiftCuesTime(cues, deltaMs, targetIds);
    commitCues(next);
    const label = deltaMs > 0 ? `+${deltaMs}` : `${deltaMs}`;
    showNotice(
      'success',
      `Waktu digeser ${label} ms pada ${onlyFiltered ? filteredCues.length : cues.length} baris.`
    );
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDraggingFile(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const isFiltered = filterMode !== 'all' || searchQuery.trim().length > 0;

  return (
    <div
      id="top"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="min-h-screen bg-slate-50 text-slate-900 flex flex-col"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.txt,text/plain"
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label="Pilih file SRT dari komputer"
        data-testid="srt-file-input"
      />

      <HeaderBar
        onTriggerUpload={handleTriggerUpload}
        onOpenPasteModal={() => setShowPasteModal(true)}
        onOpenPreviewModal={() => setShowPreviewModal(true)}
        onLoadSample={handleLoadSample}
        onDownload={handleDownload}
        hasCues={cues.length > 0}
      />

      {cues.length > 0 && (
        <Toolbar
          fileName={fileName}
          onFileNameChange={setFileName}
          totalCues={cues.length}
          issueCount={issueCount}
          totalDurationLabel={totalDurationLabel}
          filterMode={filterMode}
          onFilterModeChange={setFilterMode}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onAddCue={() => handleInsertAfter()}
          showFindReplace={showFindReplace}
          onToggleFindReplace={() => setShowFindReplace((v) => !v)}
          showTimeShift={showTimeShift}
          onToggleTimeShift={() => setShowTimeShift((v) => !v)}
          showSplitSettings={showSplitSettings}
          onToggleSplitSettings={() => setShowSplitSettings((v) => !v)}
          splitTextMode={splitSettings.textMode}
          onNormalizeAll={handleNormalizeAll}
          onSortByTime={handleSortByTime}
          onClearAll={handleClearAll}
          onTriggerUpload={handleTriggerUpload}
          onOpenPasteModal={() => setShowPasteModal(true)}
          onOpenPreviewModal={() => setShowPreviewModal(true)}
        />
      )}

      {cues.length > 0 && showFindReplace && (
        <FindReplaceBar
          onReplaceAll={handleFindReplaceAll}
          onClose={() => setShowFindReplace(false)}
        />
      )}

      {cues.length > 0 && showTimeShift && (
        <TimeShiftPanel
          filteredCount={filteredCues.length}
          totalCount={cues.length}
          isFiltered={isFiltered}
          onShift={handleTimeShift}
          onClose={() => setShowTimeShift(false)}
        />
      )}

      {cues.length > 0 && showSplitSettings && (
        <SplitSettingsPanel
          settings={splitSettings}
          onChange={setSplitSettings}
          onClose={() => setShowSplitSettings(false)}
        />
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {notice && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`mb-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
              notice.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{notice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
              className="cursor-pointer rounded p-1 hover:bg-black/5"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {cues.length === 0 ? (
          <EmptyState
            onTriggerUpload={handleTriggerUpload}
            onOpenPasteModal={() => setShowPasteModal(true)}
            onLoadSample={handleLoadSample}
            onAddFirstCue={() => handleInsertAfter()}
          />
        ) : (
          <SrtTable
            cues={filteredCues}
            totalCount={cues.length}
            hasActiveFilter={isFiltered}
            splitTextMode={splitSettings.textMode}
            onResetFilters={() => {
              setFilterMode('all');
              setSearchQuery('');
            }}
            onUpdateCue={handleUpdateCue}
            onNudgeCueTime={handleNudgeCueTime}
            onOpenRowTimeModal={(id) => setEditingTimeCueId(id)}
            onFixRowFormat={handleFixRowFormat}
            onInsertAfter={handleInsertAfter}
            onSplitCue={handleSplitCue}
            onMergeNext={handleMergeNext}
            onDeleteCue={handleDeleteCue}
          />
        )}
      </main>

      {isDraggingFile && (
        <div
          aria-live="polite"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-6 backdrop-blur-[1px]"
        >
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-blue-400 bg-white px-10 py-12 text-center shadow-xl">
            <FileUp className="h-10 w-10 text-blue-600" aria-hidden="true" />
            <p className="mt-3 text-base font-bold text-slate-900">
              Lepaskan file .SRT di sini
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Isi file akan langsung ditampilkan ke dalam tabel penyuntingan.
            </p>
          </div>
        </div>
      )}

      <PasteSrtModal
        isOpen={showPasteModal}
        onClose={() => setShowPasteModal(false)}
        onSubmit={loadSrtContent}
      />

      <RawPreviewModal
        isOpen={showPreviewModal}
        fileName={fileName}
        srtText={serializedSrt}
        onClose={() => setShowPreviewModal(false)}
        onDownload={handleDownload}
      />

      {(() => {
        const idx = editingTimeCueId
          ? cues.findIndex((c) => c.id === editingTimeCueId)
          : -1;
        const activeCue = idx >= 0 ? cues[idx] : null;
        const prevCue = idx > 0 ? cues[idx - 1] : null;
        const nextCue = idx >= 0 && idx < cues.length - 1 ? cues[idx + 1] : null;
        return (
          <RowTimeModal
            cue={activeCue}
            prevCue={prevCue}
            nextCue={nextCue}
            onClose={() => setEditingTimeCueId(null)}
            onSave={handleSaveRowTime}
          />
        );
      })()}

      <SplitCueModal
        cue={
          splittingCue
            ? cues.find((c) => c.id === splittingCue.id) ?? null
            : null
        }
        initialCursorPos={splittingCue?.cursorPos ?? null}
        settings={splitSettings}
        onClose={() => setSplittingCue(null)}
        onConfirmSplit={handleConfirmManualSplit}
      />
    </div>
  );
}

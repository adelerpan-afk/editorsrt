import type {
  AnalyzedCue,
  CueIssue,
  SplitTextMode,
  SplitTimingMode,
  SrtCue,
} from '../types/srt';

const STRICT_TS_REGEX = /^\d{2,}:\d{2}:\d{2},\d{3}$/;
const LENIENT_TS_REGEX = /^(\d{1,3}):(\d{1,2}):(\d{1,2})(?:[,.](\d{1,3}))?$/;

let idCounter = 0;

export function createCueId(): string {
  idCounter += 1;
  return `cue-${Date.now().toString(36)}-${idCounter}`;
}

export function isStrictTimestamp(raw: string): boolean {
  const trimmed = raw.trim();
  if (!STRICT_TS_REGEX.test(trimmed)) return false;
  const [hms] = trimmed.split(',');
  const parts = hms.split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
  const [, mm, ss] = parts;
  return mm >= 0 && mm < 60 && ss >= 0 && ss < 60;
}

export function parseLenientTimestampToMs(raw: string): number | null {
  const match = raw.trim().match(LENIENT_TS_REGEX);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const ss = Number(match[3]);
  const msRaw = match[4] ?? '0';
  if (Number.isNaN(hh) || Number.isNaN(mm) || Number.isNaN(ss)) return null;
  if (mm < 0 || mm >= 60 || ss < 0 || ss >= 60) return null;
  const ms = Number(msRaw.padEnd(3, '0'));
  if (Number.isNaN(ms) || ms < 0 || ms > 999) return null;
  return ((hh * 3600 + mm * 60 + ss) * 1000) + ms;
}

export function formatMsToTimestamp(totalMs: number): string {
  const clamped = Math.max(0, Math.round(totalMs));
  const hours = Math.floor(clamped / 3_600_000);
  const minutes = Math.floor((clamped % 3_600_000) / 60_000);
  const seconds = Math.floor((clamped % 60_000) / 1000);
  const ms = clamped % 1000;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function normalizeTimestamp(raw: string): string {
  const ms = parseLenientTimestampToMs(raw);
  if (ms === null) return raw.trim();
  return formatMsToTimestamp(ms);
}

export interface ParseSrtResult {
  cues: SrtCue[];
  ignoredBlocks: number;
}

export function parseSrt(content: string): ParseSrtResult {
  const clean = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean) {
    return { cues: [], ignoredBlocks: 0 };
  }

  const blocks = clean.split(/\n{2,}/);
  const cues: SrtCue[] = [];
  let ignoredBlocks = 0;

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.replace(/\s+$/, ''));

    const arrowIdx = lines.findIndex((line) => line.includes('-->'));
    if (arrowIdx === -1) {
      ignoredBlocks += 1;
      continue;
    }

    const timingLine = lines[arrowIdx];
    const [rawStart, rawEndWithMeta = ''] = timingLine.split('-->');
    const startTime = (rawStart ?? '').trim();
    // SRT sometimes carries trailing positioning metadata after end timestamp
    const endTime = rawEndWithMeta.trim().split(/\s+/)[0] ?? '';

    let index = cues.length + 1;
    if (arrowIdx > 0) {
      const parsedIdx = Number.parseInt(lines[arrowIdx - 1].trim(), 10);
      if (!Number.isNaN(parsedIdx) && parsedIdx > 0) {
        index = parsedIdx;
      }
    }

    const text = lines.slice(arrowIdx + 1).join('\n');

    cues.push({
      id: createCueId(),
      index,
      startTime,
      endTime,
      text,
    });
  }

  return { cues, ignoredBlocks };
}

export function analyzeCues(cues: SrtCue[]): AnalyzedCue[] {
  let prevEndMs: number | null = null;

  return cues.map((cue) => {
    const isStrictStart = isStrictTimestamp(cue.startTime);
    const isStrictEnd = isStrictTimestamp(cue.endTime);
    const startMs = parseLenientTimestampToMs(cue.startTime);
    const endMs = parseLenientTimestampToMs(cue.endTime);
    const durationMs =
      startMs !== null && endMs !== null ? endMs - startMs : null;

    const trimmedText = cue.text.trim();
    const charCount = cue.text.replace(/\n/g, '').length;
    const lineCount = cue.text === '' ? 0 : cue.text.split('\n').length;
    const cps =
      durationMs !== null && durationMs > 0
        ? charCount / (durationMs / 1000)
        : null;

    const issues: CueIssue[] = [];

    if (!isStrictStart || !isStrictEnd) {
      const badParts: string[] = [];
      if (!isStrictStart) badParts.push('mulai');
      if (!isStrictEnd) badParts.push('selesai');
      issues.push({
        type: 'format',
        severity: 'error',
        message: `Format waktu ${badParts.join(' & ')} tidak standar (HH:MM:SS,mmm)`,
      });
    }

    if (durationMs !== null && durationMs <= 0) {
      issues.push({
        type: 'range',
        severity: 'error',
        message: 'Waktu selesai harus lebih besar dari waktu mulai',
      });
    }

    if (prevEndMs !== null && startMs !== null && startMs < prevEndMs) {
      issues.push({
        type: 'overlap',
        severity: 'warning',
        message: 'Mulai lebih awal dari akhir baris sebelumnya (tumpang tindih)',
      });
    }

    if (trimmedText.length === 0) {
      issues.push({
        type: 'empty',
        severity: 'warning',
        message: 'Teks subtitle masih kosong',
      });
    }

    if (cps !== null && cps > 25) {
      issues.push({
        type: 'cps',
        severity: 'warning',
        message: `Kecepatan baca tinggi (${cps.toFixed(1)} kar/dtk)`,
      });
    }

    if (endMs !== null) {
      prevEndMs = endMs;
    }

    return {
      ...cue,
      startMs,
      endMs,
      isStrictStart,
      isStrictEnd,
      durationMs,
      charCount,
      lineCount,
      cps,
      issues,
      hasError: issues.some((i) => i.severity === 'error'),
      hasWarning: issues.some((i) => i.severity === 'warning'),
    };
  });
}

export function serializeSrt(cues: SrtCue[]): string {
  return cues
    .map((cue, idx) => {
      const start = normalizeTimestamp(cue.startTime);
      const end = normalizeTimestamp(cue.endTime);
      return `${idx + 1}\n${start} --> ${end}\n${cue.text}`;
    })
    .join('\n\n')
    .concat(cues.length > 0 ? '\n' : '');
}

export function normalizeAllCueFormats(cues: SrtCue[]): {
  cues: SrtCue[];
  fixedCount: number;
} {
  let fixedCount = 0;
  const next = cues.map((cue, idx) => {
    const nextStart = normalizeTimestamp(cue.startTime);
    const nextEnd = normalizeTimestamp(cue.endTime);
    const nextIndex = idx + 1;
    if (
      nextStart !== cue.startTime ||
      nextEnd !== cue.endTime ||
      nextIndex !== cue.index
    ) {
      fixedCount += 1;
    }
    return {
      ...cue,
      index: nextIndex,
      startTime: nextStart,
      endTime: nextEnd,
    };
  });
  return { cues: next, fixedCount };
}

export function shiftCuesTime(
  cues: SrtCue[],
  deltaMs: number,
  targetIds?: Set<string>
): SrtCue[] {
  if (deltaMs === 0) return cues;
  return cues.map((cue) => {
    if (targetIds && !targetIds.has(cue.id)) {
      return cue;
    }
    const startMs = parseLenientTimestampToMs(cue.startTime);
    const endMs = parseLenientTimestampToMs(cue.endTime);
    return {
      ...cue,
      startTime:
        startMs !== null
          ? formatMsToTimestamp(Math.max(0, startMs + deltaMs))
          : cue.startTime,
      endTime:
        endMs !== null
          ? formatMsToTimestamp(Math.max(0, endMs + deltaMs))
          : cue.endTime,
    };
  });
}

export function findAndReplaceCues(
  cues: SrtCue[],
  findQuery: string,
  replaceWith: string,
  options: { caseSensitive: boolean; targetIds?: Set<string> }
): { cues: SrtCue[]; replacedCount: number } {
  if (!findQuery) {
    return { cues, replacedCount: 0 };
  }

  const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, options.caseSensitive ? 'g' : 'gi');
  let replacedCount = 0;

  const next = cues.map((cue) => {
    if (options.targetIds && !options.targetIds.has(cue.id)) {
      return cue;
    }
    const matches = cue.text.match(regex);
    if (!matches || matches.length === 0) {
      return cue;
    }
    replacedCount += matches.length;
    return {
      ...cue,
      text: cue.text.replace(regex, replaceWith),
    };
  });

  return { cues: next, replacedCount };
}

export function insertCueAfter(cues: SrtCue[], afterId?: string): SrtCue[] {
  const targetIdx = afterId ? cues.findIndex((c) => c.id === afterId) : cues.length - 1;
  const insertAt = targetIdx === -1 ? cues.length : targetIdx + 1;

  const prev = insertAt > 0 ? cues[insertAt - 1] : null;
  const nextCue = insertAt < cues.length ? cues[insertAt] : null;

  const prevEnd = prev ? parseLenientTimestampToMs(prev.endTime) : null;
  const nextStart = nextCue ? parseLenientTimestampToMs(nextCue.startTime) : null;

  let newStartMs = prevEnd !== null ? prevEnd + 100 : 0;
  let newEndMs = newStartMs + 2000;

  if (prevEnd !== null && nextStart !== null && nextStart > prevEnd + 200) {
    newStartMs = prevEnd + 50;
    newEndMs = Math.min(newStartMs + 2000, nextStart - 50);
  }

  const created: SrtCue = {
    id: createCueId(),
    index: insertAt + 1,
    startTime: formatMsToTimestamp(newStartMs),
    endTime: formatMsToTimestamp(newEndMs),
    text: '',
  };

  const result = [
    ...cues.slice(0, insertAt),
    created,
    ...cues.slice(insertAt),
  ];

  return result.map((c, idx) => ({ ...c, index: idx + 1 }));
}

export function splitTextAtPosition(
  text: string,
  cursorPos: number
): { firstText: string; secondText: string } {
  const clamped = Math.max(0, Math.min(text.length, cursorPos));
  const rawFirst = text.slice(0, clamped);
  const rawSecond = text.slice(clamped);
  return {
    firstText: rawFirst.replace(/[ \t\n]+$/g, ''),
    secondText: rawSecond.replace(/^[ \t\n]+/g, ''),
  };
}

export function splitTextAtMidpoint(text: string): {
  firstText: string;
  secondText: string;
} {
  const lines = text.split('\n');
  if (lines.length > 1) {
    const midLine = Math.ceil(lines.length / 2);
    return {
      firstText: lines.slice(0, midLine).join('\n').trimEnd(),
      secondText: lines.slice(midLine).join('\n').trimStart(),
    };
  }

  const trimmed = text.trim();
  const words = trimmed.split(/\s+/);
  if (words.length > 1) {
    const midWord = Math.ceil(words.length / 2);
    return {
      firstText: words.slice(0, midWord).join(' '),
      secondText: words.slice(midWord).join(' '),
    };
  }

  if (trimmed.length > 1) {
    const midChar = Math.ceil(trimmed.length / 2);
    return {
      firstText: trimmed.slice(0, midChar),
      secondText: trimmed.slice(midChar),
    };
  }

  return { firstText: text, secondText: '' };
}

export function splitTextByPunctuation(text: string): {
  firstText: string;
  secondText: string;
} {
  if (text.includes('\n')) {
    const mid = text.length / 2;
    let bestNewlineIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < text.length; i += 1) {
      if (text[i] === '\n') {
        const dist = Math.abs(i - mid);
        if (dist < bestDist) {
          bestDist = dist;
          bestNewlineIdx = i;
        }
      }
    }
    if (bestNewlineIdx > 0 && bestNewlineIdx < text.length - 1) {
      return splitTextAtPosition(text, bestNewlineIdx);
    }
  }

  const minPos = Math.floor(text.length * 0.2);
  const maxPos = Math.ceil(text.length * 0.8);
  const mid = text.length / 2;
  const candidates: number[] = [];

  // Cut right after punctuation + whitespace
  const punctRegex = /[,.;:?!—]\s+/g;
  let match: RegExpExecArray | null;
  while ((match = punctRegex.exec(text)) !== null) {
    const cutIdx = match.index + 1;
    if (cutIdx >= minPos && cutIdx <= maxPos) {
      candidates.push(cutIdx);
    }
  }

  // Or cut before natural Indonesian conjunctions if no punctuation candidate
  if (candidates.length === 0) {
    const conjRegex = /\s+(?:dan|atau|tapi|tetapi|yang|untuk|karena|lalu|namun|sehingga)\s+/gi;
    while ((match = conjRegex.exec(text)) !== null) {
      const cutIdx = match.index;
      if (cutIdx >= minPos && cutIdx <= maxPos) {
        candidates.push(cutIdx);
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    return splitTextAtPosition(text, candidates[0]);
  }

  return splitTextAtMidpoint(text);
}

export function getWordBoundaryOffsets(text: string): number[] {
  const offsets: number[] = [];
  const regex = /\s+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > 0 && match.index + match[0].length < text.length) {
      offsets.push(match.index);
    }
  }
  return offsets;
}

export function calculateSplitTimestamps(
  startTime: string,
  endTime: string,
  firstText: string,
  secondText: string,
  timingMode: SplitTimingMode = 'proportional',
  gapMs = 1
): { firstEnd: string; secondStart: string } {
  const startMs = parseLenientTimestampToMs(startTime);
  const endMs = parseLenientTimestampToMs(endTime);

  if (startMs === null || endMs === null || endMs <= startMs + 2) {
    return { firstEnd: endTime, secondStart: startTime };
  }

  const totalDur = endMs - startMs;
  const safeGap = Math.max(0, Math.min(gapMs, Math.floor(totalDur / 3)));
  const available = Math.max(2, totalDur - safeGap);

  let firstDur: number;
  if (timingMode === 'proportional') {
    const len1 = Math.max(1, firstText.replace(/\s+/g, '').length);
    const len2 = Math.max(1, secondText.replace(/\s+/g, '').length);
    const rawRatio = len1 / (len1 + len2);
    const clampedRatio = Math.max(0.15, Math.min(0.85, rawRatio));
    firstDur = Math.max(1, Math.round(available * clampedRatio));
  } else {
    firstDur = Math.max(1, Math.ceil(available / 2));
  }

  const firstEndMs = Math.min(endMs - 1, startMs + firstDur);
  const secondStartMs = Math.min(endMs, firstEndMs + safeGap);

  return {
    firstEnd: formatMsToTimestamp(firstEndMs),
    secondStart: formatMsToTimestamp(secondStartMs),
  };
}

export interface SplitCueOptions {
  mode?: Exclude<SplitTextMode, 'manual'>;
  cursorPos?: number;
  timingMode?: SplitTimingMode;
  gapMs?: number;
}

export function splitCueCustom(
  cues: SrtCue[],
  id: string,
  options: SplitCueOptions = {}
): SrtCue[] {
  const idx = cues.findIndex((c) => c.id === id);
  if (idx === -1) return cues;
  const cue = cues[idx];

  const mode = options.mode ?? 'midpoint';
  const timingMode = options.timingMode ?? 'proportional';
  const gapMs = options.gapMs ?? 1;

  let splitTexts: { firstText: string; secondText: string };
  if (mode === 'cursor' && typeof options.cursorPos === 'number') {
    splitTexts = splitTextAtPosition(cue.text, options.cursorPos);
  } else if (mode === 'punctuation') {
    splitTexts = splitTextByPunctuation(cue.text);
  } else {
    splitTexts = splitTextAtMidpoint(cue.text);
  }

  const { firstEnd, secondStart } = calculateSplitTimestamps(
    cue.startTime,
    cue.endTime,
    splitTexts.firstText,
    splitTexts.secondText,
    timingMode,
    gapMs
  );

  const firstCue: SrtCue = {
    ...cue,
    endTime: firstEnd,
    text: splitTexts.firstText,
  };

  const secondCue: SrtCue = {
    id: createCueId(),
    index: cue.index + 1,
    startTime: secondStart,
    endTime: cue.endTime,
    text: splitTexts.secondText,
  };

  const result = [
    ...cues.slice(0, idx),
    firstCue,
    secondCue,
    ...cues.slice(idx + 1),
  ];

  return result.map((c, i) => ({ ...c, index: i + 1 }));
}

export function splitCueAtMidpoint(cues: SrtCue[], id: string): SrtCue[] {
  return splitCueCustom(cues, id, {
    mode: 'midpoint',
    timingMode: 'equal',
    gapMs: 1,
  });
}

export function mergeCueWithNext(cues: SrtCue[], id: string): SrtCue[] {
  const idx = cues.findIndex((c) => c.id === id);
  if (idx === -1 || idx >= cues.length - 1) return cues;

  const current = cues[idx];
  const next = cues[idx + 1];

  const mergedText = [current.text.trim(), next.text.trim()]
    .filter(Boolean)
    .join('\n');

  const merged: SrtCue = {
    ...current,
    endTime: next.endTime,
    text: mergedText,
  };

  const result = [
    ...cues.slice(0, idx),
    merged,
    ...cues.slice(idx + 2),
  ];

  return result.map((c, i) => ({ ...c, index: i + 1 }));
}

export function formatDurationCompact(ms: number | null): string {
  if (ms === null) return '—';
  const seconds = ms / 1000;
  return `${seconds.toFixed(2)} dtk`;
}

export function sortCuesByStartTime(cues: SrtCue[]): SrtCue[] {
  const sorted = [...cues].sort((a, b) => {
    const aMs = parseLenientTimestampToMs(a.startTime);
    const bMs = parseLenientTimestampToMs(b.startTime);
    if (aMs === null && bMs === null) return 0;
    if (aMs === null) return 1;
    if (bMs === null) return -1;
    return aMs - bMs;
  });
  return sorted.map((c, i) => ({ ...c, index: i + 1 }));
}

export interface TimestampParts {
  hours: number;
  minutes: number;
  seconds: number;
  ms: number;
}

export function decomposeTimestamp(raw: string): TimestampParts | null {
  const totalMs = parseLenientTimestampToMs(raw);
  if (totalMs === null) return null;
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.floor((totalMs % 3_600_000) / 60_000);
  const seconds = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return { hours, minutes, seconds, ms };
}

export function composeTimestamp(parts: TimestampParts): string {
  const hours = Math.max(0, Math.min(999, Math.floor(parts.hours || 0)));
  const minutes = Math.max(0, Math.min(59, Math.floor(parts.minutes || 0)));
  const seconds = Math.max(0, Math.min(59, Math.floor(parts.seconds || 0)));
  const ms = Math.max(0, Math.min(999, Math.floor(parts.ms || 0)));
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function nudgeCueTimestamp(
  cue: SrtCue,
  field: 'startTime' | 'endTime',
  deltaMs: number
): SrtCue {
  const currentMs = parseLenientTimestampToMs(cue[field]);
  const baseMs = currentMs ?? 0;
  const nextMs = Math.max(0, baseMs + deltaMs);
  return {
    ...cue,
    [field]: formatMsToTimestamp(nextMs),
  };
}

export function shiftSingleCue(cue: SrtCue, deltaMs: number): SrtCue {
  const startMs = parseLenientTimestampToMs(cue.startTime);
  const endMs = parseLenientTimestampToMs(cue.endTime);
  if (startMs === null && endMs === null) return cue;

  const nextStart =
    startMs !== null ? formatMsToTimestamp(Math.max(0, startMs + deltaMs)) : cue.startTime;
  const nextEnd =
    endMs !== null ? formatMsToTimestamp(Math.max(0, endMs + deltaMs)) : cue.endTime;

  return {
    ...cue,
    startTime: nextStart,
    endTime: nextEnd,
  };
}

export function setCueDurationMs(cue: SrtCue, durationMs: number): SrtCue {
  const startMs = parseLenientTimestampToMs(cue.startTime);
  if (startMs === null || durationMs <= 0) return cue;
  return {
    ...cue,
    startTime: formatMsToTimestamp(startMs),
    endTime: formatMsToTimestamp(startMs + Math.round(durationMs)),
  };
}


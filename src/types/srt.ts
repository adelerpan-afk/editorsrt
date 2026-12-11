export interface SrtCue {
  id: string;
  index: number;
  startTime: string;
  endTime: string;
  text: string;
}

export type IssueType = 'format' | 'range' | 'overlap' | 'empty' | 'cps';
export type IssueSeverity = 'error' | 'warning';

export interface CueIssue {
  type: IssueType;
  severity: IssueSeverity;
  message: string;
}

export interface AnalyzedCue extends SrtCue {
  startMs: number | null;
  endMs: number | null;
  isStrictStart: boolean;
  isStrictEnd: boolean;
  durationMs: number | null;
  charCount: number;
  lineCount: number;
  cps: number | null;
  issues: CueIssue[];
  hasError: boolean;
  hasWarning: boolean;
}

export type FilterMode = 'all' | 'issues';

export type SplitTextMode = 'cursor' | 'midpoint' | 'punctuation' | 'manual';
export type SplitTimingMode = 'proportional' | 'equal';

export interface SplitSettings {
  textMode: SplitTextMode;
  timingMode: SplitTimingMode;
  gapMs: number;
}

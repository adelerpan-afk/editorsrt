import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCues,
  calculateSplitTimestamps,
  composeTimestamp,
  decomposeTimestamp,
  findAndReplaceCues,
  formatMsToTimestamp,
  getWordBoundaryOffsets,
  insertCueAfter,
  isStrictTimestamp,
  mergeCueWithNext,
  normalizeAllCueFormats,
  normalizeTimestamp,
  nudgeCueTimestamp,
  parseLenientTimestampToMs,
  parseSrt,
  serializeSrt,
  setCueDurationMs,
  shiftCuesTime,
  shiftSingleCue,
  sortCuesByStartTime,
  splitCueAtMidpoint,
  splitCueCustom,
  splitTextAtPosition,
  splitTextByPunctuation,
} from './srt';
import { SAMPLE_SRT_CONTENT } from '../data/sampleSrt';

test('parseSrt parses sample SRT with 54 cues including malformed timestamps', () => {
  const { cues, ignoredBlocks } = parseSrt(SAMPLE_SRT_CONTENT);
  assert.equal(cues.length, 54);
  assert.equal(ignoredBlocks, 0);
  assert.equal(cues[0].startTime, '00:00:00,000');
  assert.equal(cues[0].endTime, '00:00:02,150');
  assert.equal(cues[0].text, 'Kamu mempunyai sebuah bengkel motor.');
  assert.equal(
    cues[3].text,
    'memperbaiki motor yang mogok atau\nsekadar servis rutin.'
  );
  assert.equal(cues[10].endTime, '00:00:315,300');
});

test('timestamp validation & normalization handles strict, 2-digit ms, and invalid seconds', () => {
  assert.equal(isStrictTimestamp('00:00:10,000'), true);
  assert.equal(isStrictTimestamp('00:00:10,00'), false);
  assert.equal(isStrictTimestamp('00:00:315,300'), false);

  assert.equal(parseLenientTimestampToMs('00:00:10,00'), 10_000);
  assert.equal(parseLenientTimestampToMs('00:00:315,300'), null);
  assert.equal(normalizeTimestamp('00:00:10,00'), '00:00:10,000');
  assert.equal(normalizeTimestamp('00:00:16.5'), '00:00:16,500');
  assert.equal(formatMsToTimestamp(65_432), '00:01:05,432');
});

test('analyzeCues detects format errors, inverted ranges, and overlaps in sample SRT', () => {
  const { cues } = parseSrt(SAMPLE_SRT_CONTENT);
  const analyzed = analyzeCues(cues);

  // Cue 4 (index 3) has 00:00:10,00
  assert.equal(analyzed[3].hasError, true);
  assert.ok(analyzed[3].issues.some((i) => i.type === 'format'));

  // Cue 6 (index 5) has 00:00:16,00
  assert.equal(analyzed[5].hasError, true);
  assert.ok(analyzed[5].issues.some((i) => i.type === 'format'));

  // Cue 9 (index 8) has 00:00:25,700 --> 00:00:25,650 (inverted AND overlaps cue 8)
  assert.equal(analyzed[8].hasError, true);
  assert.ok(analyzed[8].issues.some((i) => i.type === 'range'));
  assert.ok(analyzed[8].issues.some((i) => i.type === 'overlap'));

  // Cue 11 (index 10) has 00:00:315,300
  assert.equal(analyzed[10].hasError, true);
  assert.ok(analyzed[10].issues.some((i) => i.type === 'format'));
});

test('normalizeAllCueFormats upgrades lenient timestamps like ,00 to ,000', () => {
  const { cues } = parseSrt(SAMPLE_SRT_CONTENT);
  const { cues: normalized, fixedCount } = normalizeAllCueFormats(cues);
  assert.ok(fixedCount >= 2);
  assert.equal(normalized[3].endTime, '00:00:10,000');
  assert.equal(normalized[5].startTime, '00:00:16,000');
});

test('shiftCuesTime shifts valid timestamps and clamps at zero', () => {
  const { cues } = parseSrt(
    `1\n00:00:01,000 --> 00:00:03,000\nBaris satu\n\n2\n00:00:04,500 --> 00:00:06,000\nBaris dua`
  );
  const shiftedForward = shiftCuesTime(cues, 1500);
  assert.equal(shiftedForward[0].startTime, '00:00:02,500');
  assert.equal(shiftedForward[0].endTime, '00:00:04,500');
  assert.equal(shiftedForward[1].startTime, '00:00:06,000');

  const shiftedBack = shiftCuesTime(cues, -2000);
  assert.equal(shiftedBack[0].startTime, '00:00:00,000');
  assert.equal(shiftedBack[0].endTime, '00:00:01,000');
});

test('findAndReplaceCues replaces case-insensitively or sensitively and reports count', () => {
  const { cues } = parseSrt(
    `1\n00:00:00,000 --> 00:00:02,000\nSi Udin di bengkel.\n\n2\n00:00:02,500 --> 00:00:04,000\nudin sedang istirahat.`
  );
  const insensitive = findAndReplaceCues(cues, 'udin', 'Budi', {
    caseSensitive: false,
  });
  assert.equal(insensitive.replacedCount, 2);
  assert.equal(insensitive.cues[0].text, 'Si Budi di bengkel.');
  assert.equal(insensitive.cues[1].text, 'Budi sedang istirahat.');

  const sensitive = findAndReplaceCues(cues, 'Udin', 'Budi', {
    caseSensitive: true,
  });
  assert.equal(sensitive.replacedCount, 1);
});

test('insert, split, merge, sort, and serialize work cleanly end-to-end', () => {
  const { cues } = parseSrt(
    `1\n00:00:04,000 --> 00:00:08,000\nKalimat pertama\nKalimat kedua`
  );
  const split = splitCueAtMidpoint(cues, cues[0].id);
  assert.equal(split.length, 2);
  assert.equal(split[0].text, 'Kalimat pertama');
  assert.equal(split[1].text, 'Kalimat kedua');
  assert.equal(split[0].endTime, '00:00:06,000');
  assert.equal(split[1].startTime, '00:00:06,001');

  const merged = mergeCueWithNext(split, split[0].id);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].startTime, '00:00:04,000');
  assert.equal(merged[0].endTime, '00:00:08,000');
  assert.equal(merged[0].text, 'Kalimat pertama\nKalimat kedua');

  const inserted = insertCueAfter(merged, merged[0].id);
  assert.equal(inserted.length, 2);
  assert.equal(inserted[1].startTime, '00:00:08,100');

  const swapped = [inserted[1], inserted[0]];
  const sorted = sortCuesByStartTime(swapped);
  assert.equal(sorted[0].startTime, '00:00:04,000');
  assert.equal(sorted[0].index, 1);
  assert.equal(sorted[1].index, 2);

  const srtOut = serializeSrt(sorted);
  assert.ok(srtOut.includes('1\n00:00:04,000 --> 00:00:08,000\nKalimat pertama\nKalimat kedua'));
});

test('per-row time helpers decompose, compose, nudge, shift, and set duration cleanly', () => {
  const parts = decomposeTimestamp('01:02:03,450');
  assert.deepEqual(parts, { hours: 1, minutes: 2, seconds: 3, ms: 450 });
  assert.equal(composeTimestamp({ hours: 1, minutes: 2, seconds: 3, ms: 450 }), '01:02:03,450');
  assert.equal(composeTimestamp({ hours: 0, minutes: 75, seconds: 90, ms: 1200 }), '00:59:59,999');

  const baseCue = {
    id: 'c1',
    index: 1,
    startTime: '00:00:02,000',
    endTime: '00:00:04,000',
    text: 'Contoh baris',
  };

  const nudgedStart = nudgeCueTimestamp(baseCue, 'startTime', -500);
  assert.equal(nudgedStart.startTime, '00:00:01,500');
  assert.equal(nudgedStart.endTime, '00:00:04,000');

  const nudgedEnd = nudgeCueTimestamp(baseCue, 'endTime', 250);
  assert.equal(nudgedEnd.endTime, '00:00:04,250');

  const shifted = shiftSingleCue(baseCue, 1000);
  assert.equal(shifted.startTime, '00:00:03,000');
  assert.equal(shifted.endTime, '00:00:05,000');

  const durationSet = setCueDurationMs(baseCue, 2750);
  assert.equal(durationSet.startTime, '00:00:02,000');
  assert.equal(durationSet.endTime, '00:00:04,750');
});

test('custom split helpers handle cursor position, punctuation, proportional timing, and gap', () => {
  const text = 'Kamu mempunyai sebuah bengkel motor.';
  // Cut right after "Kamu mempunyai " (index 15)
  const atCursor = splitTextAtPosition(text, 15);
  assert.equal(atCursor.firstText, 'Kamu mempunyai');
  assert.equal(atCursor.secondText, 'sebuah bengkel motor.');

  // Punctuation split prefers comma near center
  const commaSplit = splitTextByPunctuation(
    'Bagi kamu, bau oli dan suara mesin sangat khas.'
  );
  assert.equal(commaSplit.firstText, 'Bagi kamu,');
  assert.equal(commaSplit.secondText, 'bau oli dan suara mesin sangat khas.');

  // Word boundaries
  assert.deepEqual(getWordBoundaryOffsets('Satu dua tiga'), [4, 8]);

  // Proportional timing gives longer second part more duration
  const propTiming = calculateSplitTimestamps(
    '00:00:00,000',
    '00:00:04,000',
    'Hai',
    'Selamat datang di bengkel kami',
    'proportional',
    50
  );
  const firstEndMs = parseLenientTimestampToMs(propTiming.firstEnd);
  const secondStartMs = parseLenientTimestampToMs(propTiming.secondStart);
  assert.ok(firstEndMs !== null && secondStartMs !== null);
  assert.equal(secondStartMs - firstEndMs, 50);
  assert.ok(firstEndMs < 2000);

  // Full cue custom split at cursor
  const baseCue = {
    id: 'c1',
    index: 1,
    startTime: '00:00:00,000',
    endTime: '00:00:03,000',
    text,
  };
  const splitCues = splitCueCustom([baseCue], 'c1', {
    mode: 'cursor',
    cursorPos: 15,
    timingMode: 'equal',
    gapMs: 100,
  });
  assert.equal(splitCues.length, 2);
  assert.equal(splitCues[0].text, 'Kamu mempunyai');
  assert.equal(splitCues[1].text, 'sebuah bengkel motor.');
  assert.equal(splitCues[0].endTime, '00:00:01,450');
  assert.equal(splitCues[1].startTime, '00:00:01,550');
});



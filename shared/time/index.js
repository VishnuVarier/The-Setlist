// Parse "m:ss", "h:mm:ss" or plain seconds into total seconds.
// Extra seconds/minutes carry over, so "0:61" or "61" both mean 61 seconds (shown as 1:01).
export function parseDuration(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!/^\d+(:\d+){0,2}$/.test(text)) {
    throw new Error('Duration must look like 3:45 (minutes:seconds)');
  }
  const parts = text.split(':').map(Number);
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

// Format total seconds as m:ss or h:mm:ss when an hour is reached.
export function formatDuration(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0)
    throw new Error('Duration must be a non-negative integer');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
    : `${minutes}:${String(remaining).padStart(2, '0')}`;
}

// Format total seconds in words: "3 min 0 sec", or "1 h 2 min 5 sec" from an hour.
export function formatDurationWords(seconds) {
  if (!Number.isInteger(seconds) || seconds < 0)
    throw new Error('Duration must be a non-negative integer');
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  const text = `${minutes} min ${remaining} sec`;
  return hours ? `${hours} h ${text}` : text;
}

// Describe a setlist's total length: "Duration not set", "12 min 30 sec",
// or "12 min 30 sec + 2 without duration".
export function formatSetlistDuration(knownSeconds, songCount, withoutDurationCount) {
  const songsWithDuration = songCount - withoutDurationCount;
  if (songsWithDuration <= 0) return 'Duration not set';
  const total = formatDurationWords(knownSeconds);
  if (!withoutDurationCount) return total;
  return `${total} + ${withoutDurationCount} without duration`;
}

// Split total seconds into the two duration boxes: { minutes: "3", seconds: "05" } (empty when unset).
export function durationToParts(totalSeconds) {
  if (totalSeconds === undefined || totalSeconds === null) return { minutes: '', seconds: '' };
  return {
    minutes: String(Math.floor(totalSeconds / 60)),
    seconds: String(totalSeconds % 60).padStart(2, '0'),
  };
}

// Turn the minutes and seconds boxes into total seconds.
// Both empty = null (not set). Empty minutes count as 0. Throws a readable error when out of range.
export function durationFromParts(minutes, seconds) {
  const minText = String(minutes ?? '').trim();
  const secText = String(seconds ?? '').trim();
  if (!minText && !secText) return null;
  if ((minText && !/^\d+$/.test(minText)) || (secText && !/^\d+$/.test(secText))) {
    throw new Error('Duration must use digits only');
  }
  const mins = minText ? Number(minText) : 0;
  const secs = secText ? Number(secText) : 0;
  if (mins > 999) throw new Error('Minutes must be 0 to 999');
  if (secs > 59) throw new Error('Seconds must be 0 to 59');
  return mins * 60 + secs;
}

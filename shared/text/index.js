// Return "1 song" / "2 songs": the count plus the word, adding "s" unless the count is 1.
export function pluralize(count, word, pluralWord = `${word}s`) {
  const label = count === 1 ? word : pluralWord;
  return `${count} ${label}`;
}

// Return the text with its first letter in capitals, e.g. "guitar" -> "Guitar".
export function capitalize(text) {
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Tidy an instrument name: trim, single spaces, "Title Case" ("acoustic  guitar" -> "Acoustic Guitar").
export function formatInstrumentName(name) {
  return String(name || '')
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// Return why an instrument name is not allowed, or '' when it is fine (checks the tidied name).
export function instrumentNameProblem(name, existing = []) {
  const clean = formatInstrumentName(name);
  if (!clean) return 'Type an instrument name.';
  if (clean.length > 30) return 'Instrument names can be at most 30 characters.';
  if (!/^[A-Za-z0-9 -]+$/.test(clean)) return 'Use only letters, digits, spaces and hyphens.';
  if (existing.some((item) => item.toLowerCase() === clean.toLowerCase())) {
    return `${clean} is already in the list.`;
  }
  return '';
}

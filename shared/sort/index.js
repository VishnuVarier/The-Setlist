// FILE: shared/sort/index.js
// PURPOSE: The one place for display ordering (tabs, performers, instrument names).
//          Every helper returns a sorted copy and never changes the array it is given.

// Case-insensitive, accent-insensitive, and "Guitar 2" before "Guitar 10".
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

// Compare two texts for display order (spaces at the ends are ignored).
export function compareText(a, b) {
  return collator.compare(String(a ?? '').trim(), String(b ?? '').trim());
}

// Compare two keys: numbers by size, everything else as text.
function compareKey(a, b) {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return compareText(a, b);
}

// Return a sorted copy. keys(item) returns the values to compare in turn; when every key
// is equal the original position decides, so the order never flickers.
export function sortByKeys(items, keys) {
  const entries = (items || []).map((item, index) => ({ item, index, keys: keys(item) }));
  entries.sort((first, second) => {
    for (let position = 0; position < first.keys.length; position++) {
      const result = compareKey(first.keys[position], second.keys[position]);
      if (result !== 0) {
        return result;
      }
    }
    return first.index - second.index;
  });
  return entries.map((entry) => entry.item);
}

// Sort texts such as instrument names alphabetically (a copy).
export function sortTexts(texts) {
  return sortByKeys(texts, (text) => [text]);
}

// Sort performers by name, then instrument, then user id; rows without a name go last.
// describe(item) returns { name, instrument, id }.
export function sortPerformers(items, describe) {
  return sortByKeys(items, (item) => {
    const { name = '', instrument = '', id = '' } = describe(item);
    const blank = String(name).trim() ? 0 : 1;
    return [blank, name, instrument, id];
  });
}

// Where each kind of tab goes inside one instrument: named performers, then unassigned, then former.
export const TAB_KIND_ORDER = { performer: 0, unassigned: 1, former: 2 };

// Sort notation tabs by instrument, then kind, then performer name, then performer id.
// describe(tab) returns { instrument, kind, performerName, performerId }.
export function sortTabs(tabs, describe) {
  return sortByKeys(tabs, (tab) => {
    const {
      instrument = '',
      kind = 'performer',
      performerName = '',
      performerId = '',
    } = describe(tab);
    return [instrument, TAB_KIND_ORDER[kind] ?? 0, performerName, performerId];
  });
}

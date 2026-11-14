// FILE: shared/songs/index.js
// PURPOSE: Song helpers shared by client and server: section types, divider groups and song search.

// Every section type the server accepts ("other" is kept only for older sections).
export const SECTION_TYPES = [
  'verse',
  'chorus',
  'bridge',
  'instrumental',
  'intro',
  'outro',
  'other',
  'divider',
];

// The types offered in the "Type" dropdown for new sections ("other" is no longer offered).
export const NEW_SECTION_TYPES = [
  'verse',
  'chorus',
  'bridge',
  'instrumental',
  'intro',
  'outro',
  'divider',
];

// Turn the flat section list into groups: sections before the first divider form an unnamed
// group (left out when empty); every divider starts a named group up to the next divider.
// Each item keeps its flat index so moving, saving and deleting still use the flat list.
export function groupSections(sections) {
  const groups = [];
  let current = { divider: null, dividerIndex: -1, items: [] };
  (sections || []).forEach((section, index) => {
    if (section.type === 'divider') {
      if (current.divider || current.items.length) {
        groups.push(current);
      }
      current = { divider: section, dividerIndex: index, items: [] };
      return;
    }
    current.items.push({ section, index });
  });
  if (current.divider || current.items.length) {
    groups.push(current);
  }
  return groups;
}

// True when every word of the query appears in the song's title, artist, key, performers,
// instruments or song titles (dividers); upper and lower case are ignored.
export function songMatchesQuery(song, query) {
  const words = String(query || '')
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const searchable = [song.title, song.artist || '', song.originalKey];
  for (const performer of song.lineup || []) {
    // Raw user ids are never searched; only populated names are.
    const name = typeof performer.userId === 'string' ? '' : performer.userId?.name || '';
    searchable.push(name);
    searchable.push(performer.instrument);
  }
  for (const view of song.views || []) {
    for (const section of view.sections || []) {
      if (section.type === 'divider') {
        searchable.push(section.customTitle || '');
      }
    }
  }
  const text = searchable.join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}

// ---- Performers, lineup changes and notation tabs ----

// A lineup entry's user id as a plain string (works for an id or a populated { _id } object).
function entryId(entry) {
  const value = entry?.userId;
  if (value && typeof value === 'object') {
    return String(value._id ?? '');
  }
  return String(value ?? '');
}

// True when two instrument names are the same, ignoring upper/lower case and outer spaces.
function sameName(a, b) {
  return (
    String(a || '')
      .trim()
      .toLowerCase() ===
    String(b || '')
      .trim()
      .toLowerCase()
  );
}

// How many different people are in a lineup (one person on two instruments counts once).
export function countDistinctPerformers(lineup) {
  return new Set((lineup || []).map(entryId).filter(Boolean)).size;
}

// True when (instrument, performerId) is listed in removedNotations.
export function isNotationRemoved(removedNotations, instrument, performerId) {
  return (removedNotations || []).some(
    (item) => item.performerId === performerId && sameName(item.instrument, instrument),
  );
}

// Find instrument changes between two lineups: for each performer, exactly one entry removed and
// exactly one added is a move { performerId, from, to }. Anything else is not a move.
export function lineupMoves(oldLineup, newLineup) {
  const people = new Set([...(oldLineup || []), ...(newLineup || [])].map(entryId));
  const moves = [];
  for (const performerId of people) {
    const before = (oldLineup || []).filter((entry) => entryId(entry) === performerId);
    const after = (newLineup || []).filter((entry) => entryId(entry) === performerId);
    const removed = before.filter(
      (entry) => !after.some((e) => sameName(e.instrument, entry.instrument)),
    );
    const added = after.filter(
      (entry) => !before.some((e) => sameName(e.instrument, entry.instrument)),
    );
    if (removed.length === 1 && added.length === 1) {
      moves.push({ performerId, from: removed[0].instrument, to: added[0].instrument });
    }
  }
  return moves;
}

// Plan a lineup save: views follow instrument changes (never overwriting a view with content),
// removedNotations entries move along, and entries no longer in the lineup are dropped.
// Works on plain copies; typeOf(instrument) gives the chart type of the moved view.
// Returns { views, removedNotations, moved, conflicts }.
export function applyLineupChange({ oldLineup, newLineup, views, removedNotations, typeOf }) {
  let nextViews = [...(views || [])];
  let nextRemoved = [...(removedNotations || [])];
  const moved = [];
  const conflicts = [];
  for (const move of lineupMoves(oldLineup, newLineup)) {
    const { performerId, from, to } = move;
    const source = nextViews.find(
      (view) => view.performerId === performerId && sameName(view.instrument, from),
    );
    const target = nextViews.find(
      (view) => view.performerId === performerId && sameName(view.instrument, to),
    );
    if (source && target && (target.sections || []).length) {
      // The new instrument already has content: leave the old view where it is.
      conflicts.push(move);
      continue;
    }
    if (source) {
      nextViews = nextViews
        .filter((view) => view !== target)
        .map((view) =>
          view === source
            ? { ...view, instrument: to, type: typeOf ? typeOf(to) : view.type }
            : view,
        );
      moved.push(move);
    }
    nextRemoved = nextRemoved.map((item) =>
      item.performerId === performerId && sameName(item.instrument, from)
        ? { ...item, instrument: to }
        : item,
    );
  }
  // An entry that left the lineup no longer needs a removedNotations entry.
  nextRemoved = nextRemoved.filter((item) =>
    (newLineup || []).some(
      (entry) => entryId(entry) === item.performerId && sameName(entry.instrument, item.instrument),
    ),
  );
  return { views: nextViews, removedNotations: nextRemoved, moved, conflicts };
}

// Work out the notation tabs of a song (no names or sorting; the client adds those).
// kind: 'performer' (a lineup entry), 'unassigned' (a legacy view without performerId shared by
// several performers) or 'stranded' (a view whose performer/instrument pair is not in the lineup).
// An entry in removedNotations has no tab unless a saved view exists (the view wins).
// Unassigned tabs show to admins and that instrument's performers; stranded ones to admins and
// their own performer. Returns [{ instrument, performerId, view, kind, adoptedLegacy }].
export function buildNotationTabs({
  lineup,
  views,
  removedNotations,
  viewerId = '',
  isAdmin = false,
}) {
  const allViews = views || [];
  const instruments = [];
  for (const name of [
    ...(lineup || []).map((e) => e.instrument),
    ...allViews.map((v) => v.instrument),
  ]) {
    if (!instruments.some((item) => sameName(item, name))) {
      instruments.push(name);
    }
  }
  const tabs = [];
  for (const instrument of instruments) {
    const performers = [
      ...new Set(
        (lineup || []).filter((entry) => sameName(entry.instrument, instrument)).map(entryId),
      ),
    ];
    const ownViews = allViews.filter((view) => sameName(view.instrument, instrument));
    const legacy = ownViews.find((view) => !view.performerId);
    let legacyUsed = false;
    for (const performerId of performers) {
      const own = ownViews.find((view) => view.performerId === performerId);
      if (own) {
        tabs.push({ instrument, performerId, view: own, kind: 'performer', adoptedLegacy: false });
      } else if (legacy && performers.length === 1) {
        // The only performer gets the legacy view as their tab.
        tabs.push({
          instrument,
          performerId,
          view: legacy,
          kind: 'performer',
          adoptedLegacy: true,
        });
        legacyUsed = true;
      } else if (!isNotationRemoved(removedNotations, instrument, performerId)) {
        tabs.push({ instrument, performerId, view: null, kind: 'performer', adoptedLegacy: false });
      }
    }
    const seesUnassigned = isAdmin || performers.includes(viewerId);
    if (legacy && !legacyUsed && (legacy.sections || []).length && seesUnassigned) {
      tabs.push({
        instrument,
        performerId: '',
        view: legacy,
        kind: 'unassigned',
        adoptedLegacy: false,
      });
    }
    for (const view of ownViews) {
      const stranded = view.performerId && !performers.includes(view.performerId);
      if (stranded && (isAdmin || view.performerId === viewerId)) {
        tabs.push({
          instrument: view.instrument,
          performerId: view.performerId,
          view,
          kind: 'stranded',
          adoptedLegacy: false,
        });
      }
    }
  }
  return tabs;
}

import { Song } from '../models/Song.js';
import { Band } from '../models/Band.js';
import { Setlist } from '../models/Setlist.js';
import { AppError } from '../middleware/errorHandler.js';
import { can, type Role } from '../permissions.js';
import { emitSetlistChange } from '../sockets/index.js';
import { randomUUID } from 'node:crypto';
import { wrapCapo } from '@setlist/shared';
import { applyLineupChange } from '@setlist/shared/songs';

type SectionType =
  'verse' | 'chorus' | 'bridge' | 'instrumental' | 'intro' | 'outro' | 'other' | 'divider';
type SongDoc = InstanceType<typeof Song>;
type ChordSettings = { chordMode?: 'sounding' | 'shapes'; writtenCapo?: number };

// A song title (divider) must have a name, and its optional note is at most 120 characters.
function checkDivider(section: {
  type?: string | null;
  customTitle?: string | null;
  notes?: string | null;
}) {
  if (section.type !== 'divider') {
    return;
  }
  if (!(section.customTitle || '').trim()) {
    throw new AppError(400, 'A song title needs a name');
  }
  if ((section.notes || '').length > 120) {
    throw new AppError(400, 'A song title note can be at most 120 characters');
  }
}

// True when a view is the one asked for: same instrument (ignoring case) and same performer.
// An empty performerId means the shared view of the instrument.
function sameView(
  view: { instrument: string; performerId?: string | null },
  instrument: string,
  performerId: string,
) {
  const sameInstrument = view.instrument.toLowerCase() === instrument.toLowerCase();
  return sameInstrument && (view.performerId || '') === performerId;
}

// True when a user plays this instrument in the song's lineup.
function playsInstrument(song: SongDoc, userId: string, instrument: string) {
  return song.lineup.some(
    (item) =>
      item.userId.toString() === userId &&
      item.instrument.toLowerCase() === instrument.toLowerCase(),
  );
}

// Add an empty view (the shared view, or one performer's own tab) and return it.
function addView(song: SongDoc, instrument: string, performerId: string) {
  song.views.push({
    instrument,
    type: defaultViewType(instrument),
    sections: [],
    ...(performerId ? { performerId } : {}),
  });
  return song.views[song.views.length - 1];
}

// Accept either a raw Mongo id or a populated user object and always return the id string.
export function normalizeUserId(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && '_id' in value)
    return String((value as { _id: unknown })._id);
  throw new AppError(400, 'Invalid lineup user id');
}

// Find a song by id.
// Load a song only when the requester belongs to its band.
export async function getSong(id: string, userId: string) {
  const song = await Song.findById(id).populate('lineup.userId', 'name');
  if (!song) throw new AppError(404, 'Song not found');
  await assertSongMember(song.bandId.toString(), userId);
  return song;
}

// List the existing songs that belong to a band.
export function listSongs(bandId: string) {
  // Section music and notes are left out; divider titles stay so the search can find medley parts.
  return Song.find({ bandId })
    .select('-views.sections.content -views.sections.notes')
    .populate('lineup.userId', 'name')
    .sort({ title: 1 });
}

// Find setlists containing a song for the song context links.
export async function listSongSetlists(songId: string, userId: string) {
  const song = await Song.findById(songId);
  if (!song) throw new AppError(404, 'Song not found');
  await assertSongMember(song.bandId.toString(), userId);
  return Setlist.find({ bandId: song.bandId, 'songs.songId': songId }).sort({ date: 1 });
}

// Create a song after the controller validates its input.
export async function createSong(input: Record<string, unknown>, userId: string) {
  const band = await Band.findById(input.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || member.role === 'viewer')
    throw new AppError(403, "You don't have permission to do that.");
  if (input.durationSeconds !== undefined && member.role !== 'admin')
    throw new AppError(403, 'Only admins can set song duration');
  const lineup = (input.lineup as Array<{ userId: string }> | undefined) || [];
  if (
    lineup.some(
      (item) => !band?.members.some((bandMember) => bandMember.userId.toString() === item.userId),
    )
  )
    throw new AppError(400, 'Every performer must belong to the band');
  // Each view's chart type follows its instrument name.
  const views = (
    (input.views as Array<{ instrument: string; sections?: SectionInput[] }> | undefined) || []
  ).map((view) => {
    (view.sections || []).forEach(checkDivider);
    return { ...view, type: defaultViewType(view.instrument) };
  });
  return Song.create({ ...input, views, createdBy: userId });
}

type SectionInput = {
  id: string;
  type: string;
  label: string;
  order: number;
  content: string;
  notes?: string;
  customTitle?: string;
};

// Create or update one view (shared, or a performer's tab) without touching the other views.
export async function updateSongView(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  sections: SectionInput[],
  settings: ChordSettings = {},
) {
  sections.forEach(checkDivider);
  const { song, view: existingView } = await loadEditableView(id, userId, instrument, performerId);
  const view = existingView ?? addView(song, instrument, performerId);
  view.set('sections', sections);
  // The chart type always follows the instrument name, whatever the client sent.
  view.type = defaultViewType(instrument);
  applyChordSettings(view, instrument, settings);
  return song.save();
}

// Set the chord mode and written capo of a chord view (the written capo only counts in shapes mode).
function applyChordSettings(
  view: SongDoc['views'][number],
  instrument: string,
  settings: ChordSettings,
) {
  if (settings.chordMode === undefined && settings.writtenCapo === undefined) {
    return;
  }
  if (defaultViewType(instrument) !== 'chords') {
    throw new AppError(400, 'Only chord tabs have a chord mode');
  }
  if (settings.chordMode !== undefined) {
    view.chordMode = settings.chordMode;
  }
  // In "sounding" mode the written capo is ignored.
  if (settings.writtenCapo !== undefined && view.chordMode === 'shapes') {
    view.writtenCapo = wrapCapo(settings.writtenCapo);
  }
}

// Update the song details (title, artist, tempo, lineup, duration, key); only admins may change them.
export async function updateSongStructure(
  id: string,
  userId: string,
  input: {
    title?: string;
    artist?: string;
    tempo?: number | null;
    lineup?: Array<{ userId: string | { _id: unknown }; instrument: string }>;
    durationSeconds?: number | null;
    originalKey?: string;
  },
) {
  const song = await getSong(id, userId);
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || member.role !== 'admin') {
    throw new AppError(403, "You don't have permission to do that.");
  }
  // Build the update with only the fields that were sent.
  const update: { $set: Record<string, unknown>; $unset: Record<string, ''> } = {
    $set: {},
    $unset: {},
  };
  // What happened to notations because of instrument changes (sent back to the client).
  let lineupChanges: {
    moved: Array<{ performerId: string; from: string; to: string }>;
    conflicts: Array<{ performerId: string; from: string; to: string }>;
  } = { moved: [], conflicts: [] };
  if (input.lineup !== undefined) {
    const lineup = input.lineup.map((item) => ({
      userId: normalizeUserId(item.userId),
      instrument: item.instrument,
    }));
    const invalid = lineup.some(
      (item) =>
        !item.instrument ||
        !band?.members.some((bandMember) => bandMember.userId.toString() === item.userId),
    );
    if (invalid) {
      throw new AppError(400, 'Every performer must belong to the band and have an instrument');
    }
    const keys = lineup.map((item) => `${item.userId}|${item.instrument.trim().toLowerCase()}`);
    if (new Set(keys).size !== keys.length) {
      throw new AppError(400, 'A performer can only be listed once per instrument');
    }
    update.$set.lineup = lineup;
    // Notations follow instrument changes, in the same write as the lineup.
    const plan = applyLineupChange({
      oldLineup: song.lineup.map((item) => ({
        userId: normalizeUserId(item.userId),
        instrument: item.instrument,
      })),
      newLineup: lineup,
      views: song.views.map((view) => view.toObject()),
      removedNotations: (song.removedNotations || []).map((item) => ({
        instrument: item.instrument,
        performerId: item.performerId,
      })),
      typeOf: defaultViewType,
    });
    update.$set.views = plan.views;
    update.$set.removedNotations = plan.removedNotations;
    lineupChanges = { moved: plan.moved, conflicts: plan.conflicts };
  }
  if (input.originalKey !== undefined) {
    update.$set.originalKey = input.originalKey;
  }
  if (input.title !== undefined) {
    update.$set.title = input.title;
  }
  if (input.artist !== undefined) {
    // An empty artist means "unknown artist".
    update.$set.artist = input.artist;
  }
  if (input.tempo === null) {
    // null means "clear the tempo".
    update.$unset.tempo = '';
  } else if (input.tempo !== undefined) {
    update.$set.tempo = input.tempo;
  }
  if (input.durationSeconds === null) {
    // null means "clear the duration".
    update.$unset.durationSeconds = '';
  } else if (input.durationSeconds !== undefined) {
    update.$set.durationSeconds = input.durationSeconds;
  }
  // MongoDB rejects empty $set/$unset blocks, so drop whichever one is unused.
  const finalUpdate: Record<string, unknown> = {};
  if (Object.keys(update.$set).length) {
    finalUpdate.$set = update.$set;
  }
  if (Object.keys(update.$unset).length) {
    finalUpdate.$unset = update.$unset;
  }
  const updated = await Song.findByIdAndUpdate(id, finalUpdate, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!updated) throw new AppError(404, 'Song not found');
  return { ...updated.toObject(), lineupChanges };
}

// Load a song and one view for a write. Viewers never; members only their own performer tab of an
// instrument they play; admins any tab (including a former performer's or an unassigned one).
async function loadEditableView(id: string, userId: string, instrument: string, performerId = '') {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'editView'))
    throw new AppError(403, "You don't have permission to do that.");
  // Instrument names are compared ignoring case (old data has "guitar", new data "Guitar").
  const view = song.views.find((item) => sameView(item, instrument, performerId));
  // A view is being written for this tab, so a "removed" entry for it is stale (the view wins).
  // Every caller saves the song afterwards.
  dropRemovedNotation(song, instrument, performerId);
  if (can(member.role as Role, 'editAnyView')) {
    // A new performer tab needs someone who plays this instrument in the lineup;
    // an existing tab of a former performer can still be edited by admins.
    if (performerId && !view && !playsInstrument(song, performerId, instrument)) {
      throw new AppError(400, 'That performer does not play this instrument in this song');
    }
    return { song, view };
  }
  // Members edit only their own performer tab (unassigned legacy views are for admins).
  if (performerId !== userId) {
    throw new AppError(403, 'You can only edit your own tab');
  }
  if (!playsInstrument(song, userId, instrument)) {
    throw new AppError(403, 'You can only edit your assigned instrument view');
  }
  return { song, view };
}

// Remove (instrument, performerId) from removedNotations (on the document; saved by the caller).
function dropRemovedNotation(song: SongDoc, instrument: string, performerId: string) {
  const list = song.removedNotations || [];
  const kept = list.filter(
    (item) =>
      !(
        item.performerId === performerId &&
        item.instrument.toLowerCase() === instrument.toLowerCase()
      ),
  );
  if (kept.length !== list.length) {
    song.set('removedNotations', kept);
  }
}

// Load a song for a notation add/delete/move: admins for anyone, members only for themselves.
async function loadNotationSong(id: string, userId: string, performerId: string) {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'editView')) {
    throw new AppError(403, "You don't have permission to do that.");
  }
  if (!can(member.role as Role, 'editAnyView') && performerId !== userId) {
    throw new AppError(403, 'You can only change your own notations');
  }
  return song;
}

// Delete a performer's notation: removes the view (if any) and, while the pair is in the lineup,
// lists it in removedNotations so no empty tab comes back. Doing it twice changes nothing.
export async function removeNotation(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
) {
  const song = await loadNotationSong(id, userId, performerId);
  const inLineup = playsInstrument(song, performerId, instrument);
  const view = song.views.find((item) => sameView(item, instrument, performerId));
  if (!inLineup && !view) {
    throw new AppError(404, 'That performer has no notation for this instrument');
  }
  if (view) {
    song.set(
      'views',
      song.views.filter((item) => item !== view),
    );
  }
  const listed = (song.removedNotations || []).some((item) =>
    sameView(item, instrument, performerId),
  );
  if (inLineup && !listed) {
    song.removedNotations.push({ instrument, performerId });
  }
  return song.save();
}

// Bring back a deleted notation tab (empty) for a lineup entry. Doing it twice changes nothing.
export async function restoreNotation(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
) {
  const song = await loadNotationSong(id, userId, performerId);
  if (!playsInstrument(song, performerId, instrument)) {
    throw new AppError(400, 'That performer does not play this instrument in this song');
  }
  dropRemovedNotation(song, instrument, performerId);
  return song.save();
}

// Move a performer's notation (e.g. a stranded one) to another instrument they play in the
// lineup. Never overwrites: a target with content is refused (the client offers "Copy to").
export async function moveNotation(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  toInstrument: string,
) {
  const song = await loadNotationSong(id, userId, performerId);
  const source = song.views.find((item) => sameView(item, instrument, performerId));
  if (!source) {
    throw new AppError(404, 'Notation not found');
  }
  const entry = song.lineup.find(
    (item) =>
      item.userId.toString() === performerId &&
      item.instrument.toLowerCase() === toInstrument.toLowerCase(),
  );
  if (!entry) {
    throw new AppError(400, 'That performer does not play this instrument in this song');
  }
  const target = song.views.find((item) => sameView(item, toInstrument, performerId));
  if (target === source) {
    return song;
  }
  if (target?.sections.length) {
    throw new AppError(409, 'That notation already has content; copy the sections instead');
  }
  if (target) {
    song.set(
      'views',
      song.views.filter((item) => item !== target),
    );
  }
  // Everything in the view moves; only the instrument and its chart type change.
  source.instrument = entry.instrument;
  source.type = defaultViewType(entry.instrument);
  dropRemovedNotation(song, entry.instrument, performerId);
  return song.save();
}

// Load a song and check the user may change its capo settings: performers and admins only.
async function loadCapoSong(id: string, userId: string) {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'editView')) {
    throw new AppError(403, "You don't have permission to do that.");
  }
  const performs = song.lineup.some((item) => item.userId.toString() === userId);
  if (!can(member.role as Role, 'editAnyView') && !performs) {
    throw new AppError(403, 'Only performers of this song can change the capo');
  }
  return song;
}

// Move the capo of every guitar tab by one step in one atomic update; each tab wraps on its own
// (11 + 1 = 0, 0 - 1 = 11), so the differences between tabs are kept.
export async function stepLinkedCapo(id: string, userId: string, delta: 1 | -1) {
  const song = await loadCapoSong(id, userId);
  if (song.capoLinked === false) {
    throw new AppError(400, 'Capo changes are not linked for this song');
  }
  const updated = await Song.findOneAndUpdate(
    { _id: id, capoLinked: { $ne: false } },
    [
      {
        $set: {
          views: {
            $map: {
              input: '$views',
              as: 'view',
              in: {
                $cond: [
                  { $regexMatch: { input: '$$view.instrument', regex: 'guitar', options: 'i' } },
                  {
                    $mergeObjects: [
                      '$$view',
                      {
                        // Adding 12 first keeps the number positive before the "mod 12".
                        capo: {
                          $mod: [{ $add: [{ $ifNull: ['$$view.capo', 0] }, delta + 12] }, 12],
                        },
                      },
                    ],
                  },
                  '$$view',
                ],
              },
            },
          },
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true },
  );
  if (!updated) {
    throw new AppError(400, 'Capo changes are not linked for this song');
  }
  return updated;
}

// Give an unassigned (legacy, no performerId) view to a performer of that instrument. Admins may
// pick any performer; members only themselves. A performer tab with content is never replaced.
export async function assignView(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
) {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'editView')) {
    throw new AppError(403, "You don't have permission to do that.");
  }
  if (!can(member.role as Role, 'editAnyView') && performerId !== userId) {
    throw new AppError(403, 'You can only assign a notation to yourself');
  }
  if (!playsInstrument(song, performerId, instrument)) {
    throw new AppError(400, 'That performer does not play this instrument in this song');
  }
  const legacy = song.views.find((item) => sameView(item, instrument, ''));
  if (!legacy) {
    throw new AppError(404, 'There is no unassigned notation for this instrument');
  }
  const existing = song.views.find((item) => sameView(item, instrument, performerId));
  if (existing?.sections.length) {
    throw new AppError(409, 'That performer already has a notation; copy the sections instead');
  }
  // An empty tab of that performer is replaced by the unassigned one (no content is lost).
  if (existing) {
    song.set(
      'views',
      song.views.filter((item) => item !== existing),
    );
  }
  legacy.performerId = performerId;
  return song.save();
}

// Turn "Link capo changes across tabs" on or off for a song.
export async function setCapoLinked(id: string, userId: string, capoLinked: boolean) {
  await loadCapoSong(id, userId);
  return Song.findByIdAndUpdate(id, { $set: { capoLinked } }, { returnDocument: 'after' });
}

// Pick the view type from the instrument name (guitar/keyboard/piano/bass=chords, vocal=lyrics, others=notes).
function defaultViewType(instrument: string) {
  const name = instrument.trim().toLowerCase();
  // "Rhythm Guitar", "Lead Guitar", "Bass Guitar" etc. all play chords.
  const chordWords = ['guitar', 'keyboard', 'piano', 'bass'];
  if (chordWords.some((word) => name.includes(word))) {
    return 'chords';
  }
  if (name.includes('vocal')) {
    return 'lyrics';
  }
  return 'notes';
}

// Set one tab's capo (0 = no capo) and tone (guitar only) and/or its chord mode and written capo
// (chord tabs only), creating the view first if needed.
export async function setGuitarSettings(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  input: { capo?: number; tone?: string } & ChordSettings,
) {
  const { song, view: existingView } = await loadEditableView(id, userId, instrument, performerId);
  const guitarChange = input.capo !== undefined || input.tone !== undefined;
  if (guitarChange && !instrument.toLowerCase().includes('guitar')) {
    throw new AppError(400, 'Only guitar views have a capo and tone');
  }
  const view = existingView ?? addView(song, instrument, performerId);
  applyChordSettings(view, instrument, input);
  if (input.capo !== undefined) {
    // Capo 12 is the same as no capo.
    view.capo = wrapCapo(input.capo);
  }
  if (input.tone !== undefined) {
    // An empty tone clears the note.
    view.tone = input.tone;
  }
  return song.save();
}

// Find one section inside a view or fail with 404.
function findSection(
  view: { sections: Array<{ id?: string | null }> } | undefined,
  sectionId: string,
) {
  const section = view?.sections.find((item) => item.id === sectionId);
  if (!section) throw new AppError(404, 'Section not found');
  return section;
}

// Add a section to the end of a view, creating the view first if it does not exist yet.
export async function addSection(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  input: {
    type: SectionType;
    label?: string;
    content: string;
    notes?: string;
    customTitle?: string;
  },
) {
  checkDivider(input);
  const { song, view: existingView } = await loadEditableView(id, userId, instrument, performerId);
  const view = existingView ?? addView(song, instrument, performerId);
  view.sections.push({
    id: randomUUID(),
    type: input.type,
    label: input.label ?? input.type,
    order: view.sections.length,
    content: input.content,
    notes: input.notes ?? '',
    customTitle: input.customTitle ?? '',
  });
  return song.save();
}

// Change the type, label, content and/or notes of one section.
export async function updateSection(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  sectionId: string,
  input: {
    type?: SectionType;
    label?: string;
    content?: string;
    notes?: string;
    customTitle?: string;
  },
) {
  const { song, view } = await loadEditableView(id, userId, instrument, performerId);
  const section = findSection(view, sectionId) as {
    type?: string | null;
    label?: string | null;
    content?: string | null;
    notes?: string | null;
    customTitle?: string | null;
  };
  if (input.type !== undefined) {
    section.type = input.type;
  }
  if (input.label !== undefined) {
    section.label = input.label;
  }
  if (input.content !== undefined) {
    section.content = input.content;
  }
  if (input.notes !== undefined) {
    section.notes = input.notes;
  }
  if (input.customTitle !== undefined) {
    section.customTitle = input.customTitle;
  }
  // Check the section as it will be saved (e.g. a section just turned into a song title).
  checkDivider(section);
  return song.save();
}

// Remove one section and renumber the rest as 0, 1, 2...
export async function deleteSection(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  sectionId: string,
) {
  const { song, view } = await loadEditableView(id, userId, instrument, performerId);
  findSection(view, sectionId);
  const remaining = view!.sections
    .filter((item) => item.id !== sectionId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((item, index) => ({ ...item.toObject(), order: index }));
  view!.set('sections', remaining);
  return song.save();
}

// Put the sections in the order of the given id list (must list every section once).
export async function reorderSections(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
  sectionIds: string[],
) {
  const { song, view } = await loadEditableView(id, userId, instrument, performerId);
  if (!view) throw new AppError(404, 'View not found');
  const sameIds =
    sectionIds.length === view.sections.length &&
    new Set(sectionIds).size === sectionIds.length &&
    view.sections.every((item) => sectionIds.includes(item.id ?? ''));
  if (!sameIds) throw new AppError(400, 'The list must contain every section id exactly once');
  const reordered = sectionIds.map((sectionId, index) => ({
    ...view.sections.find((item) => item.id === sectionId)!.toObject(),
    order: index,
  }));
  view.set('sections', reordered);
  return song.save();
}

// Delete a song (admin only) and remove it from every setlist of the band.
export async function deleteSong(id: string, userId: string) {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'deleteSong'))
    throw new AppError(403, "You don't have permission to do that.");
  const setlists = await Setlist.find({ bandId: song.bandId, 'songs.songId': id });
  for (const setlist of setlists) {
    const remaining = setlist.songs
      .filter((entry) => entry.songId?.toString() !== id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .map((entry, index) => ({ ...entry.toObject(), order: index }));
    setlist.set('songs', remaining);
    await setlist.save();
    emitSetlistChange(setlist, 'updated');
  }
  await song.deleteOne();
}

// Delete one whole view (shared, a performer's or a former performer's tab) from a song (admin only).
export async function deleteView(
  id: string,
  userId: string,
  instrument: string,
  performerId: string,
) {
  const song = await Song.findById(id);
  if (!song) {
    throw new AppError(404, 'Song not found');
  }
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'deleteView')) {
    throw new AppError(403, "You don't have permission to do that.");
  }
  // Instrument names are compared ignoring case; other performers' tabs are kept.
  const remaining = song.views.filter((item) => !sameView(item, instrument, performerId));
  if (remaining.length === song.views.length) {
    throw new AppError(404, 'Notation not found');
  }
  song.set('views', remaining);
  return song.save();
}

// Song keys are not changed here; setlist entries own transpose values.

// Confirm that a user belongs to the target band.
async function assertSongMember(bandId: string, userId: string) {
  const band = await Band.findOne({ _id: bandId, 'members.userId': userId });
  if (!band) throw new AppError(403, 'You are not a member of this band');
  return band;
}

import { Song } from '../models/Song.js';
import { Band } from '../models/Band.js';
import { Setlist } from '../models/Setlist.js';
import { AppError } from '../middleware/errorHandler.js';
import { can, type Role } from '../permissions.js';
import { emitSetlistChange } from '../sockets/index.js';
import { randomUUID } from 'node:crypto';

type SectionType = 'verse' | 'chorus' | 'bridge' | 'instrumental' | 'intro' | 'outro' | 'other';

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
  return Song.find({ bandId })
    .select('-views')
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
  const views = ((input.views as Array<{ instrument: string }> | undefined) || []).map((view) => ({
    ...view,
    type: defaultViewType(view.instrument),
  }));
  return Song.create({ ...input, views, createdBy: userId });
}

// Update one instrument view without replacing other views.
export async function updateSongView(
  id: string,
  userId: string,
  instrument: string,
  sections: Array<{
    id: string;
    type: string;
    label: string;
    order: number;
    content: string;
    customTitle?: string;
  }>,
  type: string,
) {
  await loadEditableView(id, userId, instrument);
  // The chart type always follows the instrument name, whatever the client sent.
  type = defaultViewType(instrument);
  const updated = await Song.findOneAndUpdate(
    { _id: id, 'views.instrument': instrument },
    { $set: { 'views.$.sections': sections, 'views.$.type': type } },
    { returnDocument: 'after' },
  );
  if (updated) return updated;
  return Song.findByIdAndUpdate(
    id,
    { $push: { views: { instrument, sections, type } } },
    { returnDocument: 'after' },
  );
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
    update.$set.lineup = lineup;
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
  return Song.findByIdAndUpdate(id, finalUpdate, { returnDocument: 'after', runValidators: true });
}

// Load a song for a view write: viewers never, members only for their assigned instrument.
async function loadEditableView(id: string, userId: string, instrument: string) {
  const song = await Song.findById(id);
  if (!song) throw new AppError(404, 'Song not found');
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'editView'))
    throw new AppError(403, "You don't have permission to do that.");
  const assigned = song.lineup.some(
    (item) =>
      item.userId.toString() === userId &&
      item.instrument.toLowerCase() === instrument.toLowerCase(),
  );
  if (member.role !== 'admin' && !assigned)
    throw new AppError(403, 'You can only edit your assigned instrument view');
  // Instrument names are compared ignoring case (old data has "guitar", new data "Guitar").
  const view = song.views.find(
    (item) => item.instrument.toLowerCase() === instrument.toLowerCase(),
  );
  return { song, view };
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

// Set the capo fret (0 = no capo) and/or tone note on a guitar view, creating the view first if needed.
export async function setGuitarSettings(
  id: string,
  userId: string,
  instrument: string,
  input: { capo?: number; tone?: string },
) {
  const { song, view: existingView } = await loadEditableView(id, userId, instrument);
  if (!instrument.toLowerCase().includes('guitar')) {
    throw new AppError(400, 'Only guitar views have a capo and tone');
  }
  let view = existingView;
  if (!view) {
    song.views.push({ instrument, type: defaultViewType(instrument), sections: [] });
    view = song.views[song.views.length - 1];
  }
  if (input.capo !== undefined) {
    view.capo = input.capo;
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
  input: {
    type: SectionType;
    label?: string;
    content: string;
    notes?: string;
    customTitle?: string;
  },
) {
  const { song, view: existingView } = await loadEditableView(id, userId, instrument);
  let view = existingView;
  if (!view) {
    song.views.push({ instrument, type: defaultViewType(instrument), sections: [] });
    view = song.views[song.views.length - 1];
  }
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
  sectionId: string,
  input: {
    type?: SectionType;
    label?: string;
    content?: string;
    notes?: string;
    customTitle?: string;
  },
) {
  const { song, view } = await loadEditableView(id, userId, instrument);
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
  return song.save();
}

// Remove one section and renumber the rest as 0, 1, 2...
export async function deleteSection(
  id: string,
  userId: string,
  instrument: string,
  sectionId: string,
) {
  const { song, view } = await loadEditableView(id, userId, instrument);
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
  sectionIds: string[],
) {
  const { song, view } = await loadEditableView(id, userId, instrument);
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

// Delete one whole instrument view (notation) from a song (admin only).
export async function deleteView(id: string, userId: string, instrument: string) {
  const song = await Song.findById(id);
  if (!song) {
    throw new AppError(404, 'Song not found');
  }
  const band = await Band.findById(song.bandId);
  const member = band?.members.find((item) => item.userId.toString() === userId);
  if (!member || !can(member.role as Role, 'deleteView')) {
    throw new AppError(403, "You don't have permission to do that.");
  }
  // Instrument names are compared ignoring case.
  const remaining = song.views.filter(
    (item) => item.instrument.toLowerCase() !== instrument.toLowerCase(),
  );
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

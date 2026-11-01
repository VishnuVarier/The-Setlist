import { Setlist } from '../models/Setlist.js';
import { Band } from '../models/Band.js';
import { AppError } from '../middleware/errorHandler.js';
import { emitSetlistChange } from '../sockets/index.js';

// List setlists belonging to a band.
export async function listSetlists(bandId: string) {
  // Newest date first; setlists without a date come last.
  const setlists = await Setlist.find({ bandId })
    .sort({ date: -1 })
    .populate('members', 'name')
    .populate({
      path: 'songs.songId',
      select: 'title artist originalKey durationSeconds lineup',
      populate: { path: 'lineup.userId', select: 'name' },
    })
    .lean();
  return setlists.map((setlist) => summarizeSetlist(setlist));
}

// Find one setlist for the detail and song-management page.
export async function getSetlist(id: string) {
  const setlist = await Setlist.findById(id)
    .populate('members', 'name')
    .populate({
      path: 'songs.songId',
      select: 'title artist originalKey durationSeconds lineup',
      populate: { path: 'lineup.userId', select: 'name' },
    })
    .lean();
  return setlist ? summarizeSetlist(setlist) : null;
}

// Create a setlist owned by the current user.
export async function createSetlist(input: Record<string, unknown>, userId: string) {
  if (Array.isArray(input.members)) {
    input = { ...input, members: await checkBandMembers(String(input.bandId), input.members) };
  }
  const setlist = await Setlist.create({ ...input, createdBy: userId });
  emitSetlistChange(setlist, 'created');
  return setlist;
}

// Update editable setlist fields.
export async function updateSetlist(id: string, input: Record<string, unknown>) {
  // Setlist members must belong to the setlist's band.
  if (Array.isArray(input.members)) {
    const current = await Setlist.findById(id).select('bandId');
    if (!current) throw new AppError(404, 'Setlist not found');
    input = { ...input, members: await checkBandMembers(String(current.bandId), input.members) };
  }
  const setlist = await Setlist.findByIdAndUpdate(id, input, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!setlist) return null;
  emitSetlistChange(setlist, 'updated');
  // Send back the populated setlist with its duration/performer totals.
  return getSetlist(id);
}

// Remove duplicates and make sure every chosen setlist member belongs to the band.
async function checkBandMembers(bandId: string, userIds: unknown[]) {
  const band = await Band.findById(bandId).select('members');
  const bandUserIds = new Set((band?.members || []).map((member) => member.userId.toString()));
  const members = [...new Set(userIds.map(String))];
  if (members.some((userId) => !bandUserIds.has(userId))) {
    throw new AppError(400, 'Every setlist member must belong to the band');
  }
  return members;
}

// Add a user to a setlist's sharing list.
export async function shareSetlist(id: string, userId: string, canEdit: boolean) {
  const setlist = await Setlist.findByIdAndUpdate(
    id,
    { $addToSet: { sharedWith: { userId, canEdit } } },
    { returnDocument: 'after' },
  );
  if (setlist) emitSetlistChange(setlist, 'shared');
  return setlist;
}

// Save a song's key only for one setlist entry.
export async function transposeSetlistSong(id: string, songId: string, transposeSemitones: number) {
  const setlist = await Setlist.findOneAndUpdate(
    { _id: id, 'songs.songId': songId },
    { $set: { 'songs.$.transposeSemitones': transposeSemitones } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!setlist) return null;
  emitSetlistChange(setlist, 'updated');
  // Send back the populated setlist with its duration/performer totals.
  return getSetlist(id);
}

// Calculate compact setlist totals without returning song view text or band photos.
function summarizeSetlist(setlist: any) {
  const songs = setlist.songs || [];
  const performers = new Map<string, string>();
  let knownDurationSeconds = 0;
  let withoutDurationCount = 0;
  for (const entry of songs) {
    const song = entry.songId;
    if (song?.durationSeconds === undefined) withoutDurationCount += 1;
    else knownDurationSeconds += song.durationSeconds;
    for (const performer of song?.lineup || []) {
      const id = String(performer.userId?._id || performer.userId);
      performers.set(id, performer.userId?.name || id);
    }
  }
  return {
    ...setlist,
    stats: {
      knownDurationSeconds,
      withoutDurationCount,
      performerCount: performers.size,
      performers: Array.from(performers.values()),
    },
  };
}

// Delete a setlist and tell everyone watching the band or setlist.
export async function deleteSetlist(id: string) {
  const setlist = await Setlist.findByIdAndDelete(id);
  if (setlist) {
    emitSetlistChange(setlist, 'deleted');
  }
  return setlist;
}

import { Band } from '../models/Band.js';
import { Invite } from '../models/Invite.js';
import { AppError } from '../middleware/errorHandler.js';
import { Setlist } from '../models/Setlist.js';
import { Song } from '../models/Song.js';
import { disconnectUserSockets } from '../sockets/index.js';

// Tidy an instrument name: trim, single spaces, "Title Case" ("acoustic  guitar" -> "Acoustic Guitar").
export function formatInstrumentName(name: string) {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// Escape a name for use inside a regular expression.
function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Bands created before instruments existed: build the list once from "Vocals" plus every
// instrument already used in the band's songs, and save it on the band.
async function ensureInstruments<T extends { _id: unknown; instruments?: string[] | null }>(
  band: T,
) {
  if (band.instruments && band.instruments.length) return band;
  const songs = (await Song.find({ bandId: String(band._id) })
    .select('lineup.instrument views.instrument')
    .lean()) as Array<{
    lineup?: Array<{ instrument?: string }>;
    views?: Array<{ instrument?: string }>;
  }>;
  const names = ['Vocals'];
  for (const song of songs) {
    const used = [
      ...(song.lineup || []).map((item) => item.instrument),
      ...(song.views || []).map((view) => view.instrument),
    ];
    for (const raw of used) {
      const name = formatInstrumentName(raw || '');
      if (name && !names.some((item) => item.toLowerCase() === name.toLowerCase())) {
        names.push(name);
      }
    }
  }
  await Band.updateOne({ _id: band._id }, { $set: { instruments: names } });
  band.instruments = names;
  return band;
}

// List all bands where the current user is a member.
export async function listBands(userId: string) {
  const bands = await Band.find({ 'members.userId': userId }).populate(
    'members.userId',
    'name email',
  );
  for (const band of bands) {
    await ensureInstruments(band);
  }
  return bands;
}

// Return one band for a member and include member names without the private photo bytes.
export async function getBand(bandId: string, userId: string) {
  const band = await Band.findOne({ _id: bandId, 'members.userId': userId }).populate(
    'members.userId',
    'name email',
  );
  if (!band) throw new AppError(403, 'You are not a member of this band');
  return ensureInstruments(band);
}

// Create a band and make the creator its administrator; new bands start with "Vocals".
export function createBand(userId: string, name: string) {
  return Band.create({ name, members: [{ userId, role: 'admin' }], instruments: ['Vocals'] });
}

// Tidy a new instrument name and reject empty, too long or oddly spelled names (400).
function checkInstrumentName(rawName: string) {
  const name = formatInstrumentName(rawName);
  if (!name) throw new AppError(400, 'Instrument name is required');
  if (name.length > 30) throw new AppError(400, 'Instrument names can be at most 30 characters');
  if (!/^[A-Za-z0-9 -]+$/.test(name)) {
    throw new AppError(400, 'Use only letters, digits, spaces and hyphens');
  }
  return name;
}

// Rename an instrument in the band's list AND in every song of the band (lineups and views).
export async function renameBandInstrument(bandId: string, oldRawName: string, newRawName: string) {
  const newName = checkInstrumentName(newRawName);
  const found = await Band.findById(bandId);
  if (!found) throw new AppError(404, 'Band not found');
  const band = await ensureInstruments(found);
  const list = band.instruments || [];
  const oldName = list.find((item) => item.toLowerCase() === oldRawName.trim().toLowerCase());
  if (!oldName) throw new AppError(404, 'Instrument not found');
  // Another instrument already has this name (changing only the letter case is fine).
  const clash = list.some(
    (item) => item !== oldName && item.toLowerCase() === newName.toLowerCase(),
  );
  if (clash) throw new AppError(409, `${newName} is already in the list`);
  // Update songs first, so a failure never leaves songs using a name the band no longer has.
  const sameName = new RegExp(`^${escapeRegex(oldName)}$`, 'i');
  await Song.updateMany(
    { bandId, 'lineup.instrument': sameName },
    { $set: { 'lineup.$[entry].instrument': newName } },
    { arrayFilters: [{ 'entry.instrument': sameName }] },
  );
  await Song.updateMany(
    { bandId, 'views.instrument': sameName },
    { $set: { 'views.$[view].instrument': newName } },
    { arrayFilters: [{ 'view.instrument': sameName }] },
  );
  // Deleted notation tabs keep pointing at the renamed instrument.
  await Song.updateMany(
    { bandId, 'removedNotations.instrument': sameName },
    { $set: { 'removedNotations.$[removed].instrument': newName } },
    { arrayFilters: [{ 'removed.instrument': sameName }] },
  );
  // Members whose default instrument was the old name follow the rename.
  return Band.findByIdAndUpdate(
    bandId,
    {
      $set: {
        instruments: list.map((item) => (item === oldName ? newName : item)),
        'members.$[member].instrument': newName,
      },
    },
    { returnDocument: 'after', arrayFilters: [{ 'member.instrument': sameName }] },
  ).populate('members.userId', 'name email');
}

// Add an instrument to the band (admins only, checked by the route).
export async function addBandInstrument(bandId: string, rawName: string) {
  const name = checkInstrumentName(rawName);
  const found = await Band.findById(bandId);
  if (!found) throw new AppError(404, 'Band not found');
  const band = await ensureInstruments(found);
  const list = band.instruments || [];
  if (list.some((item) => item.toLowerCase() === name.toLowerCase())) {
    throw new AppError(409, `${name} is already in the list`);
  }
  return Band.findByIdAndUpdate(
    bandId,
    { $set: { instruments: [...list, name] } },
    { returnDocument: 'after' },
  ).populate('members.userId', 'name email');
}

// Remove an instrument unless it is the last one or a song or member default still uses it.
export async function removeBandInstrument(bandId: string, rawName: string) {
  const found = await Band.findById(bandId);
  if (!found) throw new AppError(404, 'Band not found');
  const band = await ensureInstruments(found);
  const list = band.instruments || [];
  const target = list.find((item) => item.toLowerCase() === rawName.trim().toLowerCase());
  if (!target) throw new AppError(404, 'Instrument not found');
  if (list.length <= 1) throw new AppError(400, 'A band needs at least one instrument');
  // Count songs using it in a lineup entry or a saved view, ignoring upper/lower case.
  const sameName = new RegExp(`^${escapeRegex(target)}$`, 'i');
  const usedBy = await Song.countDocuments({
    bandId,
    $or: [{ 'lineup.instrument': sameName }, { 'views.instrument': sameName }],
  });
  // Count members who have it as their default instrument for new songs.
  const memberCount = band.members.filter(
    (member) => (member.instrument || '').trim().toLowerCase() === target.toLowerCase(),
  ).length;
  if (usedBy > 0 || memberCount > 0) {
    const parts = [];
    if (usedBy > 0) {
      parts.push(`${usedBy} song${usedBy === 1 ? '' : 's'}`);
    }
    if (memberCount > 0) {
      parts.push(`${memberCount} member default${memberCount === 1 ? '' : 's'}`);
    }
    throw new AppError(
      409,
      `${target} is used by ${parts.join(' and ')}. Change those first, then delete it.`,
    );
  }
  return Band.findByIdAndUpdate(
    bandId,
    { $set: { instruments: list.filter((item) => item !== target) } },
    { returnDocument: 'after' },
  ).populate('members.userId', 'name email');
}

// Set a member's default instrument for new songs (null clears it); it must be on the band's list.
export async function setMemberInstrument(bandId: string, userId: string, rawName: string | null) {
  const found = await Band.findById(bandId);
  if (!found) throw new AppError(404, 'Band not found');
  const band = await ensureInstruments(found);
  const member = band.members.find((item) => item.userId.toString() === userId);
  if (!member) throw new AppError(404, 'Band member not found');
  if (rawName === null) {
    member.instrument = undefined;
  } else {
    const name = (band.instruments || []).find(
      (item) => item.toLowerCase() === rawName.toLowerCase(),
    );
    if (!name) throw new AppError(400, 'Choose an instrument from the band list');
    member.instrument = name;
  }
  await band.save();
  return band.populate('members.userId', 'name email');
}

// Change the band's editable details.
export function updateBand(bandId: string, name: string) {
  return Band.findByIdAndUpdate(
    bandId,
    { name },
    { returnDocument: 'after', runValidators: true },
  ).populate('members.userId', 'name email');
}

// Work out the real image type from the file's first bytes (its "signature"), or null if unknown.
function detectImageType(data: Buffer) {
  // JPEG files start with FF D8 FF.
  if (data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG files start with 89 50 4E 47 0D 0A 1A 0A.
  const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (data.subarray(0, 8).equals(pngSignature)) {
    return 'image/png';
  }
  // WebP files start with "RIFF", 4 size bytes, then "WEBP".
  const isRiff = data.subarray(0, 4).toString('latin1') === 'RIFF';
  const isWebp = data.subarray(8, 12).toString('latin1') === 'WEBP';
  if (isRiff && isWebp) {
    return 'image/webp';
  }
  return null;
}

// Check the file really is a JPEG, PNG or WebP image, then store it with its real type.
export function updateBandPhoto(bandId: string, data: Buffer, reportedType: string) {
  const contentType = detectImageType(data);
  // The browser's reported type must match what the bytes say.
  if (!contentType || contentType !== reportedType) {
    throw new AppError(400, 'A JPEG, PNG, or WebP photo is required');
  }
  return Band.findByIdAndUpdate(
    bandId,
    { photo: { data, contentType } },
    { returnDocument: 'after' },
  ).populate('members.userId', 'name email');
}

// Delete the band and all setlists, songs and invitations that belong to it.
export async function deleteBand(bandId: string) {
  await Promise.all([
    Setlist.deleteMany({ bandId }),
    Song.deleteMany({ bandId }),
    Invite.deleteMany({ bandId }),
  ]);
  const band = await Band.findByIdAndDelete(bandId);
  if (!band) throw new AppError(404, 'Band not found');
  return band;
}

// Load a band's photo without including it in ordinary band responses.
export async function getBandPhoto(bandId: string) {
  return Band.findById(bandId).select('+photo.data +photo.contentType');
}

// Change a member's role without ever removing the last administrator.
export async function changeMemberRole(
  bandId: string,
  userId: string,
  role: 'admin' | 'member' | 'viewer',
) {
  const band = await Band.findById(bandId);
  if (!band) throw new AppError(404, 'Band not found');
  const member = band.members.find((item) => item.userId.toString() === userId);
  if (!member) throw new AppError(404, 'Band member not found');
  if (
    member.role === 'admin' &&
    role !== 'admin' &&
    band.members.filter((item) => item.role === 'admin').length === 1
  )
    throw new AppError(409, 'A band must always have at least one admin');
  member.role = role;
  await band.save();
  return band;
}

// Remove a member unless that member is the last administrator.
export async function removeBandMember(bandId: string, userId: string) {
  const band = await Band.findById(bandId);
  if (!band) throw new AppError(404, 'Band not found');
  const member = band.members.find((item) => item.userId.toString() === userId);
  if (!member) throw new AppError(404, 'Band member not found');
  if (member.role === 'admin' && band.members.filter((item) => item.role === 'admin').length === 1)
    throw new AppError(409, 'A band must always have at least one admin');
  const remaining = band.members.filter((item) => item.userId.toString() !== userId);
  band.members.splice(0, band.members.length, ...remaining);
  await band.save();
  // They no longer play in this band's setlists either.
  await Setlist.updateMany({ bandId, members: userId }, { $pull: { members: userId } });
  // Close their live-update sockets so they stop hearing this band's changes.
  // The app reconnects on the next band page and can only rejoin bands they still belong to.
  disconnectUserSockets(userId);
  return band;
}

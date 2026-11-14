import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  addSection,
  createSong,
  deleteSection,
  deleteView,
  deleteSong,
  getSong,
  listSongSetlists,
  listSongs,
  normalizeUserId,
  reorderSections,
  updateSection,
  updateSongStructure,
  updateSongView,
  setGuitarSettings,
  setCapoLinked,
  assignView,
  moveNotation,
  removeNotation,
  restoreNotation,
  stepLinkedCapo,
} from '../services/song.service.js';
import { SECTION_TYPES } from '@setlist/shared/songs';

const userIdInput = z.preprocess((value) => {
  try {
    return normalizeUserId(value);
  } catch {
    return value;
  }
}, z.string().min(1));
const lineupInput = z.object({ userId: userIdInput, instrument: z.string().min(1) });
// Optional heading for "divider" (song title) and legacy "other" sections: plain text, max 60.
const customTitleInput = z.string().trim().max(60).optional();
// Every section type, including "divider" and the legacy "other", from the shared list.
const sectionType = z.enum(SECTION_TYPES);
// How a chord tab's typed chords are meant, and the capo the shapes were written for (0-11).
const chordModeInput = z.enum(['sounding', 'shapes']).optional();
const writtenCapoInput = z.number().int().min(0).max(11).optional();

// The performer of a tab from ?performer=<userId>; empty means the shared view.
function performerParam(request: Parameters<RequestHandler>[0]) {
  const value = request.query.performer;
  return typeof value === 'string' ? value.trim() : '';
}
const songInput = z.object({
  bandId: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().optional(),
  originalKey: z.string().min(1),
  // The client no longer asks for this, so it defaults to Western.
  baseScaleSystem: z.enum(['western', 'carnatic']).default('western'),
  baseRaga: z.string().optional(),
  tempo: z.number().int().min(20).max(300).optional(),
  timeSignature: z.string().optional(),
  durationSeconds: z.number().int().min(0).max(59999).optional(),
  lineup: z.array(lineupInput).default([]),
  views: z
    .array(
      z.object({
        instrument: z.string().min(1),
        type: z.enum(['chords', 'lyrics', 'notation', 'notes']),
        sections: z
          .array(
            z.object({
              id: z.string(),
              type: sectionType,
              label: z.string(),
              order: z.number().int(),
              content: z.string().default(''),
              notes: z.string().optional(),
              customTitle: customTitleInput,
            }),
          )
          .default([]),
      }),
    )
    .default([]),
});

// Return one song by id.
export const getSongById: RequestHandler = async (request, response) => {
  response.json(await getSong(String(request.params.id), request.user!.id));
};

// Return setlists containing a song for a member.
export const getSetlistsForSong: RequestHandler = async (request, response) => {
  response.json(await listSongSetlists(String(request.params.id), request.user!.id));
};

// Return the existing songs for a band.
export const getSongsForBand: RequestHandler = async (request, response) => {
  response.json(await listSongs(String(request.params.id)));
};

// Create a song after validating all submitted fields.
export const postSong: RequestHandler = async (request, response) => {
  response.status(201).json(await createSong(songInput.parse(request.body), request.user!.id));
};

// Set one tab's capo (0-11; 12 is stored as 0) and tone, and/or its chord mode and written capo.
export const patchGuitarSettings: RequestHandler = async (request, response) => {
  const input = z
    .object({
      capo: z.number().int().min(0).max(12).optional(),
      tone: z.string().trim().max(200).optional(),
      chordMode: chordModeInput,
      writtenCapo: writtenCapoInput,
    })
    .refine((value) => Object.values(value).some((item) => item !== undefined), 'Send a setting')
    .parse(request.body);
  response.json(
    await setGuitarSettings(
      String(request.params.id),
      request.user!.id,
      String(request.params.instrument),
      performerParam(request),
      input,
    ),
  );
};

// Move every linked guitar tab's capo one step up or down (wrapping around 0-11).
export const postCapoStep: RequestHandler = async (request, response) => {
  const input = z.object({ delta: z.union([z.literal(-1), z.literal(1)]) }).parse(request.body);
  response.json(await stepLinkedCapo(String(request.params.id), request.user!.id, input.delta));
};

// A notation is named by its instrument and performer (a lineup pair).
const notationInput = z.object({
  instrument: z.string().trim().min(1),
  performerId: z.string().trim().min(1),
});

// Delete a performer's notation tab (removes its view and hides the empty tab).
export const deleteNotation: RequestHandler = async (request, response) => {
  const input = notationInput.parse(request.body);
  response.json(
    await removeNotation(
      String(request.params.id),
      request.user!.id,
      input.instrument,
      input.performerId,
    ),
  );
};

// Add a deleted notation tab back (empty).
export const postNotation: RequestHandler = async (request, response) => {
  const input = notationInput.parse(request.body);
  response.json(
    await restoreNotation(
      String(request.params.id),
      request.user!.id,
      input.instrument,
      input.performerId,
    ),
  );
};

// Move a performer's notation to another instrument they play: { instrument, performerId, toInstrument }.
export const postNotationMove: RequestHandler = async (request, response) => {
  const input = notationInput
    .extend({ toInstrument: z.string().trim().min(1) })
    .parse(request.body);
  response.json(
    await moveNotation(
      String(request.params.id),
      request.user!.id,
      input.instrument,
      input.performerId,
      input.toInstrument,
    ),
  );
};

// Give the unassigned (legacy) view of an instrument to one performer.
export const patchAssignView: RequestHandler = async (request, response) => {
  const input = z.object({ performerId: z.string().trim().min(1) }).parse(request.body);
  response.json(
    await assignView(
      String(request.params.id),
      request.user!.id,
      String(request.params.instrument),
      input.performerId,
    ),
  );
};

// Turn "Link capo changes across tabs" on or off.
export const patchCapoLink: RequestHandler = async (request, response) => {
  const input = z.object({ capoLinked: z.boolean() }).parse(request.body);
  response.json(await setCapoLinked(String(request.params.id), request.user!.id, input.capoLinked));
};

// Create or update one view; ?performer=<userId> picks a performer's own tab.
export const patchView: RequestHandler = async (request, response) => {
  const input = z
    .object({
      type: z.enum(['chords', 'lyrics', 'notation', 'notes']),
      sections: z.array(
        z.object({
          id: z.string(),
          type: sectionType,
          label: z.string(),
          order: z.number().int(),
          content: z.string(),
          notes: z.string().optional(),
          customTitle: customTitleInput,
        }),
      ),
      chordMode: chordModeInput,
      writtenCapo: writtenCapoInput,
    })
    .parse(request.body);
  response.json(
    await updateSongView(
      String(request.params.id),
      request.user!.id,
      String(request.params.instrument),
      performerParam(request),
      input.sections,
      { chordMode: input.chordMode, writtenCapo: input.writtenCapo },
    ),
  );
};

// Update the song title, artist, tempo, lineup, duration and/or original key (admins only).
export const patchStructure: RequestHandler = async (request, response) => {
  const input = z
    .object({
      title: z.string().trim().min(1, 'Title is required').optional(),
      artist: z.string().trim().optional(),
      tempo: z.number().int().min(20).max(300).nullable().optional(),
      lineup: z.array(lineupInput).optional(),
      durationSeconds: z.number().int().min(0).max(59999).nullable().optional(),
      originalKey: z.string().trim().min(1).optional(),
    })
    .refine(
      (value) =>
        value.title !== undefined ||
        value.artist !== undefined ||
        value.tempo !== undefined ||
        value.lineup !== undefined ||
        value.durationSeconds !== undefined ||
        value.originalKey !== undefined,
      'Send at least one song detail to change',
    )
    .parse(request.body);
  response.json(await updateSongStructure(String(request.params.id), request.user!.id, input));
};

// Add a new section to one instrument view.
export const postSection: RequestHandler = async (request, response) => {
  const input = z
    .object({
      type: sectionType,
      label: z.string().optional(),
      content: z.string().default(''),
      notes: z.string().optional(),
      customTitle: customTitleInput,
    })
    .parse(request.body);
  const song = await addSection(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
    performerParam(request),
    input,
  );
  response.status(201).json(song);
};

// Change the label or content of one section.
export const patchSection: RequestHandler = async (request, response) => {
  const input = z
    .object({
      type: sectionType.optional(),
      label: z.string().optional(),
      content: z.string().optional(),
      notes: z.string().optional(),
      customTitle: customTitleInput,
    })
    .parse(request.body);
  const song = await updateSection(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
    performerParam(request),
    String(request.params.sectionId),
    input,
  );
  response.json(song);
};

// Remove one whole instrument view (notation) from a song (admins only).
export const removeView: RequestHandler = async (request, response) => {
  const song = await deleteView(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
    performerParam(request),
  );
  response.json(song);
};

// Remove one section from an instrument view.
export const removeSection: RequestHandler = async (request, response) => {
  const song = await deleteSection(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
    performerParam(request),
    String(request.params.sectionId),
  );
  response.json(song);
};

// Save a new section order from a list of section ids.
export const postSectionOrder: RequestHandler = async (request, response) => {
  const input = z
    .object({
      sectionIds: z.array(z.string().min(1)),
    })
    .parse(request.body);
  const song = await reorderSections(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
    performerParam(request),
    input.sectionIds,
  );
  response.json(song);
};

// Delete a song (admins only).
export const removeSong: RequestHandler = async (request, response) => {
  await deleteSong(String(request.params.id), request.user!.id);
  response.status(204).end();
};

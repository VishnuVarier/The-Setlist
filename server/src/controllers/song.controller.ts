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
} from '../services/song.service.js';

const userIdInput = z.preprocess((value) => {
  try {
    return normalizeUserId(value);
  } catch {
    return value;
  }
}, z.string().min(1));
const lineupInput = z.object({ userId: userIdInput, instrument: z.string().min(1) });
// Optional custom heading for "other" sections: plain text, trimmed, max 60 characters.
const customTitleInput = z.string().trim().max(60).optional();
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
              type: z.enum([
                'verse',
                'chorus',
                'bridge',
                'instrumental',
                'intro',
                'outro',
                'other',
              ]),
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

// Set the capo fret (0–11) and/or tone note on one guitar view.
export const patchGuitarSettings: RequestHandler = async (request, response) => {
  const input = z
    .object({
      capo: z.number().int().min(0).max(11).optional(),
      tone: z.string().trim().max(200).optional(),
    })
    .refine((value) => value.capo !== undefined || value.tone !== undefined, 'Send a capo or tone')
    .parse(request.body);
  response.json(
    await setGuitarSettings(
      String(request.params.id),
      request.user!.id,
      String(request.params.instrument),
      input,
    ),
  );
};

// Update one instrument-specific song view.
export const patchView: RequestHandler = async (request, response) => {
  const input = z
    .object({
      type: z.enum(['chords', 'lyrics', 'notation', 'notes']),
      sections: z.array(
        z.object({
          id: z.string(),
          type: z.enum(['verse', 'chorus', 'bridge', 'instrumental', 'intro', 'outro', 'other']),
          label: z.string(),
          order: z.number().int(),
          content: z.string(),
          notes: z.string().optional(),
          customTitle: customTitleInput,
        }),
      ),
    })
    .parse(request.body);
  response.json(
    await updateSongView(
      String(request.params.id),
      request.user!.id,
      String(request.params.instrument),
      input.sections,
      input.type,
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

const sectionType = z.enum([
  'verse',
  'chorus',
  'bridge',
  'instrumental',
  'intro',
  'outro',
  'other',
]);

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
  );
  response.json(song);
};

// Remove one section from an instrument view.
export const removeSection: RequestHandler = async (request, response) => {
  const song = await deleteSection(
    String(request.params.id),
    request.user!.id,
    String(request.params.instrument),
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
    input.sectionIds,
  );
  response.json(song);
};

// Delete a song (admins only).
export const removeSong: RequestHandler = async (request, response) => {
  await deleteSong(String(request.params.id), request.user!.id);
  response.status(204).end();
};

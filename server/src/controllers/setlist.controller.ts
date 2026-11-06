import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  addSongsToSetlist,
  createSetlist,
  deleteSetlist,
  getSetlist,
  listSetlists,
  shareSetlist,
  transposeSetlistSong,
  updateSetlist,
} from '../services/setlist.service.js';
import { AppError } from '../middleware/errorHandler.js';

const setlistInput = z.object({
  name: z.string().min(1),
  venue: z.string().optional(),
  date: z.coerce.date().optional(),
  members: z.array(z.string().min(1)).optional(),
  songs: z
    .array(
      z.object({
        songId: z.string(),
        order: z.number().int(),
        notes: z.string().optional(),
        transposeSemitones: z.number().int().default(0),
      }),
    )
    .optional(),
});

// List setlists for a band.
export const getSetlists: RequestHandler = async (request, response) => {
  response.json(await listSetlists(String(request.params.bandId)));
};

// Return one setlist for its management page.
export const getSetlistById: RequestHandler = async (request, response) => {
  const setlist = await getSetlist(String(request.params.id));
  if (!setlist) throw new AppError(404, 'Setlist not found');
  return response.json(setlist);
};

// Create a setlist for a band.
export const postSetlist: RequestHandler = async (request, response) => {
  const input = setlistInput.parse(request.body);
  response
    .status(201)
    .json(
      await createSetlist({ ...input, bandId: String(request.params.bandId) }, request.user!.id),
    );
};

// Update a setlist with validated fields.
export const patchSetlist: RequestHandler = async (request, response) => {
  response.json(
    await updateSetlist(String(request.params.id), setlistInput.partial().parse(request.body)),
  );
};

// Share a setlist with another user.
export const postShare: RequestHandler = async (request, response) => {
  const input = z.object({ userId: z.string().min(1), canEdit: z.boolean() }).parse(request.body);
  response.json(await shareSetlist(String(request.params.id), input.userId, input.canEdit));
};

// Add several songs to the end of a setlist with one request.
export const postSetlistSongs: RequestHandler = async (request, response) => {
  const input = z
    .object({
      songIds: z
        .array(z.string().regex(/^[0-9a-f]{24}$/, 'Invalid song id'))
        .min(1)
        .max(100)
        .refine((ids) => new Set(ids).size === ids.length, 'A song can only be sent once'),
    })
    .parse(request.body);
  response.json(await addSongsToSetlist(String(request.params.id), input.songIds));
};

// Save a song key for one setlist without changing the song's original key.
export const postSongTranspose: RequestHandler = async (request, response) => {
  const input = z.object({ transposeSemitones: z.number().int() }).parse(request.body);
  const setlist = await transposeSetlistSong(
    String(request.params.id),
    String(request.params.songId),
    input.transposeSemitones,
  );
  if (!setlist) return response.status(404).json({ message: 'Song is not in this setlist' });
  response.json(setlist);
};

// Delete a setlist (admins only).
export const removeSetlist: RequestHandler = async (request, response) => {
  const setlist = await deleteSetlist(String(request.params.id));
  if (!setlist) throw new AppError(404, 'Setlist not found');
  response.status(204).end();
};

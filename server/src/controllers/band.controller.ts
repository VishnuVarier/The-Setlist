import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  addBandInstrument,
  changeMemberRole,
  setMemberInstrument,
  createBand,
  deleteBand,
  getBand,
  getBandPhoto,
  listBands,
  removeBandInstrument,
  removeBandMember,
  renameBandInstrument,
  updateBand,
  updateBandPhoto,
} from '../services/band.service.js';
import { AppError } from '../middleware/errorHandler.js';

// List bands for the authenticated user.
export const getBands: RequestHandler = async (request, response) => {
  response.json(await listBands(request.user!.id));
};

// Return one member-visible band.
export const getBandById: RequestHandler = async (request, response) => {
  response.json(await getBand(String(request.params.id), request.user!.id));
};

// Create a band with the authenticated user as administrator.
export const postBand: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().min(1) }).parse(request.body);
  response.status(201).json(await createBand(request.user!.id, input.name));
};

// Set or clear a member's default instrument for new songs.
export const patchMemberInstrument: RequestHandler = async (request, response) => {
  const input = z.object({ instrument: z.string().trim().min(1).nullable() }).parse(request.body);
  response.json(
    await setMemberInstrument(
      String(request.params.id),
      String(request.params.userId),
      input.instrument,
    ),
  );
};

// Change a member's role while preserving at least one administrator.
export const patchMemberRole: RequestHandler = async (request, response) => {
  const input = z.object({ role: z.enum(['admin', 'member', 'viewer']) }).parse(request.body);
  response.json(
    await changeMemberRole(String(request.params.id), String(request.params.userId), input.role),
  );
};

// Remove a member while preserving at least one administrator.
export const deleteMember: RequestHandler = async (request, response) => {
  response.json(await removeBandMember(String(request.params.id), String(request.params.userId)));
};

// Update an administrator-controlled band name.
export const patchBand: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().trim().min(1) }).parse(request.body);
  response.json(await updateBand(String(request.params.id), input.name));
};

// Validate and save an administrator-controlled band image.
export const putBandPhoto: RequestHandler = async (request, response) => {
  if (!request.file) throw new AppError(400, 'A JPEG, PNG, or WebP photo is required');
  response.json(
    await updateBandPhoto(String(request.params.id), request.file.buffer, request.file.mimetype),
  );
};

// Return a member-visible band image.
export const getBandPhotoById: RequestHandler = async (request, response) => {
  const band = await getBandPhoto(String(request.params.id));
  if (!band?.photo?.data || !band.photo.contentType)
    throw new AppError(404, 'Band photo not found');
  // Tell the browser not to guess a different file type from the bytes.
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.type(band.photo.contentType).send(band.photo.data);
};

// Delete a band and its setlists and songs after the client confirmation step.
export const removeBand: RequestHandler = async (request, response) => {
  await deleteBand(String(request.params.id));
  response.status(204).send();
};

// Add an instrument to the band's list (admins only).
export const postInstrument: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().trim().min(1).max(60) }).parse(request.body);
  response.json(await addBandInstrument(String(request.params.id), input.name));
};

// Remove an instrument from the band's list (admins only).
export const deleteInstrument: RequestHandler = async (request, response) => {
  response.json(await removeBandInstrument(String(request.params.id), String(request.params.name)));
};

// Rename one of the band's instruments; songs using it are renamed too (admins only).
export const patchInstrument: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().trim().min(1).max(60) }).parse(request.body);
  response.json(
    await renameBandInstrument(String(request.params.id), String(request.params.name), input.name),
  );
};

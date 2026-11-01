import type { RequestHandler } from 'express';
import { z } from 'zod';
import { deleteAccount, getDeletionPreview } from '../services/account.service.js';
import { updateUserName } from '../services/auth.service.js';

// Change the logged-in user's name.
export const patchAccount: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().trim().min(1).max(80) }).parse(request.body);
  response.json(await updateUserName(request.user!.id, input.name));
};

// Show what deleting the logged-in account would do.
export const getAccountDeletionPreview: RequestHandler = async (request, response) => {
  response.json(await getDeletionPreview(request.user!.id));
};

// Delete the logged-in account; the typed email and current password must match.
export const removeAccount: RequestHandler = async (request, response) => {
  const input = z
    .object({ email: z.string().trim().min(1), currentPassword: z.string().min(1) })
    .parse(request.body);
  await deleteAccount(request.user!.id, input.email, input.currentPassword);
  response.status(204).end();
};

import type { RequestHandler } from 'express';
import { z } from 'zod';
import { deleteAccount, getDeletionPreview } from '../services/account.service.js';
import { changeUserPassword, updateUserName } from '../services/auth.service.js';

// Change the logged-in user's name.
export const patchAccount: RequestHandler = async (request, response) => {
  const input = z.object({ name: z.string().trim().min(1).max(80) }).parse(request.body);
  response.json(await updateUserName(request.user!.id, input.name));
};

// Change the logged-in user's password; replies with fresh tokens.
export const postPassword: RequestHandler = async (request, response) => {
  const input = z
    .object({
      currentPassword: z.string().min(1),
      newPassword: z.string().min(8, 'New password must be at least 8 characters'),
    })
    .parse(request.body);
  response.json(
    await changeUserPassword(request.user!.id, input.currentPassword, input.newPassword),
  );
};

// Show what deleting the logged-in account would do.
export const getAccountDeletionPreview: RequestHandler = async (request, response) => {
  response.json(await getDeletionPreview(request.user!.id));
};

// Delete the logged-in account; the typed email must match.
export const removeAccount: RequestHandler = async (request, response) => {
  const input = z.object({ email: z.string().trim().min(1) }).parse(request.body);
  await deleteAccount(request.user!.id, input.email);
  response.status(204).end();
};

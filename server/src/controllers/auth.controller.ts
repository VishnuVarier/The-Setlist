import type { RequestHandler } from 'express';
import { z } from 'zod';
import {
  changeUserPassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshUser,
} from '../services/auth.service.js';

// Any non-empty password is accepted here so wrong guesses get the same generic 401.
const loginInput = z.object({ email: z.string().email(), password: z.string().min(1) });

// The new password must be long enough and differ from the current one.
const changePasswordInput = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(10, 'New password must be at least 10 characters'),
  })
  .refine((input) => input.newPassword !== input.currentPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  });

// Log in a user and return access and refresh tokens.
export const login: RequestHandler = async (request, response) => {
  const input = loginInput.parse(request.body);
  response.json(await loginUser(input.email, input.password));
};

// Rotate a refresh token without exposing it in logs.
export const refresh: RequestHandler = async (request, response) => {
  const input = z.object({ refreshToken: z.string().min(1) }).parse(request.body);
  response.json(await refreshUser(input.refreshToken));
};

// Return the logged-in user and their mustChangePassword flag.
export const me: RequestHandler = async (request, response) => {
  response.json(await getCurrentUser(request.user!.id));
};

// Sign out this device by revoking its refresh token.
export const logout: RequestHandler = async (request, response) => {
  const input = z.object({ refreshToken: z.string().min(1) }).parse(request.body);
  await logoutUser(request.user!.id, input.refreshToken);
  response.status(204).end();
};

// Change the logged-in user's password; replies with fresh tokens.
export const changePassword: RequestHandler = async (request, response) => {
  const input = changePasswordInput.parse(request.body);
  response.json(
    await changeUserPassword(request.user!.id, input.currentPassword, input.newPassword),
  );
};

import { Router } from 'express';
import {
  getAccountDeletionPreview,
  patchAccount,
  removeAccount,
} from '../controllers/account.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';

// The logged-in user's own account.
export const accountRoutes = Router();
accountRoutes.use(requireAuth);
accountRoutes.patch('/', patchAccount);
accountRoutes.get('/deletion-preview', getAccountDeletionPreview);
accountRoutes.delete(
  '/',
  // At most 5 delete attempts per user per hour.
  rateLimit({
    limit: 5,
    windowMs: 60 * 60 * 1000,
    key: (request) => `delete-account:${request.user!.id}`,
    message: 'Too many attempts. Please try again in an hour.',
  }),
  removeAccount,
);

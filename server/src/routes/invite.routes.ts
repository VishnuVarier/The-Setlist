import { Router } from 'express';
import {
  getMyInvites,
  postAcceptInvite,
  postDeclineInvite,
} from '../controllers/invite.controller.js';
import { requireAuth } from '../middleware/auth.js';

// Invitations addressed to the logged-in user.
export const inviteRoutes = Router();
inviteRoutes.use(requireAuth);
inviteRoutes.get('/', getMyInvites);
inviteRoutes.post('/:id/accept', postAcceptInvite);
inviteRoutes.post('/:id/decline', postDeclineInvite);

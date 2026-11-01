import { Router } from 'express';
import { authRoutes } from './auth.routes.js';
import { bandRoutes } from './band.routes.js';
import { setlistRoutes } from './setlist.routes.js';
import { songRoutes } from './song.routes.js';
import { inviteRoutes } from './invite.routes.js';
import { accountRoutes } from './account.routes.js';

export const apiRoutes = Router();
apiRoutes.use('/auth', authRoutes);
apiRoutes.use('/bands', bandRoutes);
apiRoutes.use('/', setlistRoutes);
apiRoutes.use('/songs', songRoutes);
apiRoutes.use('/invites', inviteRoutes);
apiRoutes.use('/account', accountRoutes);

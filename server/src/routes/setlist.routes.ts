import { Router } from 'express';
import {
  getSetlistById,
  getSetlists,
  patchSetlist,
  postSetlist,
  postSetlistSongs,
  postShare,
  postSongTranspose,
  removeSetlist,
} from '../controllers/setlist.controller.js';
import { requireAuth } from '../middleware/auth.js';
import {
  requireBandPermission,
  requireBandRole,
  requireSetlistPermission,
  requireSetlistRole,
} from '../middleware/rbac.js';

export const setlistRoutes = Router();
setlistRoutes.use(requireAuth);
setlistRoutes.get(
  '/bands/:bandId/setlists',
  requireBandRole(['admin', 'member', 'viewer']),
  getSetlists,
);
setlistRoutes.post('/bands/:bandId/setlists', requireBandPermission('editSetlist'), postSetlist);
setlistRoutes.get(
  '/setlists/:id',
  requireSetlistRole(['admin', 'member', 'viewer']),
  getSetlistById,
);
setlistRoutes.patch('/setlists/:id', requireSetlistPermission('editSetlist'), patchSetlist);
setlistRoutes.post('/setlists/:id/share', requireSetlistPermission('editSetlist'), postShare);
setlistRoutes.post(
  '/setlists/:id/songs',
  requireSetlistPermission('editSetlist'),
  postSetlistSongs,
);
setlistRoutes.post(
  '/setlists/:id/songs/:songId/transpose',
  requireSetlistPermission('transposeSave'),
  postSongTranspose,
);
setlistRoutes.delete('/setlists/:id', requireSetlistPermission('deleteSetlist'), removeSetlist);

import { Router } from 'express';
import {
  deleteInstrument,
  deleteMember,
  getBandById,
  getBands,
  getBandPhotoById,
  patchBand,
  patchMemberInstrument,
  patchMemberRole,
  postBand,
  patchInstrument,
  postInstrument,
  putBandPhoto,
  removeBand,
} from '../controllers/band.controller.js';
import {
  getBandInvites,
  postBandInvite,
  removeBandInvite,
} from '../controllers/invite.controller.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { getSongsForBand } from '../controllers/song.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireBandPermission, requireBandRole } from '../middleware/rbac.js';
import multer from 'multer';

export const bandRoutes = Router();
bandRoutes.use(requireAuth);
bandRoutes.get('/', getBands);
bandRoutes.post('/', postBand);
bandRoutes.get('/:id', getBandById);
bandRoutes.get('/:id/photo', requireBandRole(['admin', 'member', 'viewer']), getBandPhotoById);
// Members join only by accepting an invitation (no direct add by email).
// At most 20 new invitations per band per hour.
const inviteLimiter = rateLimit({
  limit: 20,
  windowMs: 60 * 60 * 1000,
  key: (request) => `invite:${String(request.params.bandId)}`,
  message: 'Too many invitations for this band. Please try again in an hour.',
});
bandRoutes.post(
  '/:bandId/invites',
  requireBandPermission('addMember'),
  inviteLimiter,
  postBandInvite,
);
bandRoutes.get('/:bandId/invites', requireBandPermission('addMember'), getBandInvites);
bandRoutes.delete(
  '/:bandId/invites/:inviteId',
  requireBandPermission('addMember'),
  removeBandInvite,
);
bandRoutes.patch('/:id/members/:userId', requireBandPermission('addMember'), patchMemberRole);
bandRoutes.patch(
  '/:id/members/:userId/instrument',
  requireBandPermission('editBand'),
  patchMemberInstrument,
);
bandRoutes.delete('/:id/members/:userId', requireBandPermission('addMember'), deleteMember);
bandRoutes.get('/:id/songs', requireBandRole(['admin', 'member', 'viewer']), getSongsForBand);
bandRoutes.patch('/:id', requireBandPermission('editBand'), patchBand);
bandRoutes.post('/:id/instruments', requireBandPermission('editBand'), postInstrument);
bandRoutes.patch('/:id/instruments/:name', requireBandPermission('editBand'), patchInstrument);
bandRoutes.delete('/:id/instruments/:name', requireBandPermission('editBand'), deleteInstrument);
bandRoutes.put(
  '/:id/photo',
  requireBandPermission('editBand'),
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 1024 * 1024 },
    fileFilter: (_request, file, callback) =>
      callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
  }).single('photo'),
  putBandPhoto,
);
bandRoutes.delete('/:id', requireBandPermission('deleteBand'), removeBand);

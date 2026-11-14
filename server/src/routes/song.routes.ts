import { Router } from 'express';
import {
  getSetlistsForSong,
  getSongById,
  patchSection,
  patchStructure,
  patchView,
  patchGuitarSettings,
  patchCapoLink,
  patchAssignView,
  deleteNotation,
  postNotation,
  postNotationMove,
  postCapoStep,
  postSection,
  postSectionOrder,
  postSong,
  removeSection,
  removeView,
  removeSong,
} from '../controllers/song.controller.js';
import { requireAuth } from '../middleware/auth.js';

export const songRoutes = Router();
songRoutes.use(requireAuth);
songRoutes.get('/:id', getSongById);
songRoutes.get('/:id/setlists', getSetlistsForSong);
songRoutes.post('/', postSong);
// View routes take ?performer=<userId> for a performer's own tab (none = the shared view).
songRoutes.patch('/:id/views/:instrument', patchView);
songRoutes.patch('/:id/views/:instrument/guitar', patchGuitarSettings);
// Give an unassigned (legacy) view to a performer: { performerId }.
songRoutes.patch('/:id/views/:instrument/assign', patchAssignView);
songRoutes.delete('/:id/views/:instrument', removeView);
songRoutes.patch('/:id/structure', patchStructure);
// Linked capo: step every guitar tab by -1 / +1, and turn the link on or off.
songRoutes.post('/:id/capo-step', postCapoStep);
songRoutes.patch('/:id/capo-link', patchCapoLink);
// Notation tabs per lineup entry: { instrument, performerId } (delete hides the tab; post adds it back).
songRoutes.delete('/:id/notations', deleteNotation);
songRoutes.post('/:id/notations', postNotation);
songRoutes.post('/:id/notations/move', postNotationMove);
songRoutes.delete('/:id', removeSong);
songRoutes.post('/:id/views/:instrument/sections', postSection);
songRoutes.post('/:id/views/:instrument/sections/reorder', postSectionOrder);
songRoutes.patch('/:id/views/:instrument/sections/:sectionId', patchSection);
songRoutes.delete('/:id/views/:instrument/sections/:sectionId', removeSection);

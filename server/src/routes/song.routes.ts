import { Router } from 'express';
import {
  getSetlistsForSong,
  getSongById,
  patchSection,
  patchStructure,
  patchView,
  patchGuitarSettings,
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
songRoutes.patch('/:id/views/:instrument', patchView);
songRoutes.patch('/:id/views/:instrument/guitar', patchGuitarSettings);
songRoutes.delete('/:id/views/:instrument', removeView);
songRoutes.patch('/:id/structure', patchStructure);
songRoutes.delete('/:id', removeSong);
songRoutes.post('/:id/views/:instrument/sections', postSection);
songRoutes.post('/:id/views/:instrument/sections/reorder', postSectionOrder);
songRoutes.patch('/:id/views/:instrument/sections/:sectionId', patchSection);
songRoutes.delete('/:id/views/:instrument/sections/:sectionId', removeSection);

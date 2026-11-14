// FILE: client/src/app/features/songs/song-view/song-view-leave-guard.ts
// PURPOSE: The song page's "unsaved changes" guard, kept in its own small file so the routes can
//          use it without loading the whole song page into the main bundle.
import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmDialogService } from '../../../shared/confirm-dialog/confirm-dialog';
import type { SongViewComponent } from './song-view';

// Ask before leaving the page while the song is in edit mode.
export const songViewLeaveGuard: CanDeactivateFn<SongViewComponent> = (component) => {
  if (!component.editMode()) {
    return true;
  }
  return inject(ConfirmDialogService).open({
    title: 'Unsaved changes',
    message: 'You have unsaved changes. Leave without saving?',
    confirmLabel: 'Leave',
  });
};

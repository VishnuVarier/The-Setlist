import { Routes } from '@angular/router';
import { authGuard, setPasswordGuard } from './core/auth';
import { songViewLeaveGuard } from './features/songs/song-view/song-view-leave-guard';

// Every page is loaded only when it is first opened (lazy), so the first download stays small.
export const routes: Routes = [
  { path: '', redirectTo: 'bands', pathMatch: 'full' },
  {
    path: 'auth',
    loadComponent: () => import('./features/auth/auth').then((m) => m.AuthComponent),
  },
  {
    path: 'set-password',
    loadComponent: () => import('./features/auth/set-password').then((m) => m.SetPasswordComponent),
    canActivate: [setPasswordGuard],
  },
  {
    path: 'bands',
    loadComponent: () => import('./features/bands/bands').then((m) => m.BandsComponent),
    canActivate: [authGuard],
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings').then((m) => m.SettingsComponent),
    canActivate: [authGuard],
  },
  { path: 'account', redirectTo: 'settings' },
  // "Add setlist" / "Add song" pages come before the band layout so they are matched first.
  {
    path: 'bands/:bandId/setlists/new',
    loadComponent: () =>
      import('./features/setlists/setlist-create').then((m) => m.SetlistCreateComponent),
    canActivate: [authGuard],
  },
  {
    path: 'bands/:bandId/songs/new',
    loadComponent: () =>
      import('./features/songs/song-editor/song-editor').then((m) => m.SongEditorComponent),
    canActivate: [authGuard],
  },
  // One band: shared layout (name + tabs) with one child route per tab.
  {
    path: 'bands/:bandId',
    loadComponent: () => import('./features/band/band-layout').then((m) => m.BandLayoutComponent),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'setlists', pathMatch: 'full' },
      {
        path: 'setlists',
        loadComponent: () =>
          import('./features/setlists/setlists').then((m) => m.SetlistsComponent),
      },
      {
        path: 'songs',
        loadComponent: () =>
          import('./features/songs/song-list/song-list').then((m) => m.SongListComponent),
      },
      {
        path: 'members',
        loadComponent: () =>
          import('./features/band/band-members').then((m) => m.BandMembersComponent),
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/band/band-settings').then((m) => m.BandSettingsComponent),
      },
    ],
  },
  {
    path: 'setlists/:id',
    loadComponent: () =>
      import('./features/setlists/setlist-detail').then((m) => m.SetlistDetailComponent),
    canActivate: [authGuard],
  },
  {
    path: 'songs/:id',
    loadComponent: () =>
      import('./features/songs/song-view/song-view').then((m) => m.SongViewComponent),
    canActivate: [authGuard],
    canDeactivate: [songViewLeaveGuard],
  },
];

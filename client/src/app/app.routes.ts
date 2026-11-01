import { Routes } from '@angular/router';
import { AuthComponent } from './features/auth/auth';
import { BandsComponent } from './features/bands/bands';
import { SetlistsComponent } from './features/setlists/setlists';
import { SongViewComponent, songViewLeaveGuard } from './features/songs/song-view/song-view';
import { SongEditorComponent } from './features/songs/song-editor/song-editor';
import { SetlistDetailComponent } from './features/setlists/setlist-detail';
import { SetlistCreateComponent } from './features/setlists/setlist-create';
import { SongListComponent } from './features/songs/song-list/song-list';
import { authGuard, setPasswordGuard } from './core/auth';
import { SetPasswordComponent } from './features/auth/set-password';
import { SettingsComponent } from './features/settings/settings';
import { BandLayoutComponent } from './features/band/band-layout';
import { BandMembersComponent } from './features/band/band-members';
import { BandSettingsComponent } from './features/band/band-settings';

export const routes: Routes = [
  { path: '', redirectTo: 'bands', pathMatch: 'full' },
  { path: 'auth', component: AuthComponent },
  { path: 'set-password', component: SetPasswordComponent, canActivate: [setPasswordGuard] },
  { path: 'bands', component: BandsComponent, canActivate: [authGuard] },
  { path: 'settings', component: SettingsComponent, canActivate: [authGuard] },
  { path: 'account', redirectTo: 'settings' },
  // "Add setlist" / "Add song" pages come before the band layout so they are matched first.
  {
    path: 'bands/:bandId/setlists/new',
    component: SetlistCreateComponent,
    canActivate: [authGuard],
  },
  { path: 'bands/:bandId/songs/new', component: SongEditorComponent, canActivate: [authGuard] },
  // One band: shared layout (name + tabs) with one child route per tab.
  {
    path: 'bands/:bandId',
    component: BandLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'setlists', pathMatch: 'full' },
      { path: 'setlists', component: SetlistsComponent },
      { path: 'songs', component: SongListComponent },
      { path: 'members', component: BandMembersComponent },
      { path: 'settings', component: BandSettingsComponent },
    ],
  },
  { path: 'setlists/:id', component: SetlistDetailComponent, canActivate: [authGuard] },
  {
    path: 'songs/:id',
    component: SongViewComponent,
    canActivate: [authGuard],
    canDeactivate: [songViewLeaveGuard],
  },
];

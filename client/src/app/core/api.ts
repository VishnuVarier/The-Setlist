import { Injectable } from '@angular/core';
import { HttpInterceptorFn, HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService, SKIP_AUTH } from './auth';
import { catchError, switchMap, throwError } from 'rxjs';

export interface BandMember {
  userId: string | { _id: string; name: string; email: string };
  role: 'admin' | 'member' | 'viewer';
  // Default instrument for new songs; set in Band settings.
  instrument?: string;
}
export interface Band {
  _id: string;
  name: string;
  members?: BandMember[];
  // Instruments the band uses, e.g. ["Vocals", "Guitar"]; always at least one.
  instruments?: string[];
}
export interface Setlist {
  _id: string;
  bandId: string;
  name: string;
  venue?: string;
  date?: string;
  songs?: Array<{
    songId:
      | string
      | {
          _id: string;
          title: string;
          artist?: string;
          originalKey: string;
          durationSeconds?: number;
          lineup?: Array<{ userId: string | { _id: string; name: string }; instrument: string }>;
        };
    order: number;
    notes?: string;
    transposeSemitones?: number;
  }>;
  // Band members playing this setlist (ids, or { _id, name } when loaded with names).
  members?: Array<string | { _id: string; name: string }>;
  stats?: {
    knownDurationSeconds: number;
    withoutDurationCount: number;
    performerCount: number;
    performers?: string[];
  };
}
// What the server sends back after adding several songs to a setlist.
export interface AddSongsResult {
  setlist: Setlist;
  added: string[];
  skipped: string[];
}
export interface Song {
  _id: string;
  bandId: string;
  // null when the creator has deleted their account (show "Former member").
  createdBy: string | null;
  title: string;
  artist?: string;
  originalKey: string;
  baseScaleSystem: 'western' | 'carnatic';
  baseRaga?: string;
  tempo?: number;
  timeSignature?: string;
  durationSeconds?: number;
  lineup: Array<{ userId: string | { _id: string; name: string }; instrument: string }>;
  views: Array<{
    instrument: string;
    type: string;
    // Guitar views only: capo fret (0 or missing = no capo).
    capo?: number;
    // Guitar views only: a short note about the guitar tone.
    tone?: string;
    sections: Array<{
      id: string;
      type: string;
      label: string;
      order: number;
      content: string;
      notes?: string;
      // Only used when type is "other": a custom heading.
      customTitle?: string;
    }>;
  }>;
}

// An invitation addressed to the logged-in user (only safe fields).
export interface MyInvite {
  inviteId: string;
  bandName: string;
  role: 'admin' | 'member' | 'viewer';
  inviterName: string;
  expiresAt: string;
}

// What deleting the account would do (from GET /api/account/deletion-preview).
export interface AccountDeletionPreview {
  blockers: Array<{ bandId: string; bandName: string; reason: string }>;
  willLeaveBands: string[];
  willDeleteBands: string[];
  pendingInvitesToCancel: number;
}

// A band's pending invitation, as seen by its admins.
export interface BandInvite {
  _id: string;
  email: string;
  role: 'admin' | 'member' | 'viewer';
  inviterName: string;
  expiresAt: string;
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (request.context.get(SKIP_AUTH)) return next(request);
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.token();
  const authorized = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
  return next(authorized).pipe(
    catchError((error) => {
      // The server wants a new password first: send the user to the set-password page.
      if (error.status === 403 && error.error?.code === 'PASSWORD_CHANGE_REQUIRED') {
        auth.setMustChangePassword(true);
        router.navigateByUrl('/set-password');
        return throwError(() => error);
      }
      if (error.status !== 401 || !auth.hasRefreshToken()) {
        if (error.status === 401) auth.clearSession();
        return throwError(() => error);
      }
      return auth.refresh().pipe(
        switchMap(() =>
          next(request.clone({ setHeaders: { Authorization: `Bearer ${auth.token()}` } })),
        ),
        catchError((refreshError) => {
          auth.clearSession();
          return throwError(() => refreshError);
        }),
      );
    }),
  );
};

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  // Load the bands available to the signed-in musician.
  bands() {
    return this.http.get<Band[]>('/api/bands');
  }
  // Load one band for its details card.
  band(id: string) {
    return this.http.get<Band>(`/api/bands/${id}`);
  }
  // Create a band for the current musician.
  createBand(name: string) {
    return this.http.post<Band>('/api/bands', { name });
  }
  // Invite an email address to a band (admins only); the reply is always "Invitation sent".
  inviteToBand(bandId: string, email: string, role: 'admin' | 'member' | 'viewer') {
    return this.http.post<{ message: string }>(`/api/bands/${bandId}/invites`, { email, role });
  }
  // List a band's pending invitations (admins only).
  bandInvites(bandId: string) {
    return this.http.get<BandInvite[]>(`/api/bands/${bandId}/invites`);
  }
  // Cancel one of a band's pending invitations (admins only).
  cancelBandInvite(bandId: string, inviteId: string) {
    return this.http.delete<void>(`/api/bands/${bandId}/invites/${inviteId}`);
  }
  // Change the logged-in user's name.
  updateAccountName(name: string) {
    return this.http.patch<{ id: string; name: string; email: string }>('/api/account', { name });
  }
  // Change the logged-in user's password; the reply holds fresh tokens.
  changePassword(currentPassword: string, newPassword: string) {
    return this.http.post<{
      accessToken: string;
      refreshToken: string;
      mustChangePassword: boolean;
    }>('/api/auth/change-password', {
      currentPassword,
      newPassword,
    });
  }
  // Ask what deleting the logged-in account would do.
  accountDeletionPreview() {
    return this.http.get<AccountDeletionPreview>('/api/account/deletion-preview');
  }
  // Delete the logged-in account; the server re-checks the typed email and password.
  deleteAccount(email: string, currentPassword: string) {
    return this.http.delete<void>('/api/account', { body: { email, currentPassword } });
  }
  // List invitations sent to the logged-in user.
  myInvites() {
    return this.http.get<MyInvite[]>('/api/invites');
  }
  // Accept an invitation and get the band back.
  acceptInvite(inviteId: string) {
    return this.http.post<Band>(`/api/invites/${inviteId}/accept`, {});
  }
  // Decline an invitation.
  declineInvite(inviteId: string) {
    return this.http.post<void>(`/api/invites/${inviteId}/decline`, {});
  }
  // Change a member's role as an administrator.
  changeMemberRole(bandId: string, userId: string, role: 'admin' | 'member' | 'viewer') {
    return this.http.patch<Band>(`/api/bands/${bandId}/members/${userId}`, { role });
  }
  // Set or clear (null) a member's default instrument for new songs (admins only).
  setMemberInstrument(bandId: string, userId: string, instrument: string | null) {
    return this.http.patch<Band>(`/api/bands/${bandId}/members/${userId}/instrument`, {
      instrument,
    });
  }
  // Remove a member as an administrator.
  removeMember(bandId: string, userId: string) {
    return this.http.delete<Band>(`/api/bands/${bandId}/members/${userId}`);
  }
  // Update an administrator-controlled band name.
  // Add an instrument to a band (admins only); returns the updated band.
  addBandInstrument(bandId: string, name: string) {
    return this.http.post<Band>(`/api/bands/${bandId}/instruments`, { name });
  }
  // Rename one of a band's instruments; songs that use it are renamed too (admins only).
  renameBandInstrument(bandId: string, oldName: string, newName: string) {
    return this.http.patch<Band>(
      `/api/bands/${bandId}/instruments/${encodeURIComponent(oldName)}`,
      { name: newName },
    );
  }
  // Remove an instrument from a band (admins only); 409 if songs still use it.
  removeBandInstrument(bandId: string, name: string) {
    return this.http.delete<Band>(`/api/bands/${bandId}/instruments/${encodeURIComponent(name)}`);
  }
  updateBand(id: string, name: string) {
    return this.http.patch<Band>(`/api/bands/${id}`, { name });
  }
  // Upload an administrator-controlled band photo without writing it to disk.
  uploadBandPhoto(id: string, file: File) {
    const data = new FormData();
    data.append('photo', file);
    return this.http.put<Band>(`/api/bands/${id}/photo`, data);
  }
  // Delete a band and its related content.
  deleteBand(id: string) {
    return this.http.delete<void>(`/api/bands/${id}`);
  }
  // Return the URL for the member-visible photo endpoint.
  bandPhotoUrl(id: string) {
    return `/api/bands/${id}/photo`;
  }
  // Load a protected band photo through HttpClient so the auth interceptor can attach the token.
  bandPhoto(id: string) {
    return this.http.get(this.bandPhotoUrl(id), { responseType: 'blob' });
  }
  // Load setlists for one band.
  setlists(bandId: string) {
    return this.http.get<Setlist[]>(`/api/bands/${bandId}/setlists`);
  }
  // Load one setlist for detailed song management.
  setlist(id: string) {
    return this.http.get<Setlist>(`/api/setlists/${id}`);
  }
  // Save the ordered songs assigned to a setlist.
  updateSetlistSongs(id: string, songs: Setlist['songs']) {
    return this.http.patch<Setlist>(`/api/setlists/${id}`, { songs });
  }
  // Add several songs to the end of a setlist with one request.
  addSongsToSetlist(id: string, songIds: string[]) {
    return this.http.post<AddSongsResult>(`/api/setlists/${id}/songs`, { songIds });
  }
  // Save one song's transpose value inside a setlist.
  transposeSetlistSong(id: string, songId: string, transposeSemitones: number) {
    return this.http.post<Setlist>(`/api/setlists/${id}/songs/${songId}/transpose`, {
      transposeSemitones,
    });
  }
  // Change only the given setlist fields (name, venue, date as YYYY-MM-DD, songs with ids only).
  updateSetlistDetails(
    id: string,
    changes: {
      name?: string;
      venue?: string;
      date?: string;
      songs?: Array<{ songId: string; order: number; notes?: string; transposeSemitones: number }>;
      members?: string[];
    },
  ) {
    return this.http.patch<Setlist>(`/api/setlists/${id}`, changes);
  }
  // Delete a setlist (admins only); its songs stay in the band.
  deleteSetlist(id: string) {
    return this.http.delete<void>(`/api/setlists/${id}`);
  }
  // Delete a song from the band (admins only); the server also removes it from every setlist.
  deleteSong(id: string) {
    return this.http.delete<void>(`/api/songs/${id}`);
  }
  // Load existing songs for a band.
  songs(bandId: string) {
    return this.http.get<Song[]>(`/api/bands/${bandId}/songs`);
  }
  // Create a setlist for one band.
  createSetlist(
    bandId: string,
    input: { name: string; venue?: string; date?: string; members?: string[] },
  ) {
    return this.http.post<Setlist>(`/api/bands/${bandId}/setlists`, input);
  }
  // Load one song by id.
  song(id: string) {
    return this.http.get<Song>(`/api/songs/${id}`);
  }
  // Load setlists that contain a song when it has no setlist context.
  songSetlists(id: string) {
    return this.http.get<Setlist[]>(`/api/songs/${id}/setlists`);
  }
  // Create a song for a band.
  createSong(
    input: Partial<Song> & {
      bandId: string;
      title: string;
      originalKey: string;
      baseScaleSystem: 'western' | 'carnatic';
    },
  ) {
    return this.http.post<Song>('/api/songs', input);
  }
  // Update one instrument view.
  updateSongView(
    id: string,
    instrument: string,
    type: string,
    sections: Song['views'][number]['sections'],
  ) {
    return this.http.patch<Song>(`/api/songs/${id}/views/${instrument}`, { type, sections });
  }
  // Save only the changed song details; null clears the duration or tempo.
  updateSongStructure(
    id: string,
    changes: {
      title?: string;
      artist?: string;
      tempo?: number | null;
      lineup?: Song['lineup'];
      durationSeconds?: number | null;
      originalKey?: string;
    },
  ) {
    const body: {
      title?: string;
      artist?: string;
      tempo?: number | null;
      lineup?: Array<{ userId: string; instrument: string }>;
      durationSeconds?: number | null;
      originalKey?: string;
    } = {};
    if (changes.originalKey) {
      body.originalKey = changes.originalKey;
    }
    if (changes.title !== undefined) {
      body.title = changes.title;
    }
    if (changes.artist !== undefined) {
      body.artist = changes.artist;
    }
    if (changes.tempo !== undefined) {
      body.tempo = changes.tempo;
    }
    if (changes.lineup) {
      body.lineup = changes.lineup.map((entry) => ({
        userId: typeof entry.userId === 'string' ? entry.userId : entry.userId._id,
        instrument: entry.instrument,
      }));
    }
    if (changes.durationSeconds !== undefined) {
      body.durationSeconds = changes.durationSeconds;
    }
    return this.http.patch<Song>(`/api/songs/${id}/structure`, body);
  }
  // Save the changed capo fret (0–11) and/or tone note of a guitar view.
  updateGuitarSettings(id: string, instrument: string, changes: { capo?: number; tone?: string }) {
    return this.http.patch<Song>(`/api/songs/${id}/views/${instrument}/guitar`, changes);
  }
  // Add one section to an instrument view (the server creates the view if needed).
  addSongSection(
    id: string,
    instrument: string,
    section: {
      type: string;
      label?: string;
      content: string;
      notes?: string;
      customTitle?: string;
    },
  ) {
    return this.http.post<Song>(`/api/songs/${id}/views/${instrument}/sections`, section);
  }
  // Change only the type, label, content and/or notes of one section.
  updateSongSection(
    id: string,
    instrument: string,
    sectionId: string,
    changes: {
      type?: string;
      label?: string;
      content?: string;
      notes?: string;
      customTitle?: string;
    },
  ) {
    return this.http.patch<Song>(
      `/api/songs/${id}/views/${instrument}/sections/${sectionId}`,
      changes,
    );
  }
  // Delete one whole instrument view (notation) from a song (admins only).
  deleteSongView(id: string, instrument: string) {
    return this.http.delete<Song>(`/api/songs/${id}/views/${instrument}`);
  }
  // Delete one section from an instrument view.
  deleteSongSection(id: string, instrument: string, sectionId: string) {
    return this.http.delete<Song>(`/api/songs/${id}/views/${instrument}/sections/${sectionId}`);
  }
  // Save a new section order as a list of section ids.
  reorderSongSections(id: string, instrument: string, sectionIds: string[]) {
    return this.http.post<Song>(`/api/songs/${id}/views/${instrument}/sections/reorder`, {
      sectionIds,
    });
  }
  // Save a transpose value on one setlist entry, never on the original song.
}

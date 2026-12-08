import { Component, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AddSongsResult, ApiService, Band, Setlist, Song } from '../../core/api';
import { AuthService } from '../../core/auth';
import { timeout } from 'rxjs';
import { formatDurationWords, formatSetlistDuration } from '@setlist/shared/time';
import { capitalize, pluralize } from '@setlist/shared/text';
import { sortPerformers, sortTexts } from '@setlist/shared/sort';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog';
import { formatDate } from '@setlist/shared/date';
import { transposeChord } from '@setlist/shared';
import { DateInputComponent } from '../../shared/date-input/date-input';
import { SongPickerComponent } from './song-picker';

// One song row while editing: the song id as a plain string, never a populated object.
type DraftSong = { songId: string; order: number; notes?: string; transposeSemitones: number };

@Component({
  selector: 'app-setlist-detail',
  imports: [CommonModule, FormsModule, RouterLink, DateInputComponent, SongPickerComponent],
  templateUrl: './setlist-detail.html',
  styleUrl: './setlist-detail.css',
})
export class SetlistDetailComponent implements OnInit, OnDestroy {
  setlist = signal<Setlist | undefined>(undefined);
  bandName = signal('');
  songs = signal<Song[]>([]);
  // True while the "Add songs" dialog is open.
  pickerOpen = signal(false);
  // Song ids just added with the picker, for a short entrance on those rows only.
  newSongIds = signal<string[]>([]);
  // Ids of the songs saved in this setlist.
  savedSongIds = computed(() => {
    return (this.setlist()?.songs ?? []).map((song) => this.songId(song.songId));
  });
  canEdit = signal(false);
  isAdmin = signal(false);
  bandMembers = signal<NonNullable<Band['members']>>([]);
  // Edit mode: ids of the band members chosen for this setlist.
  draftMembers: string[] = [];
  // Edit mode: details and song list are copies until Save.
  editingDetails = signal(false);
  draftSongs: DraftSong[] = [];
  editName = '';
  editVenue = '';
  editDate = '';
  editDateValid = true;
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  private messageTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly confirmDialog: ConfirmDialogService,
  ) {}

  // Load the setlist and all songs that can be added to it.
  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.showMessage('No setlist was selected.', 'error');
      return;
    }
    this.api
      .setlist(id)
      .pipe(timeout({ first: 8000 }))
      .subscribe({
        next: (setlist) => {
          this.setlist.set(setlist);
          this.api.band(String(setlist.bandId)).subscribe({
            next: (band) => {
              this.bandName.set(band.name);
              // Members are listed by name (a sorted copy).
              this.bandMembers.set(
                sortPerformers(band.members || [], (member) => ({
                  name: this.memberName(member),
                  id: this.memberId(member),
                })),
              );
              const member = band.members?.find(
                (item) =>
                  (typeof item.userId === 'string' ? item.userId : item.userId._id) ===
                  this.auth.currentUser()?.id,
              );
              this.canEdit.set(member !== undefined && member.role !== 'viewer');
              this.isAdmin.set(member?.role === 'admin');
            },
            error: () => undefined,
          });
          this.api
            .songs(String(setlist.bandId))
            .pipe(timeout({ first: 8000 }))
            .subscribe({
              next: (songs) => this.songs.set(songs),
              error: (error) =>
                this.showMessage(
                  error.error?.message ||
                    (error.name === 'TimeoutError'
                      ? 'The songs request timed out.'
                      : 'Could not load songs.'),
                  'error',
                ),
            });
        },
        error: (error) =>
          this.showMessage(
            error.error?.message ||
              (error.name === 'TimeoutError'
                ? 'The setlist request timed out.'
                : 'Could not load the setlist.'),
            'error',
          ),
      });
  }

  // Clear the message timer when leaving the page.
  ngOnDestroy() {
    clearTimeout(this.messageTimer);
  }

  // Open edit mode with copies of the name, venue, date (YYYY-MM-DD) and song list.
  startEditDetails() {
    const current = this.setlist();
    if (!current || !this.canEdit()) return;
    this.editName = current.name;
    this.editVenue = current.venue || '';
    this.editDate = current.date ? String(current.date).slice(0, 10) : '';
    this.editDateValid = true;
    this.draftSongs = this.savedSongs();
    this.draftMembers = this.savedMemberIds();
    this.editingDetails.set(true);
  }

  // Leave edit mode without saving anything.
  cancelEditDetails() {
    this.editingDetails.set(false);
  }

  // The saved song list in the plain shape we send to the server.
  private savedSongs(): DraftSong[] {
    return (this.setlist()?.songs ?? []).map((song, index) => ({
      songId: this.songId(song.songId),
      order: index + 1,
      notes: song.notes,
      transposeSemitones: song.transposeSemitones || 0,
    }));
  }

  // Send only the fields that changed (details and/or song list) in one request.
  saveDetails() {
    const current = this.setlist();
    if (!current || !this.canEdit()) return;
    const name = this.editName.trim();
    if (!name) {
      this.showMessage('The setlist needs a name.', 'error');
      return;
    }
    if (!this.editDateValid) {
      this.showMessage('Enter a real date as dd-mm-yyyy.', 'error');
      return;
    }
    const changes: {
      name?: string;
      venue?: string;
      date?: string;
      songs?: DraftSong[];
      members?: string[];
    } = {};
    if (name !== current.name) {
      changes.name = name;
    }
    if (this.editVenue.trim() !== (current.venue || '')) {
      changes.venue = this.editVenue.trim();
    }
    const oldDate = current.date ? String(current.date).slice(0, 10) : '';
    // An empty date box leaves the saved date as it is.
    if (this.editDate && this.editDate !== oldDate) {
      changes.date = this.editDate;
    }
    const songs = this.draftSongs.map((song, index) => ({ ...song, order: index + 1 }));
    if (JSON.stringify(songs) !== JSON.stringify(this.savedSongs())) {
      changes.songs = songs;
    }
    const oldMembers = [...this.savedMemberIds()].sort();
    const newMembers = [...this.draftMembers].sort();
    if (JSON.stringify(oldMembers) !== JSON.stringify(newMembers)) {
      changes.members = this.draftMembers;
    }
    if (!Object.keys(changes).length) {
      this.editingDetails.set(false);
      return;
    }
    this.api.updateSetlistDetails(current._id, changes).subscribe({
      next: (saved) => {
        this.setlist.set(saved);
        this.editingDetails.set(false);
        this.showMessage('Setlist saved.', 'success');
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not save the setlist.', 'error'),
    });
  }

  // Ask first, then delete this setlist (admins only; songs stay) and go back to the band's setlists.
  async deleteSetlist() {
    const current = this.setlist();
    if (!current || !this.isAdmin()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Delete setlist',
      message: `Delete "${current.name}"? The songs stay in the band's library.`,
      confirmLabel: 'Delete setlist',
    });
    if (!confirmed) return;
    this.api.deleteSetlist(current._id).subscribe({
      next: () => this.router.navigate(['/bands', current.bandId, 'setlists']),
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not delete the setlist.', 'error'),
    });
  }

  // The picker saved songs: show the new setlist, keep the draft in step, and say what happened.
  songsAdded(result: AddSongsResult) {
    this.newSongIds.set(result.added);
    this.setlist.set(result.setlist);
    // Add to the draft too, or pressing Save would take the new songs out again.
    for (const songId of result.added) {
      this.draftSongs.push({
        songId,
        order: this.draftSongs.length + 1,
        transposeSemitones: 0,
      });
    }
    this.pickerOpen.set(false);
    let text = `Added ${pluralize(result.added.length, 'song')}`;
    if (result.skipped.length) {
      text += `, ${result.skipped.length} already in setlist`;
    }
    this.showMessage(text, 'success');
  }

  // Remove one song from the draft list.
  removeSong(index: number) {
    this.draftSongs.splice(index, 1);
  }

  // Move one draft song up (-1) or down (+1) in the running order.
  moveSong(index: number, direction: number) {
    const target = index + direction;
    if (target < 0 || target >= this.draftSongs.length) return;
    const songs = this.draftSongs;
    [songs[index], songs[target]] = [songs[target], songs[index]];
  }

  // Resolve a stored song id to its title for display.
  songId(value: string | { _id: string }) {
    return typeof value === 'string' ? value : value._id;
  }
  songTitle(value: string | { _id: string; title: string }) {
    return typeof value === 'string'
      ? this.songs().find((song) => song._id === value)?.title || `Song ${value}`
      : value.title;
  }
  songArtist(value: string | { _id: string; artist?: string }) {
    return typeof value === 'string'
      ? this.songs().find((song) => song._id === value)?.artist || ''
      : value.artist || '';
  }
  songKey(value: string | { _id: string; originalKey: string }) {
    return typeof value === 'string'
      ? this.songs().find((song) => song._id === value)?.originalKey || ''
      : value.originalKey;
  }
  currentKey(value: string | { _id: string; originalKey: string }, transposeSemitones = 0) {
    const key = this.songKey(value);
    return key ? transposeChord(key, transposeSemitones) : '';
  }
  // Add up the durations of the songs on screen (the draft list while editing).
  durationLabel() {
    const entries = this.editingDetails() ? this.draftSongs : this.savedSongs();
    let knownSeconds = 0;
    let withoutDuration = 0;
    for (const entry of entries) {
      const seconds = this.findSong(entry.songId)?.durationSeconds;
      if (seconds === undefined || seconds === null) {
        withoutDuration += 1;
      } else {
        knownSeconds += seconds;
      }
    }
    return formatSetlistDuration(knownSeconds, entries.length, withoutDuration);
  }

  // Return "1 song" / "2 songs" using the shared plural helper.
  plural(count: number, word: string) {
    return pluralize(count, word);
  }

  // Find the full song (from the band's song list) for a setlist entry.
  private findSong(value: string | { _id: string }) {
    const id = this.songId(value);
    return this.songs().find((song) => song._id === id);
  }

  // The saved setlist members as plain id strings.
  private savedMemberIds() {
    return (this.setlist()?.members || []).map((member) =>
      typeof member === 'string' ? member : member._id,
    );
  }

  // Names of the saved setlist members, e.g. "Vishnu, Meerkat".
  setlistMemberNames() {
    const names = (this.setlist()?.members || [])
      .map((member) => {
        if (typeof member !== 'string') return member.name;
        const bandMember = this.bandMembers().find((item) => this.memberId(item) === member);
        return bandMember ? this.memberName(bandMember) : '';
      })
      .filter((name) => name);
    return sortTexts(names).join(', ');
  }

  // Tick or untick a band member for this setlist.
  toggleMember(userId: string) {
    if (this.draftMembers.includes(userId)) {
      this.draftMembers = this.draftMembers.filter((id) => id !== userId);
    } else {
      this.draftMembers = [...this.draftMembers, userId];
    }
  }

  // Return a band member's user id as a plain string.
  memberId(member: NonNullable<Band['members']>[number]) {
    return String(typeof member.userId === 'string' ? member.userId : member.userId._id);
  }

  // Return a band member's name.
  memberName(member: NonNullable<Band['members']>[number]) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }

  // Show a setlist song's duration like "3 min 0 sec", or "--:--" when it is not set.
  songDuration(value: string | { _id: string }) {
    const seconds = this.findSong(value)?.durationSeconds;
    if (seconds === undefined || seconds === null) {
      return '--:--';
    }
    return formatDurationWords(seconds);
  }

  // List a setlist song's performers as "Name (instrument)".
  songPerformers(value: string | { _id: string }) {
    const lineup = this.findSong(value)?.lineup || [];
    const names = lineupByName(lineup).map((item) => {
      const name = typeof item.userId === 'string' ? item.userId : item.userId.name;
      return `${name} (${capitalize(item.instrument)})`;
    });
    return names.join(', ') || 'No performers';
  }

  dateLabel(value?: string) {
    return formatDate(value);
  }

  // Display a success or error message and clear successful messages after four seconds.
  private showMessage(message: string, type: 'success' | 'error') {
    clearTimeout(this.messageTimer);
    this.message.set(message);
    this.messageType.set(type);
    if (type === 'success') this.messageTimer = setTimeout(() => this.message.set(''), 4000);
  }
}

// Sort a song's lineup by performer name, then instrument (a copy; for display only).
function lineupByName(lineup: Song['lineup']) {
  return sortPerformers(lineup, (item) => ({
    name: typeof item.userId === 'string' ? '' : item.userId.name,
    instrument: item.instrument,
    id: typeof item.userId === 'string' ? item.userId : item.userId._id,
  }));
}

// FILE: client/src/app/features/songs/song-list/song-list.ts
// PURPOSE: Songs tab of the band page: song cards and "Add song" (delete lives in song edit mode).
import { Component, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, Song } from '../../../core/api';
import { BandContext } from '../../band/band-context';
import { formatDurationWords } from '@setlist/shared/time';
import { capitalize } from '@setlist/shared/text';

@Component({
  selector: 'app-song-list',
  imports: [RouterLink],
  templateUrl: './song-list.html',
  styleUrl: './song-list.css',
})
export class SongListComponent implements OnInit {
  songs = signal<Song[]>([]);
  bandId = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');

  constructor(
    private readonly api: ApiService,
    private readonly context: BandContext,
  ) {}

  // Admins and members may add new items here (viewers only look).
  canEdit() {
    return this.context.canEdit();
  }

  // Load the band's songs; the band itself comes from the band page (BandContext).
  ngOnInit() {
    this.bandId = this.context.bandId();
    this.loadSongs();
  }

  // Load this band's songs.
  private loadSongs() {
    if (!this.bandId) return;
    this.api.songs(this.bandId).subscribe({
      next: (items) => this.songs.set(items),
      error: (error) => this.showMessage(error.error?.message || 'Could not load songs.', 'error'),
    });
  }

  // Show a success or error message on the page.
  private showMessage(message: string, type: 'success' | 'error') {
    this.message.set(message);
    this.messageType.set(type);
  }

  // Show a song's duration like "3 min 0 sec", or "--:--" when it is not set.
  songDuration(song: Song) {
    if (song.durationSeconds === undefined || song.durationSeconds === null) {
      return '--:--';
    }
    return formatDurationWords(song.durationSeconds);
  }

  // List the song's performers as "Name (Instrument)".
  songPerformers(song: Song) {
    const names = (song.lineup || []).map((item) => {
      const name = typeof item.userId === 'string' ? item.userId : item.userId.name;
      return `${name} (${capitalize(item.instrument)})`;
    });
    return names.join(', ') || 'No performers';
  }
}

// FILE: client/src/app/features/songs/song-list/song-list.ts
// PURPOSE: Songs tab of the band page: song cards, search and "Add song" (delete lives in song edit mode).
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, Song } from '../../../core/api';
import { BandContext } from '../../band/band-context';
import { formatDurationWords } from '@setlist/shared/time';
import { capitalize, pluralize } from '@setlist/shared/text';
import { sortPerformers } from '@setlist/shared/sort';
import { songMatchesQuery } from '../../../shared/song-search';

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
  // False until the first load finishes, so a skeleton shows instead of "No songs".
  loaded = signal(false);
  // Placeholder rows drawn while loading.
  skeletonRows = [1, 2, 3];
  // The search text; it is kept in the page address as ?q= so refresh and Back keep it.
  query = signal('');
  // The songs that fit the search.
  shownSongs = computed(() => this.songs().filter((song) => songMatchesQuery(song, this.query())));
  // The result count, e.g. "12 of 58 songs".
  countLabel = computed(() => {
    return `${this.shownSongs().length} of ${pluralize(this.songs().length, 'song')}`;
  });
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private readonly api: ApiService,
    private readonly context: BandContext,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
  ) {}

  // Admins and members may add new items here (viewers only look).
  canEdit() {
    return this.context.canEdit();
  }

  // Load the band's songs; the band itself comes from the band page (BandContext).
  ngOnInit() {
    this.bandId = this.context.bandId();
    this.loadSongs();
    // Follow the address, so the search also resets when the Songs tab link is clicked.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.query.set(params.get('q') ?? '');
    });
  }

  // Use what was typed in the search box.
  onSearch(event: Event) {
    this.setQuery((event.target as HTMLInputElement).value);
  }

  // Empty the search box and show every song again.
  clearSearch() {
    this.setQuery('');
  }

  // Store the search and copy it to the address, replacing the entry so Back is not filled up.
  private setQuery(text: string) {
    this.query.set(text);
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { q: text || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  // Load this band's songs.
  private loadSongs() {
    if (!this.bandId) return;
    this.api.songs(this.bandId).subscribe({
      next: (items) => {
        this.songs.set(items);
        this.loaded.set(true);
      },
      error: (error) => {
        this.loaded.set(true);
        this.showMessage(error.error?.message || 'Could not load songs.', 'error');
      },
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
    const names = lineupByName(song.lineup || []).map((item) => {
      const name = typeof item.userId === 'string' ? item.userId : item.userId.name;
      return `${name} (${capitalize(item.instrument)})`;
    });
    return names.join(', ') || 'No performers';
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

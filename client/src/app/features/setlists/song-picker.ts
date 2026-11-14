// FILE: client/src/app/features/setlists/song-picker.ts
// PURPOSE: Dialog for choosing several songs at once and adding them to a setlist in the chosen order.
import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AddSongsResult, ApiService, Song } from '../../core/api';
import { songMatchesQuery } from '../../shared/song-search';
import { formatDurationWords } from '@setlist/shared/time';
import { capitalize, pluralize } from '@setlist/shared/text';
import { sortPerformers } from '@setlist/shared/sort';

@Component({
  selector: 'app-song-picker',
  imports: [RouterLink],
  templateUrl: './song-picker.html',
  styleUrl: './song-picker.css',
})
export class SongPickerComponent implements AfterViewInit, OnDestroy {
  setlistId = input.required<string>();
  bandId = input.required<string>();
  songs = input.required<Song[]>();
  // Ids of the songs already saved in the setlist.
  existingIds = input.required<string[]>();
  closed = output<void>();
  added = output<AddSongsResult>();

  query = signal('');
  // Chosen song ids, in the order they will be added.
  selectedIds = signal<string[]>([]);
  showExisting = signal(false);
  saving = signal(false);
  errorMessage = signal('');

  // The songs to list for the current search.
  shownSongs = computed(() => {
    return this.songs().filter((song) => {
      if (!this.showExisting() && this.isExisting(song)) {
        return false;
      }
      return songMatchesQuery(song, this.query());
    });
  });
  // The listed songs that can still be ticked.
  selectableSongs = computed(() => this.shownSongs().filter((song) => !this.isExisting(song)));
  // The sentence read out by screen readers when the list changes.
  countLabel = computed(() => {
    const shown = pluralize(this.shownSongs().length, 'song');
    return `${shown} shown, ${this.selectedIds().length} selected`;
  });

  private searchBox = viewChild.required<ElementRef<HTMLInputElement>>('searchBox');
  private dialogBox = viewChild.required<ElementRef<HTMLElement>>('dialogBox');
  // The button that opened the dialog gets the focus back when it closes.
  private openedFrom = document.activeElement as HTMLElement | null;

  constructor(private readonly api: ApiService) {}

  // Start with the cursor in the search box.
  ngAfterViewInit() {
    this.searchBox().nativeElement.focus();
  }

  // Give the focus back to the button that opened the dialog.
  ngOnDestroy() {
    this.openedFrom?.focus();
  }

  // Escape closes the dialog; Tab stays inside it, wrapping at both ends.
  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      this.close();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const dialog = this.dialogBox().nativeElement;
    const items = Array.from(
      dialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled)'),
    );
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    if (!dialog.contains(current) || current === dialog) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  // Close unless the songs are being saved right now.
  close() {
    if (!this.saving()) {
      this.closed.emit();
    }
  }

  // Close only when the press landed on the dark layer itself, not on the dialog.
  onBackdropPress(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  // Remember what was typed in the search box.
  onSearch(event: Event) {
    this.query.set((event.target as HTMLInputElement).value);
  }

  // Empty the search box and put the cursor back in it.
  clearSearch() {
    this.query.set('');
    this.searchBox().nativeElement.focus();
  }

  // Turn the "already in this setlist" switch on or off.
  onShowExisting(event: Event) {
    this.showExisting.set((event.target as HTMLInputElement).checked);
  }

  // True when the song is already saved in the setlist.
  isExisting(song: Song) {
    return this.existingIds().includes(song._id);
  }

  // The song's place in the selection (1, 2, 3...), or 0 when it is not selected.
  selectionNumber(song: Song) {
    return this.selectedIds().indexOf(song._id) + 1;
  }

  // Tick or untick one song; unticking moves the later songs up one place.
  toggleSong(song: Song) {
    if (this.selectionNumber(song)) {
      this.selectedIds.update((ids) => ids.filter((id) => id !== song._id));
    } else {
      this.selectedIds.update((ids) => [...ids, song._id]);
    }
  }

  // Tick every listed song that is not ticked yet, after the ones already chosen.
  selectAllShown() {
    const newIds = this.selectableSongs()
      .map((song) => song._id)
      .filter((id) => !this.selectedIds().includes(id));
    this.selectedIds.update((ids) => [...ids, ...newIds]);
  }

  // Untick everything.
  clearSelection() {
    this.selectedIds.set([]);
  }

  // Save all the chosen songs with one request; the setlist page closes the dialog afterwards.
  addSongs() {
    if (!this.selectedIds().length || this.saving()) {
      return;
    }
    this.saving.set(true);
    this.errorMessage.set('');
    this.api.addSongsToSetlist(this.setlistId(), this.selectedIds()).subscribe({
      next: (result) => {
        this.saving.set(false);
        this.added.emit(result);
      },
      error: (error) => {
        this.saving.set(false);
        this.errorMessage.set(error.error?.message || 'Could not add the songs.');
      },
    });
  }

  // Text for the main button, e.g. "Add 3 songs".
  addLabel() {
    return `Add ${pluralize(this.selectedIds().length, 'song')}`;
  }

  // One small line of song details: artist, key, duration and performers.
  songDetails(song: Song) {
    const duration =
      song.durationSeconds === undefined || song.durationSeconds === null
        ? '--:--'
        : formatDurationWords(song.durationSeconds);
    const performers = lineupByName(song.lineup || []).map((item) => {
      const name = typeof item.userId === 'string' ? item.userId : item.userId.name;
      return `${name} (${capitalize(item.instrument)})`;
    });
    const artist = song.artist || 'Unknown artist';
    return `${artist} · Key: ${song.originalKey} · ${duration} · ${performers.join(', ') || 'No performers'}`;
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

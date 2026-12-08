import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService, Setlist } from '../../core/api';
import { BandContext } from '../band/band-context';
import { LiveUpdatesService } from '../../core/live-updates';
import { formatSetlistDuration } from '@setlist/shared/time';
import { formatDate } from '@setlist/shared/date';
import { pluralize } from '@setlist/shared/text';
import { sortTexts } from '@setlist/shared/sort';

@Component({
  selector: 'app-setlists',
  imports: [CommonModule, RouterLink],
  templateUrl: './setlists.html',
  styleUrl: './setlists.css',
})
export class SetlistsComponent implements OnInit, OnDestroy {
  setlists = signal<Setlist[]>([]);
  bandId = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  // False until the first load finishes, so a skeleton shows instead of "No setlists".
  loaded = signal(false);
  // Setlists that appeared since the last load (e.g. added by a band mate), for a short entrance.
  newIds = signal<string[]>([]);
  // Placeholder rows drawn while loading.
  skeletonRows = [1, 2, 3];
  private knownIds = new Set<string>();
  private updates?: Subscription;

  constructor(
    private readonly api: ApiService,
    private readonly liveUpdates: LiveUpdatesService,
    private readonly context: BandContext,
  ) {}

  // Admins and members may add new items here (viewers only look).
  canEdit() {
    return this.context.canEdit();
  }

  // Load the band's setlists; the band itself comes from the band page (BandContext).
  ngOnInit() {
    this.bandId = this.context.bandId();
    this.loadSetlists();
    this.liveUpdates.joinBand(this.bandId);
    this.updates = this.liveUpdates.setlistChanges.subscribe(() => this.loadSetlists());
  }

  // Stop listening for live updates when leaving the page.
  ngOnDestroy() {
    this.updates?.unsubscribe();
    this.liveUpdates.disconnect();
  }

  // Load this band's setlists.
  private loadSetlists() {
    if (!this.bandId) return;
    this.api.setlists(this.bandId).subscribe({
      next: (items) => {
        this.markNew(items);
        this.setlists.set(items);
        this.loaded.set(true);
      },
      error: (error) => {
        this.loaded.set(true);
        this.showMessage(error.error?.message || 'Could not load setlists.', 'error');
      },
    });
  }

  // Remember which setlists are new since the last load (none on the first load).
  private markNew(items: Setlist[]) {
    const firstLoad = !this.loaded();
    const added = items.map((item) => item._id).filter((id) => !this.knownIds.has(id));
    this.newIds.set(firstLoad ? [] : added);
    this.knownIds = new Set(items.map((item) => item._id));
  }

  // Show an error message on the page.
  private showMessage(message: string, type: 'success' | 'error') {
    this.message.set(message);
    this.messageType.set(type);
  }

  // Describe the setlist's total length.
  durationLabel(setlist: Setlist) {
    return formatSetlistDuration(
      setlist.stats?.knownDurationSeconds || 0,
      setlist.songs?.length || 0,
      setlist.stats?.withoutDurationCount || 0,
    );
  }

  // Return "1 song" / "2 songs" using the shared plural helper.
  plural(count: number, word: string) {
    return pluralize(count, word);
  }

  // The setlist's chosen performers, separated by commas.
  memberNames(setlist: Setlist) {
    const names = (setlist.members || [])
      .map((member) => (typeof member === 'string' ? '' : member.name))
      .filter((name) => name);
    return sortTexts(names).join(', ');
  }

  // Format a stored date like "1 Nov 2026".
  dateLabel(value?: string) {
    return formatDate(value);
  }
}

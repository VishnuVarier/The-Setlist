import { Component, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, CanDeactivateFn, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, Band, Setlist, Song } from '../../../core/api';
import { AuthService } from '../../../core/auth';
import { TransposeWidgetComponent } from '../transpose-widget/transpose-widget';
import { lastValueFrom, timeout } from 'rxjs';
import { capitalizeChords, findNonChords, transposeChord } from '@setlist/shared';
import { transposeContent } from '@setlist/shared';
import { durationFromParts, durationToParts, formatDurationWords } from '@setlist/shared/time';
import { DurationInputComponent } from '../../../shared/duration-input/duration-input';
import { joinKey, KEY_ROOTS, splitKey } from '../../../shared/song-fields';
import { capitalize, formatInstrumentName } from '@setlist/shared/text';
import { ConfirmDialogService } from '../../../shared/confirm-dialog/confirm-dialog';

type SongView = Song['views'][number];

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

@Component({
  selector: 'app-song-view',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    TransposeWidgetComponent,
    DurationInputComponent,
  ],
  templateUrl: './song-view.html',
  styleUrl: './song-view.css',
})
export class SongViewComponent implements OnInit, OnDestroy {
  song = signal<Song | undefined>(undefined);
  originalKey = signal('');
  band = signal<Band | undefined>(undefined);
  contextSetlist = signal<Setlist | undefined>(undefined);
  containingSetlists = signal<Setlist[]>([]);
  selectedInstrument = signal('');
  canSave = signal(false);
  previewKey = signal('');
  previewSemitones = signal(0);
  // What is being edited: the song itself, the instrument views, or nothing.
  editTarget = signal<'song' | 'view' | null>(null);
  saving = signal(false);
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  // Which part of the page the message belongs to, so it shows next to that action.
  messageArea = signal<'page' | 'key'>('page');
  // Edit-mode copies of the song; nothing is sent until Save is clicked.
  draftLineup: Array<{ userId: string; instrument: string }> = [];
  // Duration boxes while editing the song (text, digits only).
  draftMinutes = signal('');
  draftSeconds = signal('');
  draftKeyRoot = 'C';
  draftKeyMinor = false;
  keyRoots = KEY_ROOTS;
  draftViews: SongView[] = [];
  sectionTypes = ['verse', 'chorus', 'bridge', 'instrumental', 'intro', 'outro', 'other'];
  lineupUserId = '';
  lineupInstrument = '';
  private messageTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly router: Router,
    private readonly confirmDialog: ConfirmDialogService,
  ) {}

  // Load the song, its band, and its optional setlist context.
  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.showMessage('No song was selected.', 'error');
      return;
    }
    this.api
      .song(id)
      .pipe(timeout({ first: 8000 }))
      .subscribe({
        next: (song) => {
          this.song.set(song);
          this.originalKey.set(song.originalKey);
          this.selectedInstrument.set(this.ownInstrument() || this.tabViews()[0]?.instrument || '');
          this.api.band(song.bandId).subscribe({
            next: (band) => this.setBand(band),
            error: (error) =>
              this.showMessage(error.error?.message || 'Could not load the band.', 'error'),
          });
          const setlistId = this.route.snapshot.queryParamMap.get('setlist');
          if (setlistId)
            this.api.setlist(setlistId).subscribe({
              next: (setlist) => this.contextSetlist.set(setlist),
              error: (error) =>
                this.showMessage(
                  error.error?.message || 'Could not load setlist context.',
                  'error',
                ),
            });
          else
            this.api.songSetlists(id).subscribe({
              next: (setlists) => this.containingSetlists.set(setlists),
              error: (error) =>
                this.showMessage(error.error?.message || 'Could not load song setlists.', 'error'),
            });
        },
        error: (error) =>
          this.showMessage(
            error.error?.message ||
              (error.name === 'TimeoutError'
                ? 'The song request timed out. Check that the server is running.'
                : 'Could not load the song.'),
            'error',
          ),
      });
  }

  // Store band details and create an unsaved view for the member's instrument when needed.
  private setBand(band: Band) {
    this.band.set(band);
    // The lineup dropdown starts on the band's first instrument.
    this.lineupInstrument = this.lineupInstruments()[0];
    const member = band.members?.find(
      (item) =>
        (typeof item.userId === 'string' ? item.userId : item.userId._id) ===
        this.auth.currentUser()?.id,
    );
    this.canSave.set(member !== undefined && member.role !== 'viewer');
  }

  // Return the instrument the logged-in user plays in this song's lineup, if any.
  ownInstrument() {
    const userId = this.auth.currentUser()?.id;
    const entry = this.song()?.lineup.find(
      (item) => (typeof item.userId === 'string' ? item.userId : item.userId._id) === userId,
    );
    return entry?.instrument || '';
  }

  // Build one tab per lineup instrument plus saved views, with the user's own instrument first.
  tabViews() {
    const song = this.song();
    if (!song) return [];
    const views = [...song.views];
    for (const item of song.lineup) {
      const instrument = item.instrument;
      const exists = views.some(
        (view) => view.instrument.toLowerCase() === instrument.toLowerCase(),
      );
      if (!exists) {
        views.push({
          instrument,
          type: this.defaultViewType(instrument),
          sections: [],
        });
      }
    }
    const own = this.ownInstrument().toLowerCase();
    const ownViews = views.filter((view) => view.instrument.toLowerCase() === own);
    const otherViews = views.filter((view) => view.instrument.toLowerCase() !== own);
    return [...ownViews, ...otherViews];
  }

  // Pick the default view type for an instrument (guitar=chords, vocals=lyrics, others=notes).
  private defaultViewType(instrument: string) {
    const name = instrument.toLowerCase();
    if (name === 'guitar') {
      return 'chords';
    }
    if (name === 'vocals') {
      return 'lyrics';
    }
    return 'notes';
  }

  // Return a section heading like "Verse:" from the section type.
  sectionHeading(section: Song['views'][number]['sections'][number]) {
    return `${capitalize(section.type)}:`;
  }

  // The band's instruments, used for the lineup dropdown.
  lineupInstruments() {
    const list = this.band()?.instruments;
    return list && list.length ? list : ['Vocals'];
  }

  // Show an instrument with the band's spelling (old songs may say "guitar"; the band says "Guitar").
  instrumentLabel(name: string) {
    const match = (this.band()?.instruments || []).find(
      (item) => item.toLowerCase() === (name || '').toLowerCase(),
    );
    return match || formatInstrumentName(name);
  }

  // Capitalize a word for display, e.g. "guitar" -> "Guitar".
  cap(text: string) {
    return capitalize(text);
  }

  // In a chord view: capitalize chord names after typing ("bm" becomes "Bm").
  tidyChords(view: SongView, section: SongView['sections'][number]) {
    if (view.type === 'chords') {
      section.content = capitalizeChords(section.content || '');
    }
  }

  // Words in a chord section that are not chord names (they will not be transposed).
  nonChords(view: SongView, section: SongView['sections'][number]) {
    if (view.type !== 'chords') return [];
    return findNonChords(section.content || '');
  }

  // Return the selected tab's view (the draft copy while editing).
  selectedView() {
    const views = this.editMode() ? this.draftViews : this.tabViews();
    return views.find((view) => this.isSelected(view));
  }

  // True when this tab is the selected instrument (ignoring upper/lower case).
  isSelected(view: SongView) {
    return view.instrument.toLowerCase() === this.selectedInstrument().toLowerCase();
  }

  // Switch to another instrument tab.
  selectInstrument(instrument: string) {
    this.selectedInstrument.set(instrument);
  }

  // Return the logged-in user's band membership, if any.
  private currentMember() {
    return this.band()?.members?.find(
      (item) =>
        (typeof item.userId === 'string' ? item.userId : item.userId._id) ===
        this.auth.currentUser()?.id,
    );
  }

  // True when the logged-in user is an admin of this band.
  isAdmin() {
    return this.currentMember()?.role === 'admin';
  }

  // Admins edit any view; members only views for instruments they play in this song's saved lineup.
  canEdit(view = this.selectedView()) {
    const member = this.currentMember();
    if (!member || !view || member.role === 'viewer') {
      return false;
    }
    if (member.role === 'admin') {
      return true;
    }
    const userId = this.auth.currentUser()?.id;
    return (this.song()?.lineup || []).some(
      (item) =>
        this.entryUserId(item) === userId &&
        item.instrument.toLowerCase() === view.instrument.toLowerCase(),
    );
  }

  // Return a lineup entry's user id as a plain string.
  private entryUserId(entry: Song['lineup'][number]) {
    return String(typeof entry.userId === 'string' ? entry.userId : entry.userId._id);
  }

  // Show the saved duration like "3 min 0 sec", or "--:--" when it is not set.
  durationWords() {
    const seconds = this.song()?.durationSeconds;
    if (seconds === undefined || seconds === null) {
      return '--:--';
    }
    return formatDurationWords(seconds);
  }

  // True while either the song or a view is being edited.
  editMode() {
    return this.editTarget() !== null;
  }

  // True while editing the song itself (performers, key, duration).
  editingSong() {
    return this.editTarget() === 'song';
  }

  // True while editing the sections of the instrument views.
  editingView() {
    return this.editTarget() === 'view';
  }

  // Start editing the song or the views, with copies of the saved data.
  startEdit(target: 'song' | 'view') {
    const song = this.song();
    if (!song) return;
    if (target === 'song' && !this.canSave()) return;
    if (target === 'view' && !this.canEdit()) return;
    this.draftLineup = song.lineup.map((item) => ({
      userId: this.entryUserId(item),
      instrument: item.instrument,
    }));
    const parts = durationToParts(song.durationSeconds);
    this.draftMinutes.set(parts.minutes);
    this.draftSeconds.set(parts.seconds);
    const key = splitKey(song.originalKey);
    this.draftKeyRoot = key.root;
    this.draftKeyMinor = key.minor;
    // JSON copy so typing in edit mode never changes the saved song on screen.
    this.draftViews = JSON.parse(JSON.stringify(this.tabViews()));
    this.message.set('');
    this.editTarget.set(target);
  }

  // Throw away the drafts and go back to read mode.
  cancelEdit() {
    this.editTarget.set(null);
    this.message.set('');
  }

  // Warn before closing or refreshing while an unsaved edit is active.
  @HostListener('window:beforeunload', ['$event']) beforeUnload(event: BeforeUnloadEvent) {
    if (this.editMode() && event) event.preventDefault();
  }

  // Save what is being edited (song details OR views), reload the song, and return to read mode.
  async save() {
    const song = this.song();
    if (!song || this.saving()) return;
    const target = this.editTarget();
    let durationSeconds: number | null = null;
    if (target === 'song') {
      try {
        durationSeconds = durationFromParts(this.draftMinutes(), this.draftSeconds());
      } catch (problem) {
        this.showMessage((problem as Error).message, 'error');
        return;
      }
    }
    this.saving.set(true);
    try {
      if (target === 'song') {
        await this.saveStructureChanges(song, durationSeconds);
      } else {
        for (const view of this.draftViews) {
          if (this.canEdit(view)) {
            await this.saveViewChanges(song, view);
          }
        }
      }
      this.song.set(await lastValueFrom(this.api.song(song._id)));
      this.editTarget.set(null);
      this.showMessage(target === 'song' ? 'Song saved.' : 'View saved.', 'success');
    } catch (error) {
      // Reload what did get saved so pressing Save again only sends what is still missing.
      this.song.set(await lastValueFrom(this.api.song(song._id)).catch(() => song));
      const text = (error as { error?: { message?: string } }).error?.message;
      this.showMessage(text || 'Could not save the song.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  // Send the lineup, duration and/or original key only if an admin changed them.
  private async saveStructureChanges(song: Song, durationSeconds: number | null) {
    if (!this.isAdmin()) return;
    const changes: {
      lineup?: Song['lineup'];
      durationSeconds?: number | null;
      originalKey?: string;
    } = {};
    const savedLineup = song.lineup.map((item) => ({
      userId: this.entryUserId(item),
      instrument: item.instrument,
    }));
    if (JSON.stringify(savedLineup) !== JSON.stringify(this.draftLineup)) {
      changes.lineup = this.draftLineup;
    }
    if (durationSeconds !== (song.durationSeconds ?? null)) {
      changes.durationSeconds = durationSeconds;
    }
    const key = joinKey(this.draftKeyRoot, this.draftKeyMinor);
    if (key !== song.originalKey) {
      changes.originalKey = key;
    }
    if (Object.keys(changes).length) {
      await lastValueFrom(this.api.updateSongStructure(song._id, changes));
    }
  }

  // Compare one draft view with the saved one and call the section endpoints for the differences.
  private async saveViewChanges(song: Song, draft: SongView) {
    const instrument = draft.instrument;
    const saved = song.views.find(
      (view) => view.instrument.toLowerCase() === instrument.toLowerCase(),
    );
    const savedSections = [...(saved?.sections || [])].sort((a, b) => a.order - b.order);
    // Chord names are always saved capitalized ("bm" -> "Bm").
    if (draft.type === 'chords') {
      for (const section of draft.sections) {
        section.content = capitalizeChords(section.content || '');
      }
    }
    // 1. Delete sections that were removed from the draft.
    for (const section of savedSections) {
      const kept = draft.sections.some((item) => item.id === section.id);
      if (!kept) {
        await lastValueFrom(this.api.deleteSongSection(song._id, instrument, section.id));
      }
    }
    // 2. Send only the label/content that changed.
    for (const section of draft.sections) {
      const original = savedSections.find((item) => item.id === section.id);
      if (!original) continue;
      const changes: { type?: string; content?: string; notes?: string } = {};
      if (section.type !== original.type) changes.type = section.type;
      if (section.content !== original.content) changes.content = section.content;
      if ((section.notes || '') !== (original.notes || '')) changes.notes = section.notes || '';
      if (Object.keys(changes).length) {
        await lastValueFrom(this.api.updateSongSection(song._id, instrument, section.id, changes));
      }
    }
    // 3. Add new sections; the server puts each at the end and gives it a real id.
    const serverOrder = savedSections
      .filter((section) => draft.sections.some((item) => item.id === section.id))
      .map((section) => section.id);
    for (const section of draft.sections) {
      if (!section.id.startsWith('new-')) continue;
      const updated = await lastValueFrom(
        this.api.addSongSection(song._id, instrument, {
          type: section.type,
          label: section.type,
          content: section.content,
          notes: section.notes || '',
        }),
      );
      const view = updated.views.find((item) => item.instrument === instrument);
      const created = view?.sections[view.sections.length - 1];
      if (created) {
        section.id = created.id;
        serverOrder.push(created.id);
      }
    }
    // 4. Fix the order if the draft order differs from the server's.
    const wantedOrder = draft.sections.map((section) => section.id);
    if (JSON.stringify(wantedOrder) !== JSON.stringify(serverOrder)) {
      await lastValueFrom(this.api.reorderSongSections(song._id, instrument, wantedOrder));
    }
  }

  // Ask first, then delete the whole song from the band (admins only) and go back to the band page.
  async deleteSong() {
    const song = this.song();
    if (!song || !this.isAdmin()) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Delete song',
      message: `Delete "${song.title}"? It will also be removed from every setlist.`,
      confirmLabel: 'Delete song',
    });
    if (!confirmed) return;
    this.api.deleteSong(song._id).subscribe({
      next: () => {
        // Leave edit mode first so the unsaved-changes warning does not appear.
        this.editTarget.set(null);
        this.router.navigate(['/bands', song.bandId, 'setlists']);
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not delete the song.', 'error'),
    });
  }

  // Add an empty section to the selected tab's draft.
  addDraftSection() {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    // New sections start as a verse; the type can be changed in the section's own dropdown.
    const type = 'verse';
    view.sections.push({
      id: `new-${crypto.randomUUID()}`,
      type,
      label: type,
      order: view.sections.length,
      content: '',
      notes: '',
    });
  }

  // Remove a section from the selected tab's draft.
  removeDraftSection(index: number) {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    view.sections.splice(index, 1);
  }

  // Move a draft section up (-1) or down (+1).
  moveDraftSection(index: number, direction: number) {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    const target = index + direction;
    if (target < 0 || target >= view.sections.length) return;
    const sections = view.sections;
    [sections[index], sections[target]] = [sections[target], sections[index]];
  }

  // Update the page after a successful key change.
  setlistTransposeSaved(setlist: Setlist) {
    this.contextSetlist.set(setlist);
    this.previewKey.set('');
    this.showMessage('Key saved for this setlist.', 'success', 'key');
  }

  // Find this song's entry in the setlist it was opened from (songId may be an id or a full object).
  private contextSetlistEntry() {
    const songId = this.song()?._id;
    return this.contextSetlist()?.songs?.find((item) => {
      const id = typeof item.songId === 'string' ? item.songId : item.songId._id;
      return id === songId;
    });
  }

  // Calculate the displayed key from the original song key and this setlist entry.
  displayKey() {
    const song = this.song();
    if (!song) return '';
    if (this.previewKey()) return this.previewKey();
    const entry = this.contextSetlistEntry();
    // transposeChord keeps a minor "m" (Am + 2 = Bm).
    return transposeChord(song.originalKey, entry?.transposeSemitones || 0);
  }

  // Return the saved transpose value for the current song's setlist entry.
  transposeValue() {
    const song = this.song();
    const entry = this.contextSetlistEntry();
    return entry?.transposeSemitones || 0;
  }

  // Show the key preview before the user saves it.
  previewed(key: string) {
    this.previewKey.set(key);
  }
  previewedSemitones(value: number) {
    this.previewSemitones.set(value);
  }

  // Show the section text with transposition applied only to chord views.
  viewText(view: Song['views'][number], sectionId: string) {
    const text = view.sections.find((section) => section.id === sectionId)?.content || '';
    if (view.type !== 'chords') return text;
    return transposeContent(text, this.transposeAmount());
  }

  // How many semitones chord views are moved: the setlist's saved key, or the preview.
  transposeAmount() {
    return this.contextSetlist() ? this.transposeValue() : this.previewSemitones();
  }

  // Return a readable performer name for the song header.
  performerName(performer: Song['lineup'][number]) {
    return typeof performer.userId === 'string' ? performer.userId : performer.userId.name;
  }
  memberName(member: NonNullable<Band['members']>[number]) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }

  // Return a band member's user id as a plain string (never the populated object).
  memberId(member: NonNullable<Band['members']>[number]) {
    return String(typeof member.userId === 'string' ? member.userId : member.userId._id);
  }

  // List band members who are not assigned to this song.
  notPerforming() {
    const song = this.song();
    const assigned = new Set(
      (song?.lineup || []).map((item) =>
        String(typeof item.userId === 'string' ? item.userId : item.userId._id),
      ),
    );
    return (this.band()?.members || []).filter(
      (member) =>
        !assigned.has(
          String(typeof member.userId === 'string' ? member.userId : member.userId._id),
        ),
    );
  }

  // Return a band member's name from their user id (used for draft lineup rows).
  draftPerformerName(userId: string) {
    const member = this.band()?.members?.find((item) => this.memberId(item) === userId);
    return member ? this.memberName(member) : userId;
  }

  // Add a performer to the draft lineup (admins only).
  addPerformer() {
    if (!this.isAdmin() || !this.lineupUserId || !this.lineupInstrument) return;
    this.draftLineup.push({ userId: this.lineupUserId, instrument: this.lineupInstrument });
    this.lineupUserId = '';
  }

  // Remove a performer from the draft lineup (admins only).
  removePerformer(index: number) {
    if (!this.isAdmin()) return;
    this.draftLineup.splice(index, 1);
  }

  // Clear the success timer when leaving the page.
  ngOnDestroy() {
    clearTimeout(this.messageTimer);
  }

  // Display a page message and clear successful messages after four seconds.
  private showMessage(message: string, type: 'success' | 'error', area: 'page' | 'key' = 'page') {
    clearTimeout(this.messageTimer);
    this.message.set(message);
    this.messageType.set(type);
    this.messageArea.set(area);
    if (type === 'success') this.messageTimer = setTimeout(() => this.message.set(''), 4000);
  }
}

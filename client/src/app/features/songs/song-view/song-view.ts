import { Component, HostListener, OnDestroy, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, Band, Setlist, Song } from '../../../core/api';
import { AuthService } from '../../../core/auth';
import { TransposeWidgetComponent } from '../transpose-widget/transpose-widget';
import { combineLatest, lastValueFrom, Subscription, timeout } from 'rxjs';
import { capitalizeChords, findNonChords, transposeChord } from '@setlist/shared';
import { chordTabDisplay, displayedCapo, wrapCapo } from '@setlist/shared';
import {
  buildNotationTabs,
  countDistinctPerformers,
  groupSections,
  isNotationRemoved,
  lineupMoves,
  NEW_SECTION_TYPES,
} from '@setlist/shared/songs';
import { durationFromParts, durationToParts, formatDurationWords } from '@setlist/shared/time';
import { DurationInputComponent } from '../../../shared/duration-input/duration-input';
import { joinKey, KEY_ROOTS, splitKey } from '../../../shared/song-fields';
import { capitalize, formatInstrumentName, pluralize } from '@setlist/shared/text';
import { sortPerformers, sortTabs, sortTexts } from '@setlist/shared/sort';
import { ConfirmDialogService } from '../../../shared/confirm-dialog/confirm-dialog';
import { NextSongBarComponent } from '../../../shared/next-song-bar/next-song-bar';
import { setlistStep } from '../../../shared/setlist-order';

type SongView = Song['views'][number];
type SongSection = SongView['sections'][number];

@Component({
  selector: 'app-song-view',
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    TransposeWidgetComponent,
    DurationInputComponent,
    NextSongBarComponent,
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
  // All of the band's setlists, loaded when editing so the song can be added to one.
  bandSetlists = signal<Setlist[]>([]);
  addSetlistId = '';
  addingToSetlist = signal(false);
  // The selected notation tab, as "instrument|performerId" (see viewKey).
  selectedTab = signal('');
  // Read mode only: unsaved capo steps per tab key, to preview other capo positions.
  capoPreview = signal<Record<string, number>>({});
  // The tab chosen in the "Copy from another tab" dropdown.
  copySourceKey = '';
  // The performer chosen in the "Assign to" dropdown of an unassigned tab.
  assignTo = '';
  // The lineup entry chosen in the "Add notation" dropdown ("instrument|performerId").
  addNotationKey = '';
  // The instrument chosen in the "Move to…" dropdown of a stranded tab.
  moveToInstrument = '';
  assigning = signal(false);
  canSave = signal(false);
  previewKey = signal('');
  // Semitones being previewed with the transpose box; null when nothing is previewed.
  previewSemitones = signal<number | null>(null);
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
  // Title, artist and tempo boxes while editing the song (tempo is text, digits only).
  draftTitle = '';
  draftArtist = '';
  draftTempo = '';
  draftKeyRoot = 'C';
  draftKeyMinor = false;
  keyRoots = KEY_ROOTS;
  draftViews: SongView[] = [];
  // The notation tabs built from the lineup and the saved views (own tabs first).
  readonly tabs = computed(() => this.buildTabs());
  // Read mode: the selected tab's sections grouped under their song titles (dividers).
  readonly readGroups = computed(() => {
    const key = this.selectedTab();
    const view = this.tabs().find((item) => this.viewKey(item) === key);
    return groupSections(view?.sections || []);
  });
  private messageTimer?: ReturnType<typeof setTimeout>;
  // Follows the song id and ?setlist= in the address (the page is reused for "Next song").
  private routeSubscription?: Subscription;
  // The id of the song being loaded, so a slow older reply is ignored.
  private loadingId = '';
  // True after "Next song": scroll to the top and focus the title once the new song is shown.
  private focusTitleAfterLoad = false;
  // Where this song is in the setlist it was opened from, and the next song (null when not in it).
  readonly setlistStep = computed(() => {
    const setlist = this.contextSetlist();
    const song = this.song();
    if (!setlist || !song) {
      return null;
    }
    return setlistStep(setlist.songs || [], song._id);
  });

  constructor(
    private readonly route: ActivatedRoute,
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly router: Router,
    private readonly confirmDialog: ConfirmDialogService,
  ) {}

  // Load the song, its band and its optional setlist context, again whenever the song id or
  // ?setlist= in the address changes (e.g. after "Next song").
  ngOnInit() {
    this.routeSubscription = combineLatest([
      this.route.paramMap,
      this.route.queryParamMap,
    ]).subscribe(([params, query]) => {
      this.loadSong(params.get('id'), query.get('setlist'));
    });
  }

  // Load one song (and its band and setlist context) and reset the page for it.
  private loadSong(id: string | null, setlistId: string | null) {
    if (!id) {
      this.showMessage('No song was selected.', 'error');
      return;
    }
    this.loadingId = id;
    // A new song starts in read mode with nothing previewed.
    this.editTarget.set(null);
    this.clearPreview();
    this.resetCapoPreview();
    this.message.set('');
    this.containingSetlists.set([]);
    this.api
      .song(id)
      .pipe(timeout({ first: 8000 }))
      .subscribe({
        next: (song) => {
          if (this.loadingId !== id) return;
          this.song.set(song);
          this.originalKey.set(song.originalKey);
          this.selectedTab.set(this.firstTabKey());
          this.api.band(song.bandId).subscribe({
            next: (band) => {
              this.setBand(band);
              // Roles are known now; pick a tab again only if the chosen one is not shown.
              const shown = this.tabViews().some((view) => this.isSelected(view));
              if (!shown) {
                this.selectedTab.set(this.firstTabKey());
              }
            },
            error: (error) =>
              this.showMessage(error.error?.message || 'Could not load the band.', 'error'),
          });
          if (setlistId)
            this.api.setlist(setlistId).subscribe({
              next: (setlist) => this.contextSetlist.set(setlist),
              // No setlist: the "Next song" bar and setlist links are simply not shown.
              error: () => this.contextSetlist.set(undefined),
            });
          else {
            this.contextSetlist.set(undefined);
            this.api.songSetlists(id).subscribe({
              next: (setlists) => this.containingSetlists.set(setlists),
              error: (error) =>
                this.showMessage(error.error?.message || 'Could not load song setlists.', 'error'),
            });
          }
          this.focusTitleIfAsked();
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

  // After "Next song": scroll to the top and move focus to the title so it is announced.
  private focusTitleIfAsked() {
    if (!this.focusTitleAfterLoad) return;
    this.focusTitleAfterLoad = false;
    // Wait one tick so the new title is on the page.
    setTimeout(() => {
      window.scrollTo(0, 0);
      document.getElementById('song-title')?.focus();
    });
  }

  // Open the previous or next song of the setlist, keeping ?setlist= so its key applies.
  // The router runs the unsaved-changes guard first.
  async goToSetlistSong(direction: 'previous' | 'next') {
    const target = this.setlistStep()?.[direction];
    const setlist = this.contextSetlist();
    if (!target || !setlist) return;
    this.focusTitleAfterLoad = true;
    const moved = await this.router.navigate(['/songs', target.songId], {
      queryParams: { setlist: setlist._id },
    });
    if (!moved) {
      // Stayed on this song (e.g. "Leave" was not chosen).
      this.focusTitleAfterLoad = false;
    }
  }

  // Store band details and create an unsaved view for the member's instrument when needed.
  private setBand(band: Band) {
    this.band.set(band);
    // The lineup dropdown starts on the band's first instrument.
    const member = band.members?.find(
      (item) =>
        (typeof item.userId === 'string' ? item.userId : item.userId._id) ===
        this.auth.currentUser()?.id,
    );
    this.canSave.set(member !== undefined && member.role !== 'viewer');
  }

  // The notation tabs (see buildTabs); kept as a method because the template uses it a lot.
  tabViews() {
    return this.tabs();
  }

  // Build the tabs: one tab per performer of every instrument (never a shared tab).
  // Legacy views (no performerId) are never lost: with one performer the view becomes that
  // performer's tab; with several it is an "[Unassigned]" tab (if it has content) for admins and
  // that instrument's performers. Tabs of former performers are kept. Sorted alphabetically.
  private buildTabs() {
    const song = this.song();
    if (!song) return [];
    // Which tabs exist comes from the shared helper (also covers removedNotations).
    const plan = buildNotationTabs({
      lineup: song.lineup,
      views: song.views,
      removedNotations: song.removedNotations,
      viewerId: this.auth.currentUser()?.id || '',
      isAdmin: this.isAdmin(),
    });
    const tabs = plan.map((tab) => {
      if (tab.adoptedLegacy && tab.view) {
        return { ...tab.view, performerId: tab.performerId, adoptedLegacy: true };
      }
      return tab.view ?? this.emptyView(tab.instrument, tab.performerId);
    });
    // Alphabetical: instrument, then performer; unassigned and stranded tabs after named performers.
    return sortTabs(tabs, (view) => ({
      instrument: this.instrumentLabel(view.instrument),
      kind: !view.performerId ? 'unassigned' : this.isFormerTab(view) ? 'former' : 'performer',
      performerName: view.performerId ? this.memberNameById(view.performerId) : '',
      performerId: view.performerId || '',
    }));
  }

  // True for a legacy view (no performerId) shown as an "[Unassigned]" tab.
  isUnassignedTab(view: SongView) {
    return !view.performerId;
  }

  // The performers an unassigned tab can be given to: all of them for admins, only yourself otherwise.
  assignTargets(view: SongView) {
    const userId = this.auth.currentUser()?.id;
    const performers = this.performersOf(view.instrument);
    const allowed = this.isAdmin() ? performers : performers.filter((id) => id === userId);
    return sortPerformers(allowed, (id) => ({ name: this.performerNameById(id), id }));
  }

  // The name of a performer by user id (from the song's lineup).
  performerNameById(userId: string) {
    const entry = (this.song()?.lineup || []).find((item) => this.entryUserId(item) === userId);
    return entry ? this.performerName(entry) : 'Former performer';
  }

  // True when that performer already has a saved tab with content on this instrument.
  targetHasContent(view: SongView, performerId: string) {
    return !!this.song()?.views.some(
      (item) =>
        item.performerId === performerId &&
        item.instrument.toLowerCase() === view.instrument.toLowerCase() &&
        item.sections.length > 0,
    );
  }

  // Give an unassigned tab to the chosen performer; if they already have content, ask and then
  // copy the sections to the end of their tab instead (nothing is overwritten or deleted).
  async assignUnassigned(view: SongView) {
    const song = this.song();
    const target = this.assignTo;
    if (!song || !target || this.assigning()) return;
    const name = this.performerNameById(target);
    const copy = this.targetHasContent(view, target);
    if (copy) {
      const confirmed = await this.confirmDialog.open({
        title: 'Copy to performer',
        message: `${name} already has a notation. Copy these ${pluralize(view.sections.length, 'section')} to the end of it? Nothing is replaced, and this tab stays.`,
        confirmLabel: 'Copy',
      });
      if (!confirmed) return;
    }
    this.assigning.set(true);
    try {
      if (copy) {
        for (const section of view.sections) {
          await lastValueFrom(
            this.api.addSongSection(
              song._id,
              view.instrument,
              {
                type: section.type,
                label: section.type,
                content: section.content,
                notes: section.notes || '',
                customTitle: section.customTitle || '',
              },
              target,
            ),
          );
        }
      } else {
        await lastValueFrom(this.api.assignSongView(song._id, view.instrument, target));
      }
      this.song.set(await lastValueFrom(this.api.song(song._id)));
      this.selectedTab.set(`${view.instrument.toLowerCase()}|${target}`);
      this.assignTo = '';
      this.showMessage(copy ? `Copied to ${name}.` : `Assigned to ${name}.`, 'success');
    } catch (error) {
      const text = (error as { error?: { message?: string } }).error?.message;
      this.showMessage(text || 'Could not assign the notation.', 'error');
    } finally {
      this.assigning.set(false);
    }
  }

  // An unsaved, empty view for a tab that has nothing saved yet.
  private emptyView(instrument: string, performerId: string): SongView {
    const view: SongView = { instrument, type: this.defaultViewType(instrument), sections: [] };
    if (performerId) {
      view.performerId = performerId;
    }
    return view;
  }

  // The user ids that play an instrument in this song's lineup (each once).
  private performersOf(instrument: string) {
    const ids = (this.song()?.lineup || [])
      .filter((item) => item.instrument.toLowerCase() === instrument.toLowerCase())
      .map((item) => this.entryUserId(item));
    return [...new Set(ids)];
  }

  // True when a user plays this instrument in the song's lineup.
  private plays(userId: string | undefined, instrument: string) {
    return !!userId && this.performersOf(instrument).includes(userId);
  }

  // True for the logged-in user's own performer tab.
  private isOwnTab(view: SongView) {
    return !!view.performerId && view.performerId === this.auth.currentUser()?.id;
  }

  // The key that identifies a tab: instrument (any case) plus performer id (empty for shared).
  viewKey(view: SongView) {
    return `${view.instrument.toLowerCase()}|${view.performerId || ''}`;
  }

  // The tab to open: the logged-in user's own tab, else the first tab (the order is not changed).
  private firstTabKey() {
    const tabs = this.tabViews();
    const tab = tabs.find((view) => this.isOwnTab(view)) ?? tabs[0];
    return tab ? this.viewKey(tab) : '';
  }

  // True for a stranded tab: its performer/instrument pair is not in the lineup.
  isFormerTab(view: SongView) {
    return !!view.performerId && !this.plays(view.performerId, view.instrument);
  }

  // Tab label: "<Instrument>" for a lone performer, "<Instrument> [<name>]" when several play it,
  // "<Instrument> [Former performer]" or "<Instrument> [Unassigned]".
  tabLabel(view: SongView) {
    const instrument = this.instrumentLabel(view.instrument);
    if (!view.performerId) {
      return `${instrument} [Unassigned]`;
    }
    if (this.isFormerTab(view)) {
      // Stranded: still in the band (but not on this instrument), or gone from the band.
      if (this.isBandMember(view.performerId)) {
        return `${instrument} [${this.memberNameById(view.performerId)} · not in lineup]`;
      }
      return `${instrument} [Former performer]`;
    }
    if (this.performersOf(view.instrument).length >= 2) {
      return `${instrument} [${this.performerNameById(view.performerId)}]`;
    }
    return instrument;
  }

  // True when this user is still a member of the band.
  private isBandMember(userId: string) {
    return (this.band()?.members || []).some((member) => this.memberId(member) === userId);
  }

  // How many different people perform this song (one person on two instruments counts once).
  performerCount() {
    return countDistinctPerformers(this.song()?.lineup || []);
  }

  // The performer id to send to the server: an adopted legacy view is still unassigned there.
  private serverPerformerId(view: SongView) {
    return view.adoptedLegacy ? '' : view.performerId || '';
  }

  // Pick the view type from the instrument name (guitar/keyboard/piano/bass=chords, vocal=lyrics, others=notes).
  private defaultViewType(instrument: string) {
    const name = instrument.trim().toLowerCase();
    const chordWords = ['guitar', 'keyboard', 'piano', 'bass'];
    if (chordWords.some((word) => name.includes(word))) {
      return 'chords';
    }
    if (name.includes('vocal')) {
      return 'lyrics';
    }
    return 'notes';
  }

  // The type dropdown choices: "other" only for sections that already are "other".
  typeOptions(section: SongSection) {
    if (section.type === 'other') {
      return [...NEW_SECTION_TYPES, 'other'];
    }
    return NEW_SECTION_TYPES;
  }

  // The name shown for a section type ("divider" is shown as "Song title").
  typeLabel(type: string) {
    return type === 'divider' ? 'Song title' : capitalize(type);
  }

  // Edit mode: the tab's sections grouped under their song titles (flat indexes are kept).
  draftGroups(view: SongView) {
    return groupSections(view.sections);
  }

  // Return a section heading like "Verse:" from the section type.
  sectionHeading(section: Song['views'][number]['sections'][number]) {
    // "Other" sections use their custom title when one is filled in.
    const customTitle = (section.customTitle || '').trim();
    if (section.type === 'other' && customTitle) {
      return `${customTitle}:`;
    }
    return `${capitalize(section.type)}:`;
  }

  // The band's instruments, used for the lineup dropdown.
  lineupInstruments() {
    const list = this.band()?.instruments;
    return list && list.length ? sortTexts(list) : ['Vocals'];
  }

  // Instrument for a new performer row: "Rhythm Guitar" when the band has it, else the first one.
  private newRowInstrument() {
    // Uses the band's own order (not the sorted dropdown order), so the default does not change.
    const band = this.band()?.instruments;
    const list = band && band.length ? band : ['Vocals'];
    const rhythm = list.find((item) => item.trim().toLowerCase() === 'rhythm guitar');
    return rhythm || list[0];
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

  // True for views that hold chords; this comes from the name only (e.g. "Rhythm Guitar", "Piano").
  isChordView(view: SongView) {
    return this.defaultViewType(view.instrument) === 'chords';
  }

  // True for guitar views (any instrument name containing "guitar"); only these have a capo.
  isGuitarView(view: SongView) {
    return view.instrument.toLowerCase().includes('guitar');
  }

  // The capo shown in the header: it follows the setlist transpose when the tab has a capo
  // (see chordTabDisplay); 0 means no capo.
  shownCapo(view: SongView) {
    return displayedCapo(this.baseCapo(view), this.transposeAmount());
  }

  // The tab's base capo: its saved capo plus any read-mode preview step (0-11).
  baseCapo(view: SongView) {
    if (!this.isGuitarView(view)) {
      return 0;
    }
    const preview = this.editMode() ? 0 : this.capoPreview()[this.viewKey(view)] || 0;
    return wrapCapo(Number(view.capo || 0) + preview);
  }

  // True when the capo "-" / "+" buttons move every guitar tab together (the default).
  capoLinked() {
    return this.song()?.capoLinked !== false;
  }

  // Read mode: preview a capo step without saving; linked songs move every guitar tab together.
  previewCapoStep(view: SongView, delta: -1 | 1) {
    const keys = this.capoLinked()
      ? this.tabViews()
          .filter((item) => this.isGuitarView(item))
          .map((item) => this.viewKey(item))
      : [this.viewKey(view)];
    this.capoPreview.update((current) => {
      const next = { ...current };
      for (const key of keys) {
        next[key] = (next[key] || 0) + delta;
      }
      return next;
    });
  }

  // True while a read-mode capo preview is moved away from the saved capo.
  hasCapoPreview() {
    return Object.values(this.capoPreview()).some((step) => wrapCapo(step) !== 0);
  }

  // Go back to the saved capo on every tab.
  resetCapoPreview() {
    this.capoPreview.set({});
  }

  // Edit mode "-" / "+": when linked, save the step on every guitar tab at once (server);
  // otherwise change only this tab's draft. There is no stop at the ends: 11 + 1 = 0.
  stepCapo(view: SongView, delta: -1 | 1) {
    const song = this.song();
    if (!song || !this.canEdit(view)) return;
    if (!this.capoLinked()) {
      view.capo = wrapCapo(Number(view.capo || 0) + delta);
      return;
    }
    this.api.stepSongCapo(song._id, delta).subscribe({
      next: (updated) => {
        // Copy only the new capo values, so the populated performer names stay.
        this.song.update(
          (current) =>
            current && {
              ...current,
              views: current.views.map((item) => {
                const match = updated.views.find(
                  (other) => this.viewKey(other) === this.viewKey(item),
                );
                return { ...item, capo: match?.capo ?? item.capo };
              }),
            },
        );
        // Move the drafts of saved tabs the same way (unsaved tabs have nothing on the server).
        for (const draft of this.draftViews) {
          if (this.isGuitarView(draft) && this.isSavedView(draft)) {
            draft.capo = wrapCapo(Number(draft.capo || 0) + delta);
          }
        }
        this.showMessage('Capo moved on every guitar tab.', 'success');
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not change the capo.', 'error'),
    });
  }

  // Save "Link capo changes across tabs" straight away.
  toggleCapoLinked(event: Event) {
    const song = this.song();
    if (!song) return;
    const checked = (event.target as HTMLInputElement).checked;
    this.api.setSongCapoLinked(song._id, checked).subscribe({
      next: (updated) => {
        this.song.update((current) => current && { ...current, capoLinked: updated.capoLinked });
        this.showMessage(
          checked ? 'Capo changes are linked.' : 'Capo changes are not linked.',
          'success',
        );
      },
      error: (error) => {
        (event.target as HTMLInputElement).checked = !checked;
        this.showMessage(error.error?.message || 'Could not change the capo link.', 'error');
      },
    });
  }

  // True when the user may change the song's capo link and step: admins and this song's performers.
  canChangeCapo() {
    const userId = this.auth.currentUser()?.id;
    const performs = (this.song()?.lineup || []).some((item) => this.entryUserId(item) === userId);
    return this.isAdmin() || (this.currentMember()?.role === 'member' && performs);
  }

  // True when a tab is in "shapes" mode (the typed chords are the shapes played with a capo).
  isShapesMode(view: SongView) {
    return view.chordMode === 'shapes';
  }

  // Switch "Chords on this tab are" after a confirm, because the typed chords change meaning.
  async setChordMode(view: SongView, mode: 'sounding' | 'shapes') {
    if ((view.chordMode || 'sounding') === mode) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Change what the chords mean',
      message:
        mode === 'shapes'
          ? 'The chords you typed will be read as the shapes you play with a capo. ' +
            'Example: Am with capo 5 sounds as Dm. Your typed chords are not changed.'
          : 'The chords you typed will be read as concert chords (what sounds). ' +
            'Example: Am with capo 5 sounds as Dm, so a shape Am would now be read as Am. ' +
            'Your typed chords are not changed.',
      confirmLabel: 'Change',
    });
    if (!confirmed) return;
    view.chordMode = mode;
    if (mode === 'shapes') {
      // Start from the tab's current capo; it is only changed deliberately after this.
      view.writtenCapo = wrapCapo(Number(view.capo || 0));
    }
  }

  // Keep the "Written for capo" box a whole number from 0 to 11 (12 becomes 0).
  tidyWrittenCapo(view: SongView) {
    view.writtenCapo = wrapCapo(this.digitsOnly(view.writtenCapo));
  }

  // Read a box as a whole number, ignoring anything that is not a digit (empty = 0).
  private digitsOnly(value: unknown) {
    return Number(String(value ?? '').replace(/\D/g, '')) || 0;
  }

  // The tone for the header line, or "—" when it is empty.
  toneText(view: SongView) {
    return (view.tone || '').trim() || '—';
  }

  // Keep the capo box a whole number from 0 to 11; typing 12 gives 0 (empty or invalid becomes 0).
  tidyCapo(view: SongView) {
    view.capo = wrapCapo(this.digitsOnly(view.capo));
  }

  // In a chord view: capitalize chord names after typing ("bm" becomes "Bm").
  tidyChords(view: SongView, section: SongView['sections'][number]) {
    if (this.isChordView(view)) {
      section.content = capitalizeChords(section.content || '');
    }
  }

  // Words in a chord section that are not chord names (they will not be transposed).
  nonChords(view: SongView, section: SongView['sections'][number]) {
    if (!this.isChordView(view)) return [];
    return findNonChords(section.content || '');
  }

  // Return the selected tab's view (the draft copy while editing).
  selectedView() {
    const views = this.editMode() ? this.draftViews : this.tabViews();
    return views.find((view) => this.isSelected(view));
  }

  // True when this tab is the selected one.
  isSelected(view: SongView) {
    return this.viewKey(view) === this.selectedTab();
  }

  // Switch to another notation tab.
  selectTab(view: SongView) {
    this.selectedTab.set(this.viewKey(view));
    this.copySourceKey = '';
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

  // Admins edit any tab; members only their own performer tab; viewers none. (The server checks.)
  canEdit(view = this.selectedView()) {
    const member = this.currentMember();
    if (!member || !view || member.role === 'viewer') {
      return false;
    }
    if (member.role === 'admin') {
      return true;
    }
    // Members edit only their own performer tab.
    const userId = this.auth.currentUser()?.id;
    if (!view.performerId || view.performerId !== userId) {
      return false;
    }
    return this.plays(userId, view.instrument);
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
    // Use the band's spelling so each row's instrument dropdown shows the right choice.
    this.draftLineup = this.sortDraftLineup(
      song.lineup.map((item) => ({
        userId: this.entryUserId(item),
        instrument: this.instrumentLabel(item.instrument),
      })),
    );
    const parts = durationToParts(song.durationSeconds);
    this.draftMinutes.set(parts.minutes);
    this.draftSeconds.set(parts.seconds);
    this.draftTitle = song.title;
    this.draftArtist = song.artist || '';
    this.draftTempo = song.tempo ? String(song.tempo) : '';
    const key = splitKey(song.originalKey);
    this.draftKeyRoot = key.root;
    this.draftKeyMinor = key.minor;
    // JSON copy so typing in edit mode never changes the saved song on screen.
    this.draftViews = JSON.parse(JSON.stringify(this.tabViews()));
    // Guitar views start on "No Capo" when no capo has been saved yet.
    for (const view of this.draftViews) {
      if (this.isGuitarView(view)) {
        view.capo = view.capo ?? 0;
      }
    }
    this.copySourceKey = '';
    this.resetCapoPreview();
    this.message.set('');
    this.editTarget.set(target);
    if (target === 'song' && !this.contextSetlist()) {
      this.loadBandSetlists(song.bandId);
    }
  }

  // Load the band's setlists for the "Add to setlist" dropdown.
  private loadBandSetlists(bandId: string) {
    this.addSetlistId = '';
    this.api.setlists(bandId).subscribe({
      next: (setlists) => this.bandSetlists.set(setlists),
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not load the setlists.', 'error', 'key'),
    });
  }

  // Return a setlist entry's song id as a plain string (never the populated object).
  private entrySongId(entry: NonNullable<Setlist['songs']>[number]) {
    return String(typeof entry.songId === 'string' ? entry.songId : entry.songId._id);
  }

  // The band's setlists that do not have this song yet.
  setlistsWithoutSong() {
    const songId = this.song()?._id;
    return this.bandSetlists().filter(
      (setlist) => !(setlist.songs || []).some((entry) => this.entrySongId(entry) === songId),
    );
  }

  // Add this song to the end of the chosen setlist (saved straight away, ids only).
  addToSetlist() {
    const song = this.song();
    const setlist = this.bandSetlists().find((item) => item._id === this.addSetlistId);
    if (!song || !setlist || this.addingToSetlist()) return;
    const songs = (setlist.songs || []).map((entry, index) => ({
      songId: this.entrySongId(entry),
      order: index + 1,
      notes: entry.notes,
      transposeSemitones: entry.transposeSemitones || 0,
    }));
    songs.push({
      songId: song._id,
      order: songs.length + 1,
      notes: undefined,
      transposeSemitones: 0,
    });
    this.addingToSetlist.set(true);
    this.api.updateSetlistDetails(setlist._id, { songs }).subscribe({
      next: (updated) => {
        this.addingToSetlist.set(false);
        this.addSetlistId = '';
        // Swap in the updated setlist so it drops out of the dropdown.
        this.bandSetlists.update((list) =>
          list.map((item) => (item._id === updated._id ? updated : item)),
        );
        this.containingSetlists.update((list) => [...list, updated]);
        this.showMessage(`Added to "${setlist.name}".`, 'success', 'key');
      },
      error: (error) => {
        this.addingToSetlist.set(false);
        this.showMessage(error.error?.message || 'Could not add to the setlist.', 'error', 'key');
      },
    });
  }

  // Throw away the drafts and go back to read mode.
  cancelEdit() {
    this.editTarget.set(null);
    this.clearPreview();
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
      const problem = this.songDetailsProblem();
      if (problem) {
        this.showMessage(problem, 'error');
        return;
      }
      try {
        durationSeconds = durationFromParts(this.draftMinutes(), this.draftSeconds());
      } catch (problem) {
        this.showMessage((problem as Error).message, 'error');
        return;
      }
    }
    if (target === 'song' && !(await this.chartTypeChangeConfirmed(song))) {
      return;
    }
    if (target === 'view') {
      const problem = this.viewsProblem();
      if (problem) {
        this.showMessage(problem, 'error');
        return;
      }
    }
    this.saving.set(true);
    // Notes about notations that followed (or could not follow) an instrument change.
    let lineupNotes = { text: '', warning: false };
    try {
      if (target === 'song') {
        lineupNotes = await this.saveStructureChanges(song, durationSeconds);
      } else {
        for (const view of this.draftViews) {
          if (this.canEdit(view)) {
            await this.saveViewChanges(song, view);
          }
        }
      }
      this.song.set(await lastValueFrom(this.api.song(song._id)));
      this.editTarget.set(null);
      this.clearPreview();
      const saved = target === 'song' ? 'Song saved.' : 'View saved.';
      const text = lineupNotes.text ? `${saved} ${lineupNotes.text}` : saved;
      // A notation that could not move stays on screen as a warning.
      this.showMessage(text, lineupNotes.warning ? 'error' : 'success');
    } catch (error) {
      // Reload what did get saved so pressing Save again only sends what is still missing.
      this.song.set(await lastValueFrom(this.api.song(song._id)).catch(() => song));
      const text = (error as { error?: { message?: string } }).error?.message;
      this.showMessage(text || 'Could not save the song.', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  // Return an error when a song title (divider) on an editable tab has no name, or ''.
  private viewsProblem() {
    for (const view of this.draftViews) {
      if (!this.canEdit(view)) continue;
      const unnamed = view.sections.some(
        (section) => section.type === 'divider' && !(section.customTitle || '').trim(),
      );
      if (unnamed) {
        return `A song title needs a name (${this.tabLabel(view)} tab).`;
      }
    }
    return '';
  }

  // Return an error for an empty title or a tempo outside 20–300, or '' when both are fine.
  private songDetailsProblem() {
    if (!this.draftTitle.trim()) {
      return 'Title is required.';
    }
    if (this.draftTempo && !/^\d+$/.test(this.draftTempo)) {
      return 'Tempo must be a whole number.';
    }
    const tempo = Number(this.draftTempo);
    if (this.draftTempo && (tempo < 20 || tempo > 300)) {
      return 'Tempo must be between 20 and 300 BPM.';
    }
    return '';
  }

  // Send the title, artist, tempo, lineup, duration and/or original key only if an admin changed them.
  private async saveStructureChanges(song: Song, durationSeconds: number | null) {
    const none = { text: '', warning: false };
    if (!this.isAdmin()) return none;
    const changes: {
      title?: string;
      artist?: string;
      tempo?: number | null;
      lineup?: Song['lineup'];
      durationSeconds?: number | null;
      originalKey?: string;
    } = {};
    const savedLineup = song.lineup.map((item) => ({
      userId: this.entryUserId(item),
      instrument: item.instrument,
    }));
    // Skip performer rows where no member was chosen.
    const draftLineup = this.draftLineup.filter((row) => row.userId);
    // Compare in the same (sorted) order, so sorting alone never counts as a change.
    const savedText = JSON.stringify(this.sortDraftLineup(savedLineup));
    if (savedText !== JSON.stringify(this.sortDraftLineup(draftLineup))) {
      changes.lineup = draftLineup;
    }
    if (durationSeconds !== (song.durationSeconds ?? null)) {
      changes.durationSeconds = durationSeconds;
    }
    const title = this.draftTitle.trim();
    if (title !== song.title) {
      changes.title = title;
    }
    const artist = this.draftArtist.trim();
    if (artist !== (song.artist || '')) {
      changes.artist = artist;
    }
    // An empty tempo box clears the tempo (sent as null).
    const tempo = this.draftTempo ? Number(this.draftTempo) : null;
    if (tempo !== (song.tempo ?? null)) {
      changes.tempo = tempo;
    }
    const key = joinKey(this.draftKeyRoot, this.draftKeyMinor);
    if (key !== song.originalKey) {
      changes.originalKey = key;
    }
    if (!Object.keys(changes).length) {
      return none;
    }
    const updated = await lastValueFrom(this.api.updateSongStructure(song._id, changes));
    return this.lineupChangeNotes(updated.lineupChanges);
  }

  // Turn the server's lineup report into plain sentences, e.g.
  // "Moved Vishnu's notation from Rhythm Guitar to Lead Guitar."
  private lineupChangeNotes(report: Song['lineupChanges']) {
    const lines: string[] = [];
    for (const move of report?.moved || []) {
      const name = this.memberNameById(move.performerId);
      lines.push(`Moved ${name}'s notation from ${move.from} to ${move.to}.`);
    }
    for (const move of report?.conflicts || []) {
      const name = this.memberNameById(move.performerId);
      lines.push(
        `${name}'s ${move.from} notation was not moved: the ${move.to} notation already has content.`,
      );
    }
    return { text: lines.join(' '), warning: (report?.conflicts || []).length > 0 };
  }

  // Before saving a lineup change that turns a chord instrument into a non-chord one (or the
  // reverse) for a performer, ask first. Returns true when it is fine to save.
  private async chartTypeChangeConfirmed(song: Song) {
    if (!this.isAdmin()) return true;
    const saved = song.lineup.map((item) => ({
      userId: this.entryUserId(item),
      instrument: item.instrument,
    }));
    const draft = this.draftLineup.filter((row) => row.userId);
    const changesType = lineupMoves(saved, draft).some(
      (move) =>
        (this.defaultViewType(move.from) === 'chords') !==
        (this.defaultViewType(move.to) === 'chords'),
    );
    if (!changesType) return true;
    return this.confirmDialog.open({
      title: 'Change chart type',
      message: 'This changes the chart type; chords will no longer be transposed.',
      confirmLabel: 'Save',
    });
  }

  // Compare one draft view with the saved one and call the section endpoints for the differences.
  private async saveViewChanges(song: Song, draft: SongView) {
    const instrument = draft.instrument;
    const performerId = draft.performerId || '';
    let saved = song.views.find((view) => this.viewKey(view) === this.viewKey(draft));
    if (draft.adoptedLegacy) {
      // A legacy view shown as its only performer's tab: give it to them first, so the
      // changes below are saved onto it (its content is kept).
      await lastValueFrom(this.api.assignSongView(song._id, instrument, performerId));
      saved = song.views.find(
        (view) => !view.performerId && view.instrument.toLowerCase() === instrument.toLowerCase(),
      );
      draft.adoptedLegacy = false;
    }
    const savedSections = [...(saved?.sections || [])].sort((a, b) => a.order - b.order);
    // Chord names are always saved capitalized ("bm" -> "Bm").
    if (this.isChordView(draft)) {
      for (const section of draft.sections) {
        section.content = capitalizeChords(section.content || '');
      }
    }
    // 0. Save the capo and tone (guitar) and the chord mode / written capo (chord tabs) if changed.
    const settings: {
      capo?: number;
      tone?: string;
      chordMode?: 'sounding' | 'shapes';
      writtenCapo?: number;
    } = {};
    if (this.isGuitarView(draft)) {
      this.tidyCapo(draft);
      if (Number(draft.capo || 0) !== (saved?.capo || 0)) {
        settings.capo = Number(draft.capo || 0);
      }
      const tone = (draft.tone || '').trim();
      if (tone !== (saved?.tone || '')) {
        settings.tone = tone;
      }
    }
    if (this.isChordView(draft)) {
      const mode = draft.chordMode || 'sounding';
      if (mode !== (saved?.chordMode || 'sounding')) {
        settings.chordMode = mode;
      }
      // The written capo only matters in shapes mode.
      if (mode === 'shapes') {
        this.tidyWrittenCapo(draft);
        if (Number(draft.writtenCapo || 0) !== (saved?.writtenCapo || 0)) {
          settings.writtenCapo = Number(draft.writtenCapo || 0);
        }
      }
    }
    if (Object.keys(settings).length) {
      await lastValueFrom(
        this.api.updateGuitarSettings(song._id, instrument, settings, performerId),
      );
    }
    // 1. Delete sections that were removed from the draft.
    for (const section of savedSections) {
      const kept = draft.sections.some((item) => item.id === section.id);
      if (!kept) {
        await lastValueFrom(
          this.api.deleteSongSection(song._id, instrument, section.id, performerId),
        );
      }
    }
    // 2. Send only the label/content that changed.
    for (const section of draft.sections) {
      const original = savedSections.find((item) => item.id === section.id);
      if (!original) continue;
      const changes: { type?: string; content?: string; notes?: string; customTitle?: string } = {};
      if (section.type !== original.type) changes.type = section.type;
      if (section.content !== original.content) changes.content = section.content;
      if ((section.notes || '') !== (original.notes || '')) changes.notes = section.notes || '';
      const customTitle = (section.customTitle || '').trim();
      if (customTitle !== (original.customTitle || '')) {
        changes.customTitle = customTitle;
      }
      if (Object.keys(changes).length) {
        await lastValueFrom(
          this.api.updateSongSection(song._id, instrument, section.id, changes, performerId),
        );
      }
    }
    // 3. Add new sections; the server puts each at the end and gives it a real id.
    const serverOrder = savedSections
      .filter((section) => draft.sections.some((item) => item.id === section.id))
      .map((section) => section.id);
    for (const section of draft.sections) {
      if (!section.id.startsWith('new-')) continue;
      const updated = await lastValueFrom(
        this.api.addSongSection(
          song._id,
          instrument,
          {
            type: section.type,
            label: section.type,
            content: section.content,
            notes: section.notes || '',
            customTitle: (section.customTitle || '').trim(),
          },
          performerId,
        ),
      );
      const view = updated.views.find((item) => this.viewKey(item) === this.viewKey(draft));
      const created = view?.sections[view.sections.length - 1];
      if (created) {
        section.id = created.id;
        serverOrder.push(created.id);
      }
    }
    // 4. Fix the order if the draft order differs from the server's.
    const wantedOrder = draft.sections.map((section) => section.id);
    if (JSON.stringify(wantedOrder) !== JSON.stringify(serverOrder)) {
      await lastValueFrom(
        this.api.reorderSongSections(song._id, instrument, wantedOrder, performerId),
      );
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

  // True when this tab has a notation saved on the server (so it can be deleted).
  isSavedView(view: SongView) {
    const saved = this.song()?.views.some((item) => this.viewKey(item) === this.viewKey(view));
    return !!saved || !!view.adoptedLegacy;
  }

  // Who may delete a tab: admins any; members only their own tabs (including stranded ones).
  canDeleteNotation(view: SongView) {
    if (this.isAdmin()) {
      return true;
    }
    const userId = this.auth.currentUser()?.id;
    return (
      this.currentMember()?.role === 'member' && !!view.performerId && view.performerId === userId
    );
  }

  // The tab next to this one (after it, else before it), to select after a delete.
  private neighbourTabKey(view: SongView) {
    const tabs = this.tabViews();
    const index = tabs.findIndex((item) => this.viewKey(item) === this.viewKey(view));
    const next = tabs[index + 1] ?? tabs[index - 1];
    return next ? this.viewKey(next) : '';
  }

  // Ask first (naming the performer, instrument and how many sections go), then delete the tab:
  // its view (if any) is removed and the lineup entry is listed in removedNotations.
  async deleteNotation(view: SongView) {
    const song = this.song();
    if (!song || !this.canDeleteNotation(view)) return;
    const name = view.performerId ? this.memberNameById(view.performerId) : 'Unassigned';
    const instrument = this.instrumentLabel(view.instrument);
    // Count the saved sections (what will really be deleted).
    const saved = this.tabViews().find((item) => this.viewKey(item) === this.viewKey(view));
    const count = saved?.sections.length || 0;
    const confirmed = await this.confirmDialog.open({
      title: 'Delete notation',
      message:
        `Delete ${name}'s ${instrument} notation? ` +
        (count ? `${pluralize(count, 'section')} will be permanently deleted.` : 'It is empty.'),
      confirmLabel: 'Delete notation',
    });
    if (!confirmed) return;
    const neighbour = this.neighbourTabKey(view);
    try {
      let updated: Song;
      if (!view.performerId) {
        // An unassigned legacy view (admins only).
        updated = await lastValueFrom(this.api.deleteSongView(song._id, view.instrument, ''));
      } else {
        if (view.adoptedLegacy) {
          // Give the legacy view to its performer first, so it is the one deleted.
          await lastValueFrom(this.api.assignSongView(song._id, view.instrument, view.performerId));
        }
        updated = await lastValueFrom(
          this.api.removeNotation(song._id, view.instrument, view.performerId),
        );
      }
      // Keep the populated performer names; only the views and removed list changed.
      this.song.update(
        (current) =>
          current && {
            ...current,
            views: updated.views,
            removedNotations: updated.removedNotations,
          },
      );
      this.draftViews = this.draftViews.filter(
        (draft) => this.viewKey(draft) !== this.viewKey(view),
      );
      this.selectedTab.set(neighbour || this.firstTabKey());
      this.showMessage(`${name}'s ${instrument} notation deleted.`, 'success');
    } catch (error) {
      const text = (error as { error?: { message?: string } }).error?.message;
      this.showMessage(text || 'Could not delete the notation.', 'error');
    }
  }

  // Lineup entries with no tab because their notation was deleted (that this user may add back).
  addableNotations() {
    const song = this.song();
    if (!song) return [];
    const userId = this.auth.currentUser()?.id;
    const keys = new Set(this.tabViews().map((view) => this.viewKey(view)));
    const list: Array<{ key: string; instrument: string; performerId: string }> = [];
    for (const entry of song.lineup) {
      const performerId = this.entryUserId(entry);
      const key = `${entry.instrument.toLowerCase()}|${performerId}`;
      const removed = isNotationRemoved(song.removedNotations, entry.instrument, performerId);
      const allowed = this.isAdmin() || performerId === userId;
      if (removed && allowed && !keys.has(key) && !list.some((item) => item.key === key)) {
        list.push({ key, instrument: entry.instrument, performerId });
      }
    }
    return sortPerformers(list, (item) => ({
      name: this.memberNameById(item.performerId),
      instrument: this.instrumentLabel(item.instrument),
      id: item.performerId,
    }));
  }

  // "Name, Instrument" for the "Add notation" dropdown.
  addableLabel(item: { instrument: string; performerId: string }) {
    return `${this.memberNameById(item.performerId)}, ${this.instrumentLabel(item.instrument)}`;
  }

  // Add a deleted notation tab back (empty) and select it.
  addNotation() {
    const song = this.song();
    const item = this.addableNotations().find((entry) => entry.key === this.addNotationKey);
    if (!song || !item) return;
    this.api.restoreNotation(song._id, item.instrument, item.performerId).subscribe({
      next: (updated) => {
        this.song.update(
          (current) => current && { ...current, removedNotations: updated.removedNotations },
        );
        // In edit mode the new tab also needs a draft.
        if (this.editMode() && !this.draftViews.some((draft) => this.viewKey(draft) === item.key)) {
          this.draftViews.push(this.emptyView(item.instrument, item.performerId));
        }
        this.selectedTab.set(item.key);
        this.addNotationKey = '';
        this.showMessage('Notation added.', 'success');
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not add the notation.', 'error'),
    });
  }

  // The instruments the performer of a stranded tab now plays, for "Move to…".
  moveTargets(view: SongView) {
    if (!view.performerId || !this.isFormerTab(view) || !this.canDeleteNotation(view)) {
      return [];
    }
    const names = (this.song()?.lineup || [])
      .filter((entry) => this.entryUserId(entry) === view.performerId)
      .map((entry) => entry.instrument);
    return sortTexts([...new Set(names)]);
  }

  // True when that performer already has a notation with content on the target instrument.
  moveTargetHasContent(view: SongView, instrument: string) {
    return !!this.song()?.views.some(
      (item) =>
        item.performerId === view.performerId &&
        item.instrument.toLowerCase() === instrument.toLowerCase() &&
        item.sections.length > 0,
    );
  }

  // Move a stranded tab to one of its performer's current instruments; if that notation already
  // has content, ask and copy the sections to its end instead (nothing is overwritten).
  async moveStranded(view: SongView) {
    const song = this.song();
    const to = this.moveToInstrument;
    if (!song || !to || !view.performerId || this.assigning()) return;
    const name = this.memberNameById(view.performerId);
    const copy = this.moveTargetHasContent(view, to);
    if (copy) {
      const confirmed = await this.confirmDialog.open({
        title: 'Copy to notation',
        message: `${name}'s ${this.instrumentLabel(to)} notation already has content. Copy these ${pluralize(view.sections.length, 'section')} to the end of it? Nothing is replaced, and this tab stays.`,
        confirmLabel: 'Copy',
      });
      if (!confirmed) return;
    }
    this.assigning.set(true);
    try {
      if (copy) {
        for (const section of view.sections) {
          await lastValueFrom(
            this.api.addSongSection(
              song._id,
              to,
              {
                type: section.type,
                label: section.type,
                content: section.content,
                notes: section.notes || '',
                customTitle: section.customTitle || '',
              },
              view.performerId,
            ),
          );
        }
      } else {
        await lastValueFrom(this.api.moveNotation(song._id, view.instrument, view.performerId, to));
      }
      this.song.set(await lastValueFrom(this.api.song(song._id)));
      this.selectedTab.set(`${to.toLowerCase()}|${view.performerId}`);
      this.moveToInstrument = '';
      this.showMessage(
        copy ? `Copied to ${this.instrumentLabel(to)}.` : 'Notation moved.',
        'success',
      );
    } catch (error) {
      const text = (error as { error?: { message?: string } }).error?.message;
      this.showMessage(text || 'Could not move the notation.', 'error');
    } finally {
      this.assigning.set(false);
    }
  }

  // A new draft section with a temporary id (the server gives it a real id on Save).
  private newSection(type: string, fields: Partial<SongSection> = {}): SongSection {
    return {
      id: `new-${crypto.randomUUID()}`,
      type,
      label: type,
      order: 0,
      content: '',
      notes: '',
      customTitle: '',
      ...fields,
    };
  }

  // Add an empty section to the selected tab's draft.
  addDraftSection() {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    // New sections start as a verse; the type can be changed in the section's own dropdown.
    view.sections.push(this.newSection('verse'));
  }

  // Add a song title (divider) at the end of the selected tab's draft.
  addDraftDivider() {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    view.sections.push(this.newSection('divider'));
  }

  // Change a section's type; turning a section with music into a song title asks first.
  async changeSectionType(section: SongSection, type: string, select: HTMLSelectElement) {
    if (type === 'divider' && (section.content || '').trim()) {
      const confirmed = await this.confirmDialog.open({
        title: 'Change to song title',
        message:
          "This section's music will be hidden. It stays saved and comes back if you change the type again.",
        confirmLabel: 'Change type',
      });
      if (!confirmed) {
        // Put the dropdown back to the old type.
        select.value = section.type;
        return;
      }
    }
    section.type = type;
  }

  // Remove a section from the selected tab's draft; a song title asks first and keeps its sections.
  async removeDraftSection(index: number) {
    const view = this.selectedView();
    if (!view || !this.canEdit(view)) return;
    const section = view.sections[index];
    if (section?.type === 'divider') {
      const title = (section.customTitle || '').trim() || 'Untitled';
      const confirmed = await this.confirmDialog.open({
        title: 'Delete song title',
        message: `Delete the song title "${title}"? Only the title is removed: its sections stay and join the group above.`,
        confirmLabel: 'Delete title',
      });
      if (!confirmed) return;
    }
    view.sections.splice(index, 1);
  }

  // Move a draft section up (-1) or down (+1); a song title moves its whole group as a block.
  moveDraftSection(index: number, direction: number) {
    const view = this.selectedView();
    if (!view || !this.canEdit(view) || !this.canMoveDraft(view, index, direction)) return;
    const sections = view.sections;
    if (sections[index].type === 'divider') {
      this.moveDraftGroup(sections, index, direction);
      return;
    }
    const target = index + direction;
    [sections[index], sections[target]] = [sections[target], sections[index]];
  }

  // True when the up/down button of this section can move it.
  canMoveDraft(view: SongView, index: number, direction: number) {
    const sections = view.sections;
    if (sections[index]?.type !== 'divider') {
      const target = index + direction;
      return target >= 0 && target < sections.length;
    }
    // A group moves above the group before it (never above the untitled sections at the top),
    // or below the group after it.
    if (direction < 0) {
      return this.previousDividerIndex(sections, index) >= 0;
    }
    return this.groupEnd(sections, index) < sections.length;
  }

  // Move a song title and its sections past the neighbouring group.
  private moveDraftGroup(sections: SongSection[], index: number, direction: number) {
    const end = this.groupEnd(sections, index);
    if (direction < 0) {
      const previousStart = this.previousDividerIndex(sections, index);
      const block = sections.splice(index, end - index);
      sections.splice(previousStart, 0, ...block);
      return;
    }
    const nextEnd = this.groupEnd(sections, end);
    const nextBlock = sections.splice(end, nextEnd - end);
    sections.splice(index, 0, ...nextBlock);
  }

  // The flat index just after a song title's last section (the next title, or the list length).
  private groupEnd(sections: SongSection[], dividerIndex: number) {
    let index = dividerIndex + 1;
    while (index < sections.length && sections[index].type !== 'divider') {
      index++;
    }
    return index;
  }

  // The flat index of the song title above this one, or -1 when there is none.
  private previousDividerIndex(sections: SongSection[], index: number) {
    for (let current = index - 1; current >= 0; current--) {
      if (sections[current].type === 'divider') {
        return current;
      }
    }
    return -1;
  }

  // Add this song title (and its note, no music) to the end of every other tab the user may edit
  // that does not have a song title with the same name yet. Saved with the Save button.
  copyTitleToOtherTabs(view: SongView, divider: SongSection) {
    const title = (divider.customTitle || '').trim();
    if (!title) {
      this.showMessage('Type the song title first.', 'error');
      return;
    }
    let added = 0;
    for (const other of this.draftViews) {
      if (other === view || !this.canEdit(other)) continue;
      const exists = other.sections.some(
        (section) =>
          section.type === 'divider' &&
          (section.customTitle || '').trim().toLowerCase() === title.toLowerCase(),
      );
      if (exists) continue;
      other.sections.push(
        this.newSection('divider', { customTitle: title, notes: divider.notes || '' }),
      );
      added++;
    }
    if (added) {
      this.showMessage(
        `Song title added to ${pluralize(added, 'other tab')}. Save to keep it.`,
        'success',
      );
    } else {
      this.showMessage('Every other tab you can edit already has this song title.', 'success');
    }
  }

  // Other tabs of the same instrument that have sections, for "Copy from another tab".
  copySources(view: SongView) {
    return this.draftViews.filter(
      (other) =>
        other !== view &&
        other.instrument.toLowerCase() === view.instrument.toLowerCase() &&
        other.sections.length > 0,
    );
  }

  // Copy every section (song titles included) of the chosen tab, with fresh ids; asks first
  // when this tab already has sections. Saved with the Save button.
  async copyFromTab(view: SongView) {
    const source = this.draftViews.find((other) => this.viewKey(other) === this.copySourceKey);
    if (!source || !this.canEdit(view)) return;
    if (view.sections.length) {
      const confirmed = await this.confirmDialog.open({
        title: 'Replace sections',
        message: `Replace the ${pluralize(view.sections.length, 'section')} on this tab with a copy of ${this.tabLabel(source)}?`,
        confirmLabel: 'Replace',
      });
      if (!confirmed) return;
    }
    view.sections = source.sections.map((section) =>
      this.newSection(section.type, { ...section, id: `new-${crypto.randomUUID()}` }),
    );
    // Keep the chords' meaning: copy the chord mode and written capo too.
    view.chordMode = source.chordMode;
    view.writtenCapo = source.writtenCapo;
    this.copySourceKey = '';
    this.showMessage(`Copied from ${this.tabLabel(source)}. Save to keep it.`, 'success');
  }

  // Update the page after a successful key change.
  setlistTransposeSaved(setlist: Setlist) {
    this.contextSetlist.set(setlist);
    this.clearPreview();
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

  // Remember the previewed semitones so the chords on the page move with the preview.
  previewedSemitones(value: number) {
    this.previewSemitones.set(value);
  }

  // Go back to showing the saved key (no preview).
  private clearPreview() {
    this.previewKey.set('');
    this.previewSemitones.set(null);
  }

  // Show the section text. Every chord tab of the song (any performer) goes through
  // chordTabDisplay with the setlist transpose; other views are shown as typed.
  viewText(view: Song['views'][number], sectionId: string) {
    const text = view.sections.find((section) => section.id === sectionId)?.content || '';
    if (!this.isChordView(view)) return text;
    return chordTabDisplay(text, {
      chordMode: view.chordMode,
      writtenCapo: view.writtenCapo,
      songTranspose: this.transposeAmount(),
      baseCapo: this.baseCapo(view),
    }).content;
  }

  // How many semitones chord views are moved: the preview if there is one, else the setlist's saved key.
  transposeAmount() {
    return this.previewSemitones() ?? this.transposeValue();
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
    const notAssigned = (this.band()?.members || []).filter(
      (member) =>
        !assigned.has(
          String(typeof member.userId === 'string' ? member.userId : member.userId._id),
        ),
    );
    return sortPerformers(notAssigned, (member) => ({
      name: this.memberName(member),
      id: this.memberId(member),
    }));
  }

  // Add an empty performer row (admins only); rows are re-sorted, so blank rows go last.
  addPerformer() {
    if (!this.isAdmin()) return;
    const rows = [...this.draftLineup, { userId: '', instrument: this.newRowInstrument() }];
    this.draftLineup = this.sortDraftLineup(rows);
  }

  // Remove a performer from the draft lineup (admins only) and keep the rest sorted.
  removePerformer(index: number) {
    if (!this.isAdmin()) return;
    const rows = this.draftLineup.filter((_, rowIndex) => rowIndex !== index);
    this.draftLineup = this.sortDraftLineup(rows);
  }

  // Sort lineup editor rows by member name, then instrument (only on load, add and remove,
  // never while a dropdown is changing).
  private sortDraftLineup(rows: Array<{ userId: string; instrument: string }>) {
    return sortPerformers(rows, (row) => ({
      name: row.userId ? this.memberNameById(row.userId) : '',
      instrument: row.instrument,
      id: row.userId,
    }));
  }

  // A band member's name by user id ('' when unknown).
  private memberNameById(userId: string) {
    const member = (this.band()?.members || []).find((item) => this.memberId(item) === userId);
    return member ? this.memberName(member) : this.performerNameById(userId);
  }

  // The song's performers sorted by name, then instrument (for the read-mode list).
  sortedLineup() {
    return sortPerformers(this.song()?.lineup || [], (item) => ({
      name: this.performerName(item),
      instrument: this.instrumentLabel(item.instrument),
      id: this.entryUserId(item),
    }));
  }

  // Clear the success timer when leaving the page.
  ngOnDestroy() {
    clearTimeout(this.messageTimer);
    this.routeSubscription?.unsubscribe();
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

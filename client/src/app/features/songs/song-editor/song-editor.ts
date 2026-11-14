import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService, Band } from '../../../core/api';
import { AuthService } from '../../../core/auth';
import { capitalize } from '@setlist/shared/text';
import { sortPerformers, sortTexts } from '@setlist/shared/sort';
import { joinKey, KEY_ROOTS } from '../../../shared/song-fields';
import { DurationInputComponent } from '../../../shared/duration-input/duration-input';
import { durationFromParts } from '@setlist/shared/time';

@Component({
  selector: 'app-song-editor',
  imports: [FormsModule, RouterLink, DurationInputComponent],
  templateUrl: './song-editor.html',
  styleUrl: './song-editor.css',
})
export class SongEditorComponent implements OnInit {
  bandId = '';
  bandMembers = signal<NonNullable<Band['members']>>([]);
  isAdmin = signal(false);
  saving = signal(false);
  message = signal('');
  title = '';
  artist = '';
  keyRoot = 'C';
  keyMinor = false;
  keyRoots = KEY_ROOTS;
  // Tempo as typed (digits only); empty means not set.
  tempo = '';
  tempoError = computed(() => this.checkTempo(this.tempoText()));
  private tempoText = signal('');
  timeSignature = '4/4';
  durationMinutes = signal('');
  durationSecs = signal('');
  // Performer rows; every band member starts here on their default instrument.
  lineupRows = signal<Array<{ userId: string; instrument: string }>>([]);
  // The band's instruments for the performer dropdowns.
  instruments = signal<string[]>(['Vocals']);
  // The same instruments in alphabetical order, for the dropdowns only.
  sortedInstruments = computed(() => sortTexts(this.instruments()));
  timeSignatures = ['2/4', '3/4', '4/4', '6/8', '12/8'];

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly auth: AuthService,
  ) {}

  // Read the band id from the URL and load its members for the lineup.
  ngOnInit() {
    this.bandId = this.route.snapshot.paramMap.get('bandId') ?? '';
    this.api.band(this.bandId).subscribe({
      next: (band) => {
        this.bandMembers.set(band.members || []);
        if (band.instruments?.length) {
          this.instruments.set(band.instruments);
        }
        this.lineupRows.set(
          this.sortRows(
            (band.members || []).map((item) => ({
              userId: this.memberId(item),
              instrument: this.startingInstrument(item),
            })),
          ),
        );
        const member = band.members?.find(
          (item) => this.memberId(item) === this.auth.currentUser()?.id,
        );
        this.isAdmin.set(member?.role === 'admin');
      },
      error: (error) => this.message.set(error.error?.message || 'Could not load the band.'),
    });
  }

  // Keep only digits in the tempo box (typing or pasting letters does nothing).
  onTempo(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    input.value = digits;
    this.tempo = digits;
    this.tempoText.set(digits);
  }

  // Return an error for a tempo outside 20–300, or '' when it is fine (empty is allowed).
  private checkTempo(text: string) {
    if (!text) return '';
    const value = Number(text);
    return value >= 20 && value <= 300 ? '' : 'Tempo must be between 20 and 300 BPM.';
  }

  // A member's default instrument, else "Rhythm Guitar" (if the band has it), else the first one.
  private startingInstrument(member: NonNullable<Band['members']>[number]) {
    const saved = (member.instrument || '').trim().toLowerCase();
    const match = this.instruments().find((item) => item.toLowerCase() === saved);
    return match || this.newRowInstrument();
  }

  // Instrument for a new performer row: "Rhythm Guitar" when the band has it, else the first one.
  private newRowInstrument() {
    const list = this.instruments();
    const rhythm = list.find((item) => item.trim().toLowerCase() === 'rhythm guitar');
    return rhythm || list[0];
  }

  // Add an empty performer row; rows are re-sorted, so blank rows go last.
  addLineupRow() {
    this.lineupRows.update((rows) =>
      this.sortRows([...rows, { userId: '', instrument: this.newRowInstrument() }]),
    );
  }

  // Sort performer rows by member name, then instrument (on load, add and remove only,
  // never while a dropdown is changing).
  private sortRows(rows: Array<{ userId: string; instrument: string }>) {
    return sortPerformers(rows, (row) => {
      const member = this.bandMembers().find((item) => this.memberId(item) === row.userId);
      return {
        name: member ? this.memberName(member) : '',
        instrument: row.instrument,
        id: row.userId,
      };
    });
  }

  // Remove one performer row.
  removeLineupRow(index: number) {
    this.lineupRows.update((rows) =>
      this.sortRows(rows.filter((_, rowIndex) => rowIndex !== index)),
    );
  }

  // Check the form, create the song, and open it.
  save() {
    if (!this.title.trim()) {
      this.message.set('Song title is required.');
      return;
    }
    if (this.tempoError()) {
      this.message.set(this.tempoError());
      return;
    }
    let durationSeconds: number | undefined;
    if (this.isAdmin()) {
      try {
        durationSeconds =
          durationFromParts(this.durationMinutes(), this.durationSecs()) ?? undefined;
      } catch (problem) {
        this.message.set((problem as Error).message);
        return;
      }
    }
    // Skip performer rows where no member was chosen.
    const lineup = this.lineupRows().filter((row) => row.userId);
    this.saving.set(true);
    this.api
      .createSong({
        bandId: this.bandId,
        title: this.title.trim(),
        artist: this.artist.trim() || undefined,
        originalKey: joinKey(this.keyRoot, this.keyMinor),
        baseScaleSystem: 'western',
        tempo: this.tempo ? Number(this.tempo) : undefined,
        timeSignature: this.timeSignature || undefined,
        durationSeconds,
        lineup,
        views: [],
      })
      .subscribe({
        next: (song) => this.router.navigate(['/songs', song._id]),
        error: (error) => {
          this.saving.set(false);
          this.message.set(error.error?.message || 'Could not save the song.');
        },
      });
  }

  // Return a band member's user id as a plain string.
  memberId(member: NonNullable<Band['members']>[number]) {
    return String(typeof member.userId === 'string' ? member.userId : member.userId._id);
  }

  // Return a band member's name.
  memberName(member: NonNullable<Band['members']>[number]) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }

  // Capitalize a word for display, e.g. "guitar" -> "Guitar".
  cap(text: string) {
    return capitalize(text);
  }
}

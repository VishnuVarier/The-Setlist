// FILE: client/src/app/features/band/band-settings.ts
// PURPOSE: Band settings tab (admins): details (name, photo), instruments, default instruments, and a danger zone to delete the band.
import { Component, ElementRef, OnInit, ViewChild, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService, Band, BandMember } from '../../core/api';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog';
import { formatInstrumentName, instrumentNameProblem } from '@setlist/shared/text';
import { BandContext } from './band-context';

@Component({
  selector: 'app-band-settings',
  imports: [FormsModule],
  templateUrl: './band-settings.html',
  styleUrl: './band-settings.css',
})
export class BandSettingsComponent implements OnInit {
  @ViewChild('photoInput') photoInput?: ElementRef<HTMLInputElement>;
  // Details section.
  editingName = '';
  photoFile?: File;
  detailsMessage = signal('');
  detailsMessageType = signal<'success' | 'error'>('success');
  // Instruments section.
  newInstrument = '';
  instrumentMessage = signal('');
  editingInstrument = signal('');
  renameText = '';
  // Default instruments section.
  defaultsMessage = signal('');
  defaultsMessageType = signal<'success' | 'error'>('success');
  // Danger zone.
  dangerMessage = signal('');

  constructor(
    private readonly api: ApiService,
    private readonly confirmDialog: ConfirmDialogService,
    private readonly router: Router,
    readonly context: BandContext,
  ) {}

  // Start the name box with the band's current name.
  ngOnInit() {
    this.editingName = this.context.band()?.name || '';
  }

  // ---------- Details ----------

  // Keep the chosen photo until Save is pressed.
  choosePhoto(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      this.showDetails('Photo must be JPEG, PNG, or WebP and no larger than 1 MB.', 'error');
      return;
    }
    this.photoFile = file;
  }

  // Save the band name (and the photo, if one was chosen), then refresh the band.
  saveDetails() {
    const name = this.editingName.trim();
    if (!name) {
      this.showDetails('Band name is required.', 'error');
      return;
    }
    const bandId = this.context.bandId();
    this.api.updateBand(bandId, name).subscribe({
      next: () => {
        if (!this.photoFile) {
          this.finishDetails();
          return;
        }
        this.api.uploadBandPhoto(bandId, this.photoFile).subscribe({
          next: () => this.finishDetails(),
          error: (error) =>
            this.showDetails(error.error?.message || 'Could not upload the photo.', 'error'),
        });
      },
      error: (error) =>
        this.showDetails(error.error?.message || 'Could not update the band.', 'error'),
    });
  }

  // Put the name back and forget the chosen photo.
  cancelDetails() {
    this.editingName = this.context.band()?.name || '';
    this.clearPhoto();
    this.detailsMessage.set('');
  }

  // After a successful save: refresh the band and say so.
  private finishDetails() {
    this.clearPhoto();
    this.context.reload();
    this.showDetails('Band details saved.', 'success');
  }

  // Forget the chosen photo and empty the file box.
  private clearPhoto() {
    this.photoFile = undefined;
    if (this.photoInput) {
      this.photoInput.nativeElement.value = '';
    }
  }

  // Show a message under the Details section.
  private showDetails(message: string, type: 'success' | 'error') {
    this.detailsMessage.set(message);
    this.detailsMessageType.set(type);
  }

  // ---------- Instruments (each change saves straight away) ----------

  // Add a tidied instrument name ("acoustic guitar" -> "Acoustic Guitar").
  addInstrument() {
    const existing = this.context.band()?.instruments ?? [];
    const problem = instrumentNameProblem(this.newInstrument, existing);
    if (problem) {
      this.instrumentMessage.set(problem);
      return;
    }
    this.api
      .addBandInstrument(this.context.bandId(), formatInstrumentName(this.newInstrument))
      .subscribe({
        next: (band) => {
          this.newInstrument = '';
          this.instrumentMessage.set('');
          this.updateInstruments(band);
        },
        error: (error) =>
          this.instrumentMessage.set(error.error?.message || 'Could not add the instrument.'),
      });
  }

  // Turn one chip into a text box to rename it.
  startRename(instrument: string) {
    this.editingInstrument.set(instrument);
    this.renameText = instrument;
    this.instrumentMessage.set('');
  }

  // Stop renaming without saving.
  cancelRename() {
    this.editingInstrument.set('');
  }

  // Save the new name; songs using the old name are updated too.
  saveInstrumentName() {
    const oldName = this.editingInstrument();
    const others = (this.context.band()?.instruments ?? []).filter((item) => item !== oldName);
    const problem = instrumentNameProblem(this.renameText, others);
    if (problem) {
      this.instrumentMessage.set(problem);
      return;
    }
    const newName = formatInstrumentName(this.renameText);
    if (newName === oldName) {
      this.cancelRename();
      return;
    }
    this.api.renameBandInstrument(this.context.bandId(), oldName, newName).subscribe({
      next: (band) => {
        this.cancelRename();
        this.instrumentMessage.set('');
        this.updateInstruments(band);
      },
      error: (error) =>
        this.instrumentMessage.set(error.error?.message || 'Could not rename the instrument.'),
    });
  }

  // Remove an instrument; the server refuses the last one or one that songs still use.
  removeInstrument(instrument: string) {
    this.api.removeBandInstrument(this.context.bandId(), instrument).subscribe({
      next: (band) => {
        this.instrumentMessage.set('');
        this.updateInstruments(band);
      },
      error: (error) =>
        this.instrumentMessage.set(error.error?.message || 'Could not remove the instrument.'),
    });
  }

  // Show the new instruments and member defaults without fetching the whole band again.
  private updateInstruments(band: Band) {
    const current = this.context.band();
    if (current) {
      this.context.band.set({
        ...current,
        instruments: band.instruments ?? [],
        members: band.members ?? current.members,
      });
    }
  }

  // ---------- Default instruments (each change saves straight away) ----------

  // The member's default instrument with the band's spelling, or '' when there is none.
  defaultInstrument(member: BandMember) {
    const saved = (member.instrument || '').toLowerCase();
    const list = this.context.band()?.instruments ?? [];
    return list.find((item) => item.toLowerCase() === saved) || '';
  }

  // Save the chosen default; if saving fails, put the dropdown back and say why.
  saveDefaultInstrument(member: BandMember, event: Event) {
    const select = event.target as HTMLSelectElement;
    const name = this.context.memberName(member);
    this.api
      .setMemberInstrument(
        this.context.bandId(),
        this.context.memberId(member),
        select.value || null,
      )
      .subscribe({
        next: (band) => {
          this.updateInstruments(band);
          this.defaultsMessage.set(`Default instrument saved for ${name}.`);
          this.defaultsMessageType.set('success');
        },
        error: (error) => {
          select.value = this.defaultInstrument(member);
          this.defaultsMessage.set(
            error.error?.message || 'Could not save the default instrument.',
          );
          this.defaultsMessageType.set('error');
        },
      });
  }

  // ---------- Danger zone ----------

  // Ask the admin to type the band name, then delete the band and go back to the band list.
  async deleteBand() {
    const band = this.context.band();
    if (!band) return;
    const confirmed = await this.confirmDialog.open({
      title: 'Delete band',
      message: `Delete ${band.name}? This also deletes its setlists and songs.`,
      confirmLabel: 'Delete band',
      requireText: band.name,
    });
    if (!confirmed) return;
    this.api.deleteBand(band._id).subscribe({
      next: () => this.router.navigate(['/bands']),
      error: (error) =>
        this.dangerMessage.set(error.error?.message || 'Could not delete the band.'),
    });
  }
}

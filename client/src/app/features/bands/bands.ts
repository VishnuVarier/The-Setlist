import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, Band } from '../../core/api';
import { InvitesService } from '../../core/invites';
import { MyInvite } from '../../core/api';

@Component({
  selector: 'app-bands',
  imports: [CommonModule, FormsModule],
  templateUrl: './bands.html',
  styleUrl: './bands.css',
})
export class BandsComponent implements OnInit, OnDestroy {
  bands = signal<Band[]>([]);
  photoUrls = signal<Record<string, string>>({});
  name = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  showCreateBand = signal(false);
  photoFile?: File;
  private messageTimer?: ReturnType<typeof setTimeout>;
  constructor(
    readonly api: ApiService,
    readonly invites: InvitesService,
    private readonly router: Router,
  ) {}
  // Load the musician's bands when the page opens.
  ngOnInit() {
    this.loadBands();
    this.invites.refresh();
  }

  // Reload bands after a create operation so the new band appears immediately.
  private loadBands() {
    this.api.bands().subscribe({
      next: (bands) => {
        this.bands.set(bands);
        bands.forEach((band) => this.loadPhoto(band._id));
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not load your bands.', 'error'),
    });
  }

  // Convert the authenticated photo response into a browser object URL.
  private loadPhoto(bandId: string) {
    this.api.bandPhoto(bandId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.photoUrls.update((photos) => ({ ...photos, [bandId]: url }));
      },
      error: () => undefined,
    });
  }

  // Clicking a band card opens that band on its Setlists tab.
  openSetlists(band: Band) {
    this.router.navigate(['/bands', band._id, 'setlists']);
  }

  // Accept an invitation, then refresh the bands list.
  acceptInvite(invite: MyInvite) {
    this.api.acceptInvite(invite.inviteId).subscribe({
      next: () => {
        this.invites.remove(invite.inviteId);
        this.loadBands();
        this.showMessage(`You joined ${invite.bandName}.`, 'success');
      },
      error: (error) => {
        // The invite is no longer usable, so drop it from the list.
        this.invites.refresh();
        this.showMessage(error.error?.message || 'Could not accept the invitation.', 'error');
      },
    });
  }

  // Decline an invitation and remove its row.
  declineInvite(invite: MyInvite) {
    this.api.declineInvite(invite.inviteId).subscribe({
      next: () => this.invites.remove(invite.inviteId),
      error: (error) => {
        this.invites.refresh();
        this.showMessage(error.error?.message || 'Could not decline the invitation.', 'error');
      },
    });
  }

  // Return a readable member name whether the API returned an id or populated user.
  memberName(member: NonNullable<Band['members']>[number]) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }

  // Keep the selected file until the administrator submits it.
  choosePhoto(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      this.showMessage('Photo must be JPEG, PNG, or WebP and no larger than 1 MB.', 'error');
      return;
    }
    this.photoFile = file;
  }

  // Open the new-band card.
  startCreateBand() {
    this.name = '';
    this.photoFile = undefined;
    this.showCreateBand.set(true);
  }

  // Close the new-band card without creating anything.
  cancelCreateBand() {
    this.showCreateBand.set(false);
    this.photoFile = undefined;
  }

  // Create the band, then upload its photo if one was chosen.
  createBand() {
    if (!this.name.trim()) {
      this.showMessage('Band name is required.', 'error');
      return;
    }
    this.api.createBand(this.name.trim()).subscribe({
      next: (band) => {
        const photo = this.photoFile;
        this.name = '';
        this.photoFile = undefined;
        this.showCreateBand.set(false);
        if (photo) {
          this.api.uploadBandPhoto(band._id, photo).subscribe({
            next: () => {
              this.showMessage('Band created.', 'success');
              this.loadBands();
            },
            error: (error) => {
              this.showMessage(
                error.error?.message || 'Band created, but the photo could not be uploaded.',
                'error',
              );
              this.loadBands();
            },
          });
          return;
        }
        this.showMessage('Band created.', 'success');
        this.loadBands();
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not create the band.', 'error'),
    });
  }

  // Display a success or error message and automatically clear successful messages.
  private showMessage(message: string, type: 'success' | 'error') {
    clearTimeout(this.messageTimer);
    this.message.set(message);
    this.messageType.set(type);
    if (type === 'success') this.messageTimer = setTimeout(() => this.message.set(''), 4000);
  }

  // Clear the success timer when the page is destroyed.
  ngOnDestroy() {
    clearTimeout(this.messageTimer);
    Object.values(this.photoUrls()).forEach((url) => URL.revokeObjectURL(url));
  }
}

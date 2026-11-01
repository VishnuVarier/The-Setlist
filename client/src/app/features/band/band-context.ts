// FILE: client/src/app/features/band/band-context.ts
// PURPOSE: The open band, loaded once by the band layout and shared with every tab.
import { Injectable, computed, signal } from '@angular/core';
import { ApiService, Band, BandMember } from '../../core/api';
import { AuthService } from '../../core/auth';

// Provided by BandLayoutComponent, so each band page gets its own copy.
@Injectable()
export class BandContext {
  readonly bandId = signal('');
  readonly band = signal<Band | undefined>(undefined);
  readonly loadError = signal('');

  // The logged-in user's role in this band ('' while loading or when not a member).
  readonly myRole = computed(() => {
    const me = this.band()?.members?.find(
      (member) => this.memberId(member) === this.auth.currentUser()?.id,
    );
    return me?.role || '';
  });
  readonly isAdmin = computed(() => this.myRole() === 'admin');
  // Admins and members can add setlists and songs; viewers only look.
  readonly canEdit = computed(() => this.myRole() === 'admin' || this.myRole() === 'member');

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
  ) {}

  // Remember which band is open and load it.
  load(bandId: string) {
    this.bandId.set(bandId);
    this.reload();
  }

  // Fetch the band again (after a rename, role change, etc.).
  reload() {
    this.api.band(this.bandId()).subscribe({
      next: (band) => {
        this.band.set(band);
        this.loadError.set('');
      },
      error: (error) => this.loadError.set(error.error?.message || 'Could not load the band.'),
    });
  }

  // Return a member's user id as a plain string.
  memberId(member: BandMember) {
    return String(typeof member.userId === 'string' ? member.userId : member.userId._id);
  }

  // Return a member's name.
  memberName(member: BandMember) {
    return typeof member.userId === 'string' ? member.userId : member.userId.name;
  }
}

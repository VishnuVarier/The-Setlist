// FILE: client/src/app/core/invites.ts
// PURPOSE: Keep the logged-in user's pending band invitations so the header can show a count.
import { Injectable, signal } from '@angular/core';
import { ApiService, MyInvite } from './api';

@Injectable({ providedIn: 'root' })
export class InvitesService {
  // Pending invitations addressed to the logged-in user.
  readonly mine = signal<MyInvite[]>([]);

  constructor(private readonly api: ApiService) {}

  // Reload the user's pending invitations from the server.
  refresh() {
    this.api.myInvites().subscribe({
      next: (invites) => this.mine.set(invites),
      // Keep the old list if the request fails; the bands page shows its own errors.
      error: () => undefined,
    });
  }

  // Remove one invitation from the list (after accept/decline).
  remove(inviteId: string) {
    this.mine.update((invites) => invites.filter((invite) => invite.inviteId !== inviteId));
  }

  // Forget all invitations (e.g. after sign out).
  clear() {
    this.mine.set([]);
  }
}

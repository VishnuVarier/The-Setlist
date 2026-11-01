// FILE: client/src/app/features/band/band-members.ts
// PURPOSE: Members tab: member list for everyone; role changes, removal and invitations for admins.
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiService, BandInvite, BandMember } from '../../core/api';
import { AuthService } from '../../core/auth';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog';
import { formatDate } from '@setlist/shared/date';
import { BandContext } from './band-context';

@Component({
  selector: 'app-band-members',
  imports: [FormsModule],
  templateUrl: './band-members.html',
  styleUrl: './band-members.css',
})
export class BandMembersComponent implements OnInit {
  memberEmail = '';
  memberRole: 'admin' | 'member' | 'viewer' = 'member';
  bandInvites = signal<BandInvite[]>([]);
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  // How many admins the band has (to protect the last one).
  adminCount = computed(
    () => (this.context.band()?.members || []).filter((member) => member.role === 'admin').length,
  );

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly confirmDialog: ConfirmDialogService,
    readonly context: BandContext,
  ) {}

  // Admins also see the band's pending invitations.
  ngOnInit() {
    if (this.context.isAdmin()) {
      this.loadInvites();
    }
  }

  // True for your own row when you are the band's only admin (you cannot demote or remove yourself).
  isLastAdminSelf(member: BandMember) {
    return (
      this.context.memberId(member) === this.auth.currentUser()?.id &&
      member.role === 'admin' &&
      this.adminCount() === 1
    );
  }

  // Load the band's pending invitations.
  private loadInvites() {
    this.api.bandInvites(this.context.bandId()).subscribe({
      next: (invites) => this.bandInvites.set(invites),
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not load invitations.', 'error'),
    });
  }

  // Change one member's role, then reload the band.
  changeRole(member: BandMember, role: 'admin' | 'member' | 'viewer') {
    this.api
      .changeMemberRole(this.context.bandId(), this.context.memberId(member), role)
      .subscribe({
        next: () => {
          this.context.reload();
          this.showMessage('Role updated.', 'success');
        },
        error: (error) => {
          // Put the dropdown back to the saved role.
          this.context.reload();
          this.showMessage(error.error?.message || 'Could not update the role.', 'error');
        },
      });
  }

  // Remove one member after confirmation.
  async removeMember(member: BandMember) {
    const bandName = this.context.band()?.name || 'the band';
    const confirmed = await this.confirmDialog.open({
      title: 'Remove member',
      message: `Remove ${this.context.memberName(member)} from ${bandName}?`,
      confirmLabel: 'Remove',
    });
    if (!confirmed) return;
    this.api.removeMember(this.context.bandId(), this.context.memberId(member)).subscribe({
      next: () => {
        this.context.reload();
        this.showMessage('Member removed.', 'success');
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not remove the member.', 'error'),
    });
  }

  // Invite an email address; the person joins only after accepting.
  inviteMember() {
    if (!this.memberEmail.trim()) {
      this.showMessage('Email is required.', 'error');
      return;
    }
    this.api
      .inviteToBand(this.context.bandId(), this.memberEmail.trim(), this.memberRole)
      .subscribe({
        next: () => {
          this.memberEmail = '';
          this.memberRole = 'member';
          this.showMessage('Invitation sent', 'success');
          this.loadInvites();
        },
        error: (error) =>
          this.showMessage(error.error?.message || 'Could not send the invitation.', 'error'),
      });
  }

  // Cancel one pending invitation.
  cancelInvite(invite: BandInvite) {
    this.api.cancelBandInvite(this.context.bandId(), invite._id).subscribe({
      next: () => {
        this.bandInvites.update((items) => items.filter((item) => item._id !== invite._id));
        this.showMessage('Invitation cancelled.', 'success');
      },
      error: (error) =>
        this.showMessage(error.error?.message || 'Could not cancel the invitation.', 'error'),
    });
  }

  // Format an expiry date like "15 Nov 2026".
  expiryLabel(value: string) {
    return formatDate(value);
  }

  // Show a success or error message on the page.
  private showMessage(message: string, type: 'success' | 'error') {
    this.message.set(message);
    this.messageType.set(type);
  }
}

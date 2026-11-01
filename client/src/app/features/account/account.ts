// FILE: client/src/app/features/account/account.ts
// PURPOSE: Account section of the Settings page: change name and password, delete the account.
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api';
import { AuthService } from '../../core/auth';
import { InvitesService } from '../../core/invites';
import { LiveUpdatesService } from '../../core/live-updates';
import { ConfirmDialogService } from '../../shared/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-account',
  imports: [FormsModule],
  templateUrl: './account.html',
  styleUrl: './account.css',
})
export class AccountComponent implements OnInit {
  name = '';
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  deletePassword = '';
  nameMessage = signal('');
  nameMessageType = signal<'success' | 'error'>('success');
  passwordMessage = signal('');
  passwordMessageType = signal<'success' | 'error'>('success');

  constructor(
    private readonly api: ApiService,
    readonly auth: AuthService,
    private readonly invites: InvitesService,
    private readonly liveUpdates: LiveUpdatesService,
    private readonly confirmDialog: ConfirmDialogService,
    private readonly router: Router,
  ) {}

  // Fill the name box with the current name.
  ngOnInit() {
    this.name = this.auth.currentUser()?.name || '';
  }

  // Save a new display name.
  saveName() {
    const name = this.name.trim();
    if (!name) {
      this.nameMessage.set('Name is required.');
      this.nameMessageType.set('error');
      return;
    }
    this.api.updateAccountName(name).subscribe({
      next: (user) => {
        this.auth.updateStoredUser(user);
        this.nameMessage.set('Name saved.');
        this.nameMessageType.set('success');
      },
      error: (error) => {
        this.nameMessage.set(error.error?.message || 'Could not save your name.');
        this.nameMessageType.set('error');
      },
    });
  }

  // Change the password after checking the two new boxes match.
  savePassword() {
    if (this.newPassword.length < 10) {
      this.showPasswordError('New password must be at least 10 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.showPasswordError('The new passwords do not match.');
      return;
    }
    this.api.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (tokens) => {
        // Other devices are signed out; this one keeps working with the new tokens.
        this.auth.storeTokens(tokens);
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
        this.passwordMessage.set('Password changed. Other devices have been signed out.');
        this.passwordMessageType.set('success');
      },
      error: (error) =>
        this.showPasswordError(
          error.error?.issues?.[0]?.message ||
            error.error?.message ||
            'Could not change your password.',
        ),
    });
  }

  // Load the deletion preview, ask for the full email, then delete the account.
  startDeleteAccount() {
    const email = this.auth.currentUser()?.email || '';
    if (!this.deletePassword) {
      this.confirmDialog.open({
        title: 'Password needed',
        message: 'Enter your current password to delete your account.',
        hideConfirm: true,
        cancelLabel: 'Close',
      });
      return;
    }
    this.api.accountDeletionPreview().subscribe({
      next: async (preview) => {
        if (preview.blockers.length) {
          // Blocked: explain why and offer no Delete button.
          await this.confirmDialog.open({
            title: 'You cannot delete your account yet',
            message: 'Fix these first:',
            details: preview.blockers.map((blocker) => `${blocker.bandName}: ${blocker.reason}`),
            hideConfirm: true,
            cancelLabel: 'Close',
          });
          return;
        }
        const details: string[] = [];
        for (const name of preview.willLeaveBands) {
          details.push(`You will leave ${name}.`);
        }
        for (const name of preview.willDeleteBands) {
          details.push(
            `${name} will be deleted with its setlists and songs (you are its only member).`,
          );
        }
        if (preview.pendingInvitesToCancel) {
          details.push(
            `${preview.pendingInvitesToCancel} pending invitation(s) you sent will be cancelled.`,
          );
        }
        details.push('You will be removed from every song lineup.');
        details.push('Songs and setlists you created stay with their bands as "Former member".');
        const confirmed = await this.confirmDialog.open({
          title: 'Delete account',
          message: 'This cannot be undone. Here is what will happen:',
          details,
          confirmLabel: 'Delete',
          requireText: email,
          ignoreCase: true,
        });
        if (confirmed) {
          this.deleteAccount(email);
        }
      },
      error: (error) =>
        this.confirmDialog.open({
          title: 'Could not load account details',
          message: error.error?.message || 'Please try again.',
          hideConfirm: true,
          cancelLabel: 'Close',
        }),
    });
  }

  // Delete the account, then clear everything local and go to the sign-in page.
  private deleteAccount(email: string) {
    this.api.deleteAccount(email, this.deletePassword).subscribe({
      next: () => {
        this.auth.clearSession();
        this.liveUpdates.disconnect();
        this.invites.clear();
        this.router.navigate(['/auth'], {
          replaceUrl: true,
          state: { message: 'Your account was deleted.' },
        });
      },
      error: (error) =>
        this.confirmDialog.open({
          title: 'Could not delete account',
          message: error.error?.message || 'Please try again.',
          hideConfirm: true,
          cancelLabel: 'Close',
        }),
    });
  }

  // Show an error under the password form.
  private showPasswordError(message: string) {
    this.passwordMessage.set(message);
    this.passwordMessageType.set('error');
  }
}

// FILE: client/src/app/features/auth/set-password.ts
// PURPOSE: Page where a user replaces a temporary password before using the app.
import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-set-password',
  imports: [FormsModule],
  templateUrl: './set-password.html',
  styleUrl: './auth.css',
})
export class SetPasswordComponent {
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');

  constructor(
    private readonly api: ApiService,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  // Check the boxes, save the new password, then go to the bands page.
  submit() {
    if (!this.currentPassword) {
      this.showError('Enter your current (temporary) password.');
      return;
    }
    if (this.newPassword.length < 10) {
      this.showError('New password must be at least 10 characters.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.showError('The new passwords do not match.');
      return;
    }
    this.api.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (tokens) => {
        this.auth.storeTokens(tokens);
        this.message.set('Password saved.');
        this.messageType.set('success');
        this.router.navigateByUrl('/bands');
      },
      error: (error) =>
        this.showError(
          error.error?.issues?.[0]?.message ||
            error.error?.message ||
            'Could not change your password.',
        ),
    });
  }

  // Show an error message under the form.
  private showError(message: string) {
    this.message.set(message);
    this.messageType.set('error');
  }
}

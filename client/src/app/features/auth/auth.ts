import { Component, OnDestroy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth';

@Component({
  selector: 'app-auth',
  imports: [CommonModule, FormsModule],
  templateUrl: './auth.html',
  styleUrl: './auth.css',
})
export class AuthComponent implements OnDestroy {
  name = '';
  email = '';
  password = '';
  message = signal('');
  messageType = signal<'success' | 'error'>('success');
  registering = false;
  private messageTimer?: ReturnType<typeof setTimeout>;
  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {
    // Show a notice passed by the page that sent us here (e.g. "Your account was deleted.").
    const notice = (history.state as { message?: string } | null)?.message;
    if (notice) {
      this.showMessage(notice, 'success');
    }
  }
  // Submit the form and display the server's useful validation message when it rejects input.
  submit() {
    this.showMessage('', 'success');
    if (this.registering && !this.name.trim()) {
      this.showMessage('Name is required.', 'error');
      return;
    }
    if (!this.email.trim()) {
      this.showMessage('Email is required.', 'error');
      return;
    }
    if (this.password.length < 8) {
      this.showMessage('Password must be at least 8 characters.', 'error');
      return;
    }
    const request = this.registering
      ? this.auth.register(this.name.trim(), this.email.trim(), this.password)
      : this.auth.login(this.email.trim(), this.password);
    request.subscribe({
      next: () => this.router.navigateByUrl('/bands'),
      error: (error) => this.showError(error),
    });
  }

  // Turn the API's validation response into a message a beginner can understand.
  private showError(error: {
    error?: { message?: string; issues?: Array<{ path?: string[]; message?: string }> };
    status?: number;
  }) {
    const issue = error.error?.issues?.[0];
    this.showMessage(
      issue?.message
        ? `${issue.path?.join('.') || 'Field'}: ${issue.message}`
        : error.error?.message ||
            (error.status === 409
              ? 'That email is already registered.'
              : 'Please check your details and try again.'),
      'error',
    );
  }

  // Display authentication feedback and clear successful messages after four seconds.
  private showMessage(message: string, type: 'success' | 'error') {
    clearTimeout(this.messageTimer);
    this.message.set(message);
    this.messageType.set(type);
    if (type === 'success' && message)
      this.messageTimer = setTimeout(() => this.message.set(''), 4000);
  }

  // Clear the message timer when leaving the auth page.
  ngOnDestroy() {
    clearTimeout(this.messageTimer);
  }
}

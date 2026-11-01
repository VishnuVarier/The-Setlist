// FILE: client/src/app/shared/confirm-dialog/confirm-dialog.ts
// PURPOSE: A shared "Are you sure?" dialog used instead of window.confirm.
import { Component, HostListener, Injectable, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export interface ConfirmOptions {
  title: string;
  message: string;
  // Text on the red button, e.g. "Delete". Defaults to "Confirm".
  confirmLabel?: string;
  // When set, the user must type this exact text before Confirm is enabled.
  requireText?: string;
  // Compare the typed text ignoring upper/lower case (e.g. for an email address).
  ignoreCase?: boolean;
  // Extra bullet points shown under the message.
  details?: string[];
  // Hide the Confirm button (e.g. when the action is blocked); only Cancel/Close remains.
  hideConfirm?: boolean;
  // Text on the Cancel button. Defaults to "Cancel".
  cancelLabel?: string;
}

interface OpenDialog extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  // The dialog currently on screen, or null when none is open.
  readonly current = signal<OpenDialog | null>(null);

  // Show the dialog and resolve true when the user confirms, false otherwise.
  open(options: ConfirmOptions): Promise<boolean> {
    // Close any dialog that is already open as "cancelled".
    this.close(false);
    return new Promise((resolve) => {
      this.current.set({ ...options, resolve });
    });
  }

  // Hide the dialog and send the answer back to whoever opened it.
  close(confirmed: boolean) {
    const dialog = this.current();
    if (!dialog) return;
    this.current.set(null);
    dialog.resolve(confirmed);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  imports: [FormsModule],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialogComponent {
  typedText = '';

  constructor(readonly dialog: ConfirmDialogService) {}

  // Confirm is allowed unless the dialog needs typed text that does not match yet.
  canConfirm() {
    const current = this.dialog.current();
    const required = current?.requireText;
    if (!required) return true;
    if (current?.ignoreCase) {
      return this.typedText.trim().toLowerCase() === required.toLowerCase();
    }
    return this.typedText === required;
  }

  // Close with "yes" and clear the typed text for next time.
  confirm() {
    if (!this.canConfirm()) return;
    this.typedText = '';
    this.dialog.close(true);
  }

  // Close with "no" and clear the typed text for next time.
  cancel() {
    this.typedText = '';
    this.dialog.close(false);
  }

  // Pressing Escape cancels the open dialog.
  @HostListener('document:keydown.escape') onEscape() {
    if (this.dialog.current()) {
      this.cancel();
    }
  }
}

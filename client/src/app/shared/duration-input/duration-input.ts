// FILE: client/src/app/shared/duration-input/duration-input.ts
// PURPOSE: "Duration: [mins] : [secs]" input used on the Add song page and in song edit mode.
import { Component, computed, model } from '@angular/core';
import { durationFromParts } from '@setlist/shared/time';

@Component({
  selector: 'app-duration-input',
  templateUrl: './duration-input.html',
  styleUrl: './duration-input.css',
})
export class DurationInputComponent {
  // The two boxes as text (digits only); the parent turns them into seconds with durationFromParts.
  minutes = model('');
  seconds = model('');

  // Error shown under the boxes (e.g. "Seconds must be 0 to 59"), or '' when the value is fine.
  error = computed(() => {
    try {
      durationFromParts(this.minutes(), this.seconds());
      return '';
    } catch (problem) {
      return (problem as Error).message;
    }
  });

  // Keep only digits in the minutes box (typing or pasting letters does nothing).
  onMinutes(event: Event) {
    this.minutes.set(this.digitsOnly(event));
  }

  // Keep only digits in the seconds box.
  onSeconds(event: Event) {
    this.seconds.set(this.digitsOnly(event));
  }

  // Show seconds as two digits after leaving the box ("5" becomes "05").
  padSeconds() {
    const value = this.seconds();
    if (value.length === 1) {
      this.seconds.set(value.padStart(2, '0'));
    }
  }

  // Remove every non-digit character from the box that changed and return what is left.
  private digitsOnly(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '');
    input.value = digits;
    return digits;
  }
}

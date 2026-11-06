// FILE: client/src/app/shared/date-input/date-input.ts
// PURPOSE: Date box that always shows dd-mm-yyyy (the browser's own date box follows the computer's language settings).
import {
  Component,
  ElementRef,
  computed,
  input,
  linkedSignal,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { dateToDayFirst, dayFirstToDate } from '@setlist/shared/date';

@Component({
  selector: 'app-date-input',
  templateUrl: './date-input.html',
  styleUrl: './date-input.css',
})
export class DateInputComponent {
  label = input('Date');
  // The date as YYYY-MM-DD, which is what the server expects; '' when empty.
  value = model('');
  // False while the box holds something that is not a real date, so the page can refuse to save.
  valid = model(true);
  // What the box shows, e.g. "21-11-2026".
  text = linkedSignal(() => dateToDayFirst(this.value()));
  private leftBox = signal(false);
  private picker = viewChild<ElementRef<HTMLInputElement>>('picker');

  // Error shown after leaving the box with a wrong date (not while still typing).
  error = computed(() => {
    if (this.leftBox() && !this.valid()) {
      return 'Enter a real date as dd-mm-yyyy.';
    }
    return '';
  });

  // Keep digits and separators only, and update the date as soon as the text is a real date.
  onType(event: Event) {
    const box = event.target as HTMLInputElement;
    const typed = box.value.replace(/[^\d/.-]/g, '');
    box.value = typed;
    this.leftBox.set(false);
    if (!typed) {
      this.useDate('');
      return;
    }
    const date = dayFirstToDate(typed);
    if (date) {
      this.value.set(date);
      this.valid.set(true);
    } else {
      this.valid.set(false);
    }
    // Set after the value, so the box keeps what was typed until the user leaves it.
    this.text.set(typed);
  }

  // Tidy a good date when leaving the box ("1-2-2026" becomes "01-02-2026").
  onLeave() {
    this.leftBox.set(true);
    if (this.valid()) {
      this.text.set(dateToDayFirst(this.value()));
    }
  }

  // Open the browser's calendar from the calendar button.
  openCalendar() {
    this.picker()?.nativeElement.showPicker();
  }

  // Use the date chosen in the calendar.
  onPicked(event: Event) {
    this.useDate((event.target as HTMLInputElement).value);
  }

  // Store a good date (or '' for empty) and show it in the box.
  private useDate(date: string) {
    this.value.set(date);
    this.valid.set(true);
    this.text.set(dateToDayFirst(date));
  }
}

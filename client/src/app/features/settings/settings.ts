// FILE: client/src/app/features/settings/settings.ts
// PURPOSE: Settings page with a side panel: Appearance (text size, theme) and Account.
import { Component, signal } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { AccountComponent } from '../account/account';
import { AppearanceService, TextSize, ThemeChoice } from '../../core/appearance';

@Component({
  selector: 'app-settings',
  imports: [AccountComponent],
  templateUrl: './settings.html',
  styleUrl: './settings.css',
})
export class SettingsComponent {
  // Which part of the settings is shown on the right.
  section = signal<'appearance' | 'account'>('appearance');
  textSizes: Array<{ value: TextSize; label: string }> = [
    { value: 'small', label: 'Small' },
    { value: 'medium', label: 'Medium' },
    { value: 'large', label: 'Large' },
  ];
  themes: Array<{ value: ThemeChoice; label: string }> = [
    { value: 'system', label: 'Match my device' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  constructor(
    readonly appearance: AppearanceService,
    private readonly location: Location,
    private readonly router: Router,
  ) {}

  // Go back to the previous page, or to the band list when Settings was opened directly.
  goBack() {
    // history.state.navigationId is 1 on the first page Angular loaded in this tab.
    const navigationId = (history.state as { navigationId?: number } | null)?.navigationId ?? 1;
    if (navigationId > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/bands']);
    }
  }
}

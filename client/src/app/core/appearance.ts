// FILE: client/src/app/core/appearance.ts
// PURPOSE: Text size and light/dark theme, remembered in this browser only.
import { Injectable, signal } from '@angular/core';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type TextSize = 'small' | 'medium' | 'large';

// Root font size for each text size; everything sized in rem grows or shrinks with it.
const TEXT_SIZES: Record<TextSize, string> = {
  small: '14px',
  medium: '16px',
  large: '18px',
};

@Injectable({ providedIn: 'root' })
export class AppearanceService {
  readonly theme = signal<ThemeChoice>(this.read('setlist-theme', 'system') as ThemeChoice);
  readonly textSize = signal<TextSize>(this.read('setlist-text-size', 'medium') as TextSize);

  constructor() {
    this.apply();
  }

  // Pick light, dark, or match the device setting.
  setTheme(theme: ThemeChoice) {
    this.theme.set(theme);
    this.save('setlist-theme', theme);
    this.apply();
  }

  // Pick small, medium or large text.
  setTextSize(size: TextSize) {
    this.textSize.set(size);
    this.save('setlist-text-size', size);
    this.apply();
  }

  // Put the choices on the <html> element; styles.css reads data-theme for the colours.
  private apply() {
    const root = document.documentElement;
    if (this.theme() === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', this.theme());
    }
    root.style.fontSize = TEXT_SIZES[this.textSize()] || TEXT_SIZES.medium;
  }

  // Read a saved choice; private windows can block storage, so fall back quietly.
  private read(key: string, fallback: string) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  // Save a choice; ignore storage errors (the choice still works until the page reloads).
  private save(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Nothing to do: storage is blocked.
    }
  }
}

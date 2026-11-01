import { Component, ElementRef, HostListener, ViewChild, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, NavigationStart, Router, RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth';
import { InvitesService } from './core/invites';
import { AppearanceService } from './core/appearance';
import { ConfirmDialogComponent } from './shared/confirm-dialog/confirm-dialog';

@Component({
  selector: 'app-root',
  imports: [CommonModule, RouterOutlet, RouterLink, ConfirmDialogComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class AppComponent {
  // Whether the Options menu panel is open.
  menuOpen = signal(false);
  // The sign-in and set-password pages have no header.
  onAuthPage = signal(false);
  @ViewChild('optionsMenu') optionsMenu?: ElementRef<HTMLElement>;

  constructor(
    readonly auth: AuthService,
    readonly invites: InvitesService,
    // Injected here so the saved text size and theme apply as soon as the app starts.
    readonly appearance: AppearanceService,
    private readonly router: Router,
  ) {
    // Load pending invitations so the account button can show their count.
    if (this.auth.loggedIn()) {
      this.invites.refresh();
    }
    // Close the menu whenever the page changes, and note whether this is the sign-in page.
    this.router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        this.menuOpen.set(false);
      }
      if (event instanceof NavigationEnd) {
        // The set-password page also hides the header, so nothing else shows until it is done.
        const url = event.urlAfterRedirects;
        this.onAuthPage.set(url.startsWith('/auth') || url.startsWith('/set-password'));
      }
    });
  }

  // Open or close the Options menu.
  toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  // Close the menu when clicking anywhere outside it.
  @HostListener('document:click', ['$event']) onDocumentClick(event: MouseEvent) {
    const menu = this.optionsMenu?.nativeElement;
    if (this.menuOpen() && menu && !menu.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }

  // Close the menu with the Escape key.
  @HostListener('document:keydown.escape') onEscape() {
    this.menuOpen.set(false);
  }

  // Sign out and return the musician to the authentication screen.
  logout() {
    this.menuOpen.set(false);
    this.auth.logout();
    this.invites.clear();
    this.router.navigate(['/auth'], { replaceUrl: true });
  }
}

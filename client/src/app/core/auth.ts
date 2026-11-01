import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { tap } from 'rxjs';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; email: string };
  mustChangePassword: boolean;
}
export const SKIP_AUTH = new HttpContextToken(() => false);

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'setlist-access-token';
  private readonly refreshKey = 'setlist-refresh-token';
  private readonly userKey = 'setlist-current-user';
  private readonly mustChangeKey = 'setlist-must-change-password';
  readonly mustChangePassword = signal(localStorage.getItem(this.mustChangeKey) === 'true');
  readonly loggedIn = signal(Boolean(localStorage.getItem(this.tokenKey)));
  readonly currentUser = signal<AuthResponse['user'] | null>(this.readStoredUser());
  constructor(private readonly http: HttpClient) {}

  // Send login details to the API and save both tokens for the session.
  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, password })
      .pipe(tap((result) => this.saveTokens(result)));
  }

  // Ask the server for a new access token when the old one expires.
  refresh() {
    const refreshToken = localStorage.getItem(this.refreshKey);
    return this.http
      .post<{ accessToken: string; refreshToken: string; mustChangePassword: boolean }>(
        '/api/auth/refresh',
        { refreshToken },
        { context: new HttpContext().set(SKIP_AUTH, true) },
      )
      .pipe(
        tap((result) => {
          localStorage.setItem(this.tokenKey, result.accessToken);
          localStorage.setItem(this.refreshKey, result.refreshToken);
          this.setMustChangePassword(result.mustChangePassword);
          this.loggedIn.set(true);
        }),
      );
  }

  // Tell the server to forget this device's refresh token, then clear the local session.
  logout() {
    const refreshToken = localStorage.getItem(this.refreshKey);
    if (refreshToken && this.token()) {
      this.http
        .post(
          '/api/auth/logout',
          { refreshToken },
          {
            context: new HttpContext().set(SKIP_AUTH, true),
            headers: { Authorization: `Bearer ${this.token()}` },
          },
        )
        .subscribe({ error: () => undefined });
    }
    this.clearSession();
  }

  // Remember whether the user must replace a temporary password.
  setMustChangePassword(value: boolean) {
    localStorage.setItem(this.mustChangeKey, String(value));
    this.mustChangePassword.set(value);
  }

  // Clear all client session state after sign out or an unrecoverable 401 response.
  clearSession() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.refreshKey);
    localStorage.removeItem(this.userKey);
    localStorage.removeItem(this.mustChangeKey);
    this.mustChangePassword.set(false);
    this.loggedIn.set(false);
    this.currentUser.set(null);
  }

  // Save a changed name so the header shows it straight away.
  updateStoredUser(user: AuthResponse['user']) {
    localStorage.setItem(this.userKey, JSON.stringify(user));
    this.currentUser.set(user);
  }

  // Save the fresh tokens the server sends after a password change.
  storeTokens(tokens: { accessToken: string; refreshToken: string; mustChangePassword: boolean }) {
    localStorage.setItem(this.tokenKey, tokens.accessToken);
    localStorage.setItem(this.refreshKey, tokens.refreshToken);
    this.setMustChangePassword(tokens.mustChangePassword);
  }

  // Read the current access token for the HTTP interceptor.
  token() {
    return localStorage.getItem(this.tokenKey);
  }
  // Read the refresh token so the interceptor can decide whether recovery is possible.
  hasRefreshToken() {
    return Boolean(localStorage.getItem(this.refreshKey));
  }
  private saveTokens(result: AuthResponse) {
    localStorage.setItem(this.tokenKey, result.accessToken);
    localStorage.setItem(this.refreshKey, result.refreshToken);
    localStorage.setItem(this.userKey, JSON.stringify(result.user));
    this.setMustChangePassword(result.mustChangePassword);
    this.loggedIn.set(true);
    this.currentUser.set(result.user);
  }
  private readStoredUser(): AuthResponse['user'] | null {
    try {
      return JSON.parse(localStorage.getItem(this.userKey) || 'null');
    } catch {
      return null;
    }
  }
}

// Keep protected screens inaccessible until the musician signs in.
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (!auth.loggedIn()) {
    return inject(Router).createUrlTree(['/auth']);
  }
  // A temporary password must be replaced before using the app.
  if (auth.mustChangePassword()) {
    return inject(Router).createUrlTree(['/set-password']);
  }
  return true;
};

// Let only signed-in users open the set-password page.
export const setPasswordGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.loggedIn() || inject(Router).createUrlTree(['/auth']);
};

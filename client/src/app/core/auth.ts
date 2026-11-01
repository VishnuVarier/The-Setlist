import { Injectable, signal, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { CanActivateFn, Router } from '@angular/router';
import { tap } from 'rxjs';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: { id: string; name: string; email: string };
}
export const SKIP_AUTH = new HttpContextToken(() => false);

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly tokenKey = 'setlist-access-token';
  private readonly refreshKey = 'setlist-refresh-token';
  private readonly userKey = 'setlist-current-user';
  readonly loggedIn = signal(Boolean(localStorage.getItem(this.tokenKey)));
  readonly currentUser = signal<AuthResponse['user'] | null>(this.readStoredUser());
  constructor(private readonly http: HttpClient) {}

  // Send login details to the API and save both tokens for the session.
  login(email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, password })
      .pipe(tap((result) => this.saveTokens(result)));
  }

  // Send registration details to the API and save the returned tokens.
  register(name: string, email: string, password: string) {
    return this.http
      .post<AuthResponse>('/api/auth/register', { name, email, password })
      .pipe(tap((result) => this.saveTokens(result)));
  }

  // Ask the server for a new access token when the old one expires.
  refresh() {
    const refreshToken = localStorage.getItem(this.refreshKey);
    return this.http
      .post<{ accessToken: string; refreshToken: string }>(
        '/api/auth/refresh',
        { refreshToken },
        { context: new HttpContext().set(SKIP_AUTH, true) },
      )
      .pipe(
        tap((result) => {
          localStorage.setItem(this.tokenKey, result.accessToken);
          localStorage.setItem(this.refreshKey, result.refreshToken);
          this.loggedIn.set(true);
        }),
      );
  }

  // Remove the local token and update the logged-in state.
  logout() {
    this.clearSession();
  }

  // Clear all client session state after sign out or an unrecoverable 401 response.
  clearSession() {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.refreshKey);
    localStorage.removeItem(this.userKey);
    this.loggedIn.set(false);
    this.currentUser.set(null);
  }

  // Save a changed name so the header shows it straight away.
  updateStoredUser(user: AuthResponse['user']) {
    localStorage.setItem(this.userKey, JSON.stringify(user));
    this.currentUser.set(user);
  }

  // Save the fresh tokens the server sends after a password change.
  storeTokens(tokens: { accessToken: string; refreshToken: string }) {
    localStorage.setItem(this.tokenKey, tokens.accessToken);
    localStorage.setItem(this.refreshKey, tokens.refreshToken);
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
  return auth.loggedIn() || inject(Router).createUrlTree(['/auth']);
};

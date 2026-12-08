import { ApplicationConfig } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/api';

// App-wide providers: routing, HTTP with the auth interceptor, and Angular animations support.
// The app's own animations (route fade, success checkmark, skeletons, new rows) are CSS in
// styles.css and are switched off for people who ask their device for reduced motion.
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    provideAnimations(),
  ],
};

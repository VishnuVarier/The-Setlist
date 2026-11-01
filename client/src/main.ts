import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app';
import { appConfig } from './app/app.config';

// Start the Angular application with its shared providers.
bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => console.error(error));

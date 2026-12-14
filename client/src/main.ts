import { bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { APP_CONFIG } from './app/app.config';

// A failed start rejects the promise, and the browser shows the reason in its console: there is no page to show it on.
void bootstrapApplication(AppComponent, APP_CONFIG);

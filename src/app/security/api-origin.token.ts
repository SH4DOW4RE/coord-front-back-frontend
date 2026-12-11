import { InjectionToken } from '@angular/core';

/** The actual browser origin; overridable in HTTP unit tests only. */
export const API_PAGE_ORIGIN = new InjectionToken<string>('API_PAGE_ORIGIN', {
    providedIn: 'root',
    factory: () => window.location.origin,
});

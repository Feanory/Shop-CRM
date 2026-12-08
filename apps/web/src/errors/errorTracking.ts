import * as Sentry from '@sentry/browser';
import { ApiError } from '../api/request';
import { scrub } from '../utils/scrub';

/** Placeholder DSN: events go through the API tunnel, which holds the real one. */
export const BROWSER_DSN = 'https://crm@errors.invalid/1';

const KEPT_INTEGRATIONS = ['GlobalHandlers', 'LinkedErrors', 'Dedupe'];

/** The parts of a Sentry event that carry text. */
type TextEvent = {
  message?: string;
  exception?: { values?: { value?: string }[] };
};

/** Drops API errors (they are shown to the user already) and cleans personal data from the text. */
export const beforeSend = <E extends TextEvent>(event: E, hint: Sentry.EventHint): E | null => {
  if (hint.originalException instanceof ApiError) {
    return null;
  }

  if (event.message) {
    event.message = scrub(event.message);
  }
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) {
      exception.value = scrub(exception.value);
    }
  }
  return event;
};

export const buildSentryOptions = (dsn: string) => ({
  dsn,
  tunnel: '/api/errors/envelope',
  transportOptions: { headers: { 'X-Requested-With': 'crm' } },
  sendDefaultPii: false,
  integrations: (defaults: { name: string }[]) =>
    defaults.filter((integration) => KEPT_INTEGRATIONS.includes(integration.name)),
  beforeSend,
});

export const startErrorTracking = () => {
  Sentry.init(buildSentryOptions(BROWSER_DSN));
};

/** Reports an error caught by a render error boundary; `section` is the screen it came from. */
export const captureRenderError = (error: unknown, section: string) => {
  Sentry.captureException(error, { tags: { section } });
};

/** Marks events with the logged-in user (id and role only), or clears it on logout. */
export const setTrackedUser = (user: { id: number; role: string } | null) => {
  if (!user) {
    Sentry.setUser(null);
    Sentry.setTag('role', undefined);
    return;
  }
  Sentry.setUser({ id: user.id, role: user.role });
  // GlitchTip keeps only the standard user fields (id, username, email), so the role goes into a tag too.
  Sentry.setTag('role', user.role);
};

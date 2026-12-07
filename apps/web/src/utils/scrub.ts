const REDACTED = '[прибрано]';

// Same patterns as the API. Digits are bounded so a 13-digit barcode is left alone.
const PHONE_WITH_CODE = /(?<!\d)\+?380\d{9}(?!\d)/g;
const PHONE_LOCAL = /(?<!\d)0\d{9}(?!\d)/g;
// The lookbehind starts a match only at the beginning of a word, so long text without '@' stays linear.
const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Replaces phone numbers and emails in a text with a placeholder. */
export const scrub = (text: string): string =>
  text.replace(EMAIL, REDACTED).replace(PHONE_WITH_CODE, REDACTED).replace(PHONE_LOCAL, REDACTED);

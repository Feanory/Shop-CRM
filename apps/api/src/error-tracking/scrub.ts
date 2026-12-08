const REPLACEMENT = '[прибрано]';

const EMAIL_PATTERN = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const INTERNATIONAL_PHONE_PATTERN = /(?<!\d)\+?380\d{9}(?!\d)/g;
const LOCAL_PHONE_PATTERN = /(?<!\d)0\d{9}(?!\d)/g;

export const scrubText = (text: string): string => {
  return text
    .replace(EMAIL_PATTERN, REPLACEMENT)
    .replace(INTERNATIONAL_PHONE_PATTERN, REPLACEMENT)
    .replace(LOCAL_PHONE_PATTERN, REPLACEMENT);
};

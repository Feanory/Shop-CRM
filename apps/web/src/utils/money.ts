const uahFormat = new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' });

/**
 * Formats money for display, e.g. "199,90 ₴".
 * The API sends money as strings; Number() is fine here because it is only for display.
 */
export function formatMoney(value: string | number): string {
  return uahFormat.format(Number(value));
}

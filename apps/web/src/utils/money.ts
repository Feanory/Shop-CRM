const amountFormat = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Formats money for display, e.g. "1 234,50 грн".
 * The currency is added by hand: browsers disagree on "грн" vs "₴" for the built-in UAH format.
 * The API sends money as strings; Number() is fine here because it is only for display.
 */
export const formatMoney = (value: string | number): string => `${amountFormat.format(Number(value))} грн`;

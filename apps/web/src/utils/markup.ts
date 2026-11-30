const percentFormat = new Intl.NumberFormat('uk-UA', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

type Amount = string | number | null | undefined;

/**
 * Markup over cost in percent: (price - cost) / cost * 100, e.g. bought for 100, sold for 160 -> 60.
 * Null when the cost is unknown (zero). Display only: money strings go through Number().
 */
export const markupPercent = (price: Amount, cost: Amount): number | null => {
  const costValue = Number(cost ?? 0);
  if (costValue <= 0) {
    return null;
  }
  return ((Number(price ?? 0) - costValue) / costValue) * 100;
};

/** "60,0 %", or "—" when the cost is unknown. */
export const formatMarkup = (price: Amount, cost: Amount): string => {
  const percent = markupPercent(price, cost);
  if (percent === null) {
    return '—';
  }
  return `${percentFormat.format(percent)} %`;
};

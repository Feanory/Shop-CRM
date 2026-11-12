import type { Summary } from '../types/reports';
import { formatMoney } from '../utils/money';

interface SalesSummaryProps {
  summary: Summary;
}

export function SalesSummary({ summary }: SalesSummaryProps) {
  return (
    <p>
      Виручка: <strong>{formatMoney(summary.revenue)}</strong> · Чеків: <strong>{summary.receipts}</strong>
    </p>
  );
}

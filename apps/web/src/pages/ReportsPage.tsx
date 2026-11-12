import { useEffect, useState } from 'react';
import { api, uah, type Summary } from '../api';

export function ReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [low, setLow] = useState<Awaited<ReturnType<typeof api.lowStock>>>([]);

  useEffect(() => {
    api.summary().then(setSummary).catch(console.error);
    api.lowStock().then(setLow).catch(console.error);
  }, []);

  return (
    <section>
      <h3>Сьогодні</h3>
      {summary && (
        <p>
          Виручка: <strong>{uah(summary.revenue)}</strong> · Чеків: <strong>{summary.receipts}</strong>
        </p>
      )}
      <h4>Топ товарів</h4>
      <ol>
        {summary?.topProducts.map((t) => (
          <li key={t.productId}>
            {t.name} — {t.quantity} шт.
          </li>
        ))}
      </ol>

      <h3>Закінчується</h3>
      <ul>
        {low.map((p) => (
          <li key={p.id}>
            {p.name}: {p.stock} (мін. {p.minStock})
          </li>
        ))}
      </ul>
    </section>
  );
}

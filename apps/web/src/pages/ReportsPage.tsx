import { useEffect, useState } from 'react';
import { getLowStock, getSummary } from '../api/reports';
import { LowStockList } from '../components/LowStockList';
import { Message } from '../components/Message';
import { SalesSummary } from '../components/SalesSummary';
import { TopProductsList } from '../components/TopProductsList';
import type { LowStockItem, Summary } from '../types/reports';
import { errorMessage } from '../utils/errorMessage';

export function ReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const showError = (loadError: unknown) => setError(errorMessage(loadError));
    getSummary().then(setSummary).catch(showError);
    getLowStock().then(setLowStock).catch(showError);
  }, []);

  return (
    <section>
      <h3>Сьогодні</h3>
      {summary && <SalesSummary summary={summary} />}

      <h4>Топ товарів</h4>
      <TopProductsList products={summary?.topProducts ?? []} />

      <h3>Закінчується</h3>
      <LowStockList items={lowStock} />

      <Message text={error} />
    </section>
  );
}

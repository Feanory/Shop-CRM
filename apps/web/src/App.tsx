import { useState } from 'react';
import { TabNav, type Tab } from './components/TabNav';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReportsPage } from './pages/ReportsPage';

type PageId = 'pos' | 'products' | 'reports';

const tabs: Tab<PageId>[] = [
  { id: 'pos', label: 'Каса' },
  { id: 'products', label: 'Товари' },
  { id: 'reports', label: 'Звіти' },
];

export function App() {
  const [page, setPage] = useState<PageId>('pos');

  return (
    <div className="app">
      <TabNav tabs={tabs} activeTab={page} onChange={setPage} />
      <main>
        {page === 'pos' && <PosPage />}
        {page === 'products' && <ProductsPage />}
        {page === 'reports' && <ReportsPage />}
      </main>
    </div>
  );
}

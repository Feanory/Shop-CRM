import { useState } from 'react';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReportsPage } from './pages/ReportsPage';

const tabs = {
  pos: { label: 'Каса', Component: PosPage },
  products: { label: 'Товари', Component: ProductsPage },
  reports: { label: 'Звіти', Component: ReportsPage },
} as const;

type Tab = keyof typeof tabs;

export function App() {
  const [tab, setTab] = useState<Tab>('pos');
  const { Component } = tabs[tab];

  return (
    <div className="app">
      <nav className="nav">
        {(Object.keys(tabs) as Tab[]).map((key) => (
          <button key={key} className={key === tab ? 'active' : ''} onClick={() => setTab(key)}>
            {tabs[key].label}
          </button>
        ))}
      </nav>
      <main>
        <Component />
      </main>
    </div>
  );
}

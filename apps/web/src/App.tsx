import { AppShell, Burger, Group, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconBuildingStore,
  IconCash,
  IconChartBar,
  IconClipboardCheck,
  IconPackage,
  IconReceipt,
  IconTruck,
  IconTruckDelivery,
} from '@tabler/icons-react';
import { useState } from 'react';
import { AppNav, type NavItem } from './components/AppNav';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesPage } from './pages/SalesPage';
import { StocktakesPage } from './pages/StocktakesPage';
import { SuppliersPage } from './pages/SuppliersPage';

type PageId = 'pos' | 'sales' | 'products' | 'receipts' | 'stocktakes' | 'suppliers' | 'reports';

const navItems: NavItem<PageId>[] = [
  { id: 'pos', label: 'Каса', icon: <IconCash size={20} /> },
  { id: 'sales', label: 'Продажі', icon: <IconReceipt size={20} /> },
  { id: 'products', label: 'Товари', icon: <IconPackage size={20} /> },
  { id: 'receipts', label: 'Прихід', icon: <IconTruckDelivery size={20} /> },
  { id: 'stocktakes', label: 'Ревізія', icon: <IconClipboardCheck size={20} /> },
  { id: 'suppliers', label: 'Постачальники', icon: <IconTruck size={20} /> },
  { id: 'reports', label: 'Звіти', icon: <IconChartBar size={20} /> },
];

/** Layout: header, side menu (a burger on phones) and the current page. */
export const App = () => {
  const [page, setPage] = useState<PageId>('pos');
  const [menuOpened, menu] = useDisclosure();

  const openPage = (id: PageId) => {
    setPage(id);
    menu.close();
  };

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !menuOpened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md">
          <Burger opened={menuOpened} onClick={menu.toggle} hiddenFrom="sm" size="sm" aria-label="Меню" />
          <IconBuildingStore />
          <Title order={4}>Магазин косметики</Title>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <AppNav items={navItems} activeId={page} onChange={openPage} />
      </AppShell.Navbar>

      <AppShell.Main>
        {page === 'pos' && <PosPage />}
        {page === 'sales' && <SalesPage />}
        {page === 'products' && <ProductsPage />}
        {page === 'receipts' && <ReceiptsPage />}
        {page === 'stocktakes' && <StocktakesPage />}
        {page === 'suppliers' && <SuppliersPage />}
        {page === 'reports' && <ReportsPage />}
      </AppShell.Main>
    </AppShell>
  );
};

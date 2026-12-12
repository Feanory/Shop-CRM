import { AppShell, Burger, Group, LoadingOverlay, Modal, Title } from '@mantine/core';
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
  IconUsers,
} from '@tabler/icons-react';
import type { CurrentUser } from '@crm/shared';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { changeOwnPassword, getMe, logout } from './api/auth';
import { setUnauthorizedHandler } from './api/request';
import { CurrentUserProvider } from './auth/CurrentUserContext';
import { AppNav, type NavItem } from './components/AppNav';
import { ChangePasswordForm } from './components/ChangePasswordForm';
import { ErrorFallback } from './components/ErrorFallback';
import { UserMenu } from './components/UserMenu';
import { captureRenderError, setTrackedUser } from './errors/errorTracking';
import { LoginPage } from './pages/LoginPage';
import { PosPage } from './pages/PosPage';
import { ProductsPage } from './pages/ProductsPage';
import { ReceiptsPage } from './pages/ReceiptsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesPage } from './pages/SalesPage';
import { StocktakesPage } from './pages/StocktakesPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { UsersPage } from './pages/UsersPage';
import { notifyError, notifySuccess } from './utils/notify';

type PageId = 'pos' | 'sales' | 'products' | 'receipts' | 'stocktakes' | 'suppliers' | 'reports' | 'users';

type AppNavItem = NavItem<PageId> & { ownerOnly?: boolean };

const navItems: AppNavItem[] = [
  { id: 'pos', label: 'Каса', icon: <IconCash size={20} /> },
  { id: 'sales', label: 'Продажі', icon: <IconReceipt size={20} /> },
  { id: 'products', label: 'Товари', icon: <IconPackage size={20} /> },
  { id: 'receipts', label: 'Прихід', icon: <IconTruckDelivery size={20} />, ownerOnly: true },
  { id: 'stocktakes', label: 'Ревізія', icon: <IconClipboardCheck size={20} />, ownerOnly: true },
  { id: 'suppliers', label: 'Постачальники', icon: <IconTruck size={20} /> },
  { id: 'reports', label: 'Звіти', icon: <IconChartBar size={20} /> },
  { id: 'users', label: 'Користувачі', icon: <IconUsers size={20} />, ownerOnly: true },
];

type ShellProps = {
  user: CurrentUser;
  onLoggedOut: () => void;
};

/** Layout: header, side menu (a burger on phones) and the current page. */
const Shell = ({ user, onLoggedOut }: ShellProps) => {
  const [page, setPage] = useState<PageId>('pos');
  const [menuOpened, menu] = useDisclosure();
  const [passwordOpened, passwordModal] = useDisclosure();

  const handleLogout = async () => {
    try {
      await logout();
    } catch {
      // The session is gone either way.
    }
    onLoggedOut();
  };

  const handleChangePassword = async (values: { currentPassword: string; newPassword: string }) => {
    try {
      await changeOwnPassword(values);
    } catch (error) {
      notifyError(error);
      return false;
    }
    notifySuccess('Пароль змінено');
    passwordModal.close();
    return true;
  };

  const visibleNavItems = navItems.filter((item) => !item.ownerOnly || user.role === 'OWNER');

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
          <Group ml="auto">
            <UserMenu name={user.name} onChangePassword={passwordModal.open} onLogout={handleLogout} />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <AppNav items={visibleNavItems} activeId={page} onChange={openPage} />
      </AppShell.Navbar>

      <AppShell.Main>
        <ErrorBoundary
          key={page}
          onError={(error) => captureRenderError(error, page)}
          fallbackRender={({ resetErrorBoundary }) => (
            <ErrorFallback actionLabel="Відкрити знову" onAction={resetErrorBoundary} />
          )}
        >
          {page === 'pos' && <PosPage />}
          {page === 'sales' && <SalesPage />}
          {page === 'products' && <ProductsPage />}
          {page === 'receipts' && <ReceiptsPage />}
          {page === 'stocktakes' && <StocktakesPage />}
          {page === 'suppliers' && <SuppliersPage />}
          {page === 'reports' && <ReportsPage />}
          {page === 'users' && <UsersPage />}
        </ErrorBoundary>
      </AppShell.Main>

      <Modal opened={passwordOpened} onClose={passwordModal.close} title="Змінити пароль">
        <ChangePasswordForm onSubmit={handleChangePassword} />
      </Modal>
    </AppShell>
  );
};

/** Loads the current user: shows the shell when logged in, the login page otherwise. */
const AppContent = () => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    getMe()
      .then((me) => {
        setTrackedUser(me);
        setUser(me);
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
    setUnauthorizedHandler(() => {
      setTrackedUser(null);
      setUser(null);
      setExpired(true);
    });
  }, []);

  const handleLoggedIn = (loggedIn: CurrentUser) => {
    setExpired(false);
    setTrackedUser(loggedIn);
    setUser(loggedIn);
  };

  const handleLoggedOut = () => {
    setExpired(false);
    setTrackedUser(null);
    setUser(null);
  };

  if (loading) {
    return <LoadingOverlay visible />;
  }

  if (!user) {
    return <LoginPage onLoggedIn={handleLoggedIn} expired={expired} />;
  }

  return (
    <CurrentUserProvider user={user}>
      <Shell user={user} onLoggedOut={handleLoggedOut} />
    </CurrentUserProvider>
  );
};

/** Root boundary: a crash outside the page content (shell, login) offers a full reload. */
export const App = () => (
  <ErrorBoundary
    onError={(error) => captureRenderError(error, 'app')}
    fallbackRender={() => <ErrorFallback actionLabel="Оновити сторінку" onAction={() => window.location.reload()} />}
  >
    <AppContent />
  </ErrorBoundary>
);

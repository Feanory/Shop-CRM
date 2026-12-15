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
import { useTranslation } from 'react-i18next';
import { changeOwnPassword, getMe, logout } from './api/auth';
import { setUnauthorizedHandler } from './api/request';
import { CurrentUserProvider } from './auth/CurrentUserContext';
import { AppNav, type NavItem } from './components/AppNav';
import { ChangePasswordForm } from './components/ChangePasswordForm';
import { ErrorFallback } from './components/ErrorFallback';
import { LanguageSwitch } from './components/LanguageSwitch';
import { UserMenu } from './components/UserMenu';
import { captureRenderError, setTrackedUser } from './errors/errorTracking';
import { useLanguage } from './hooks/useLanguage';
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

type NavLabelKey = `nav.${PageId}`;

type AppNavItem = Omit<NavItem<PageId>, 'label'> & { labelKey: NavLabelKey; ownerOnly?: boolean };

const navItems: AppNavItem[] = [
  { id: 'pos', labelKey: 'nav.pos', icon: <IconCash size={20} /> },
  { id: 'sales', labelKey: 'nav.sales', icon: <IconReceipt size={20} /> },
  { id: 'products', labelKey: 'nav.products', icon: <IconPackage size={20} /> },
  { id: 'receipts', labelKey: 'nav.receipts', icon: <IconTruckDelivery size={20} />, ownerOnly: true },
  { id: 'stocktakes', labelKey: 'nav.stocktakes', icon: <IconClipboardCheck size={20} />, ownerOnly: true },
  { id: 'suppliers', labelKey: 'nav.suppliers', icon: <IconTruck size={20} /> },
  { id: 'reports', labelKey: 'nav.reports', icon: <IconChartBar size={20} /> },
  { id: 'users', labelKey: 'nav.users', icon: <IconUsers size={20} />, ownerOnly: true },
];

type ShellProps = {
  user: CurrentUser;
  onLoggedOut: () => void;
};

/** Layout: header, side menu (a burger on phones) and the current page. */
const Shell = ({ user, onLoggedOut }: ShellProps) => {
  const { t } = useTranslation();
  const { language, changeLanguage } = useLanguage();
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
    notifySuccess(t('shell.passwordChanged'));
    passwordModal.close();
    return true;
  };

  const visibleNavItems = navItems
    .filter((item) => !item.ownerOnly || user.role === 'OWNER')
    .map((item) => ({ id: item.id, icon: item.icon, label: t(item.labelKey) }));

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
        <Group h="100%" px="md" wrap="nowrap">
          <Burger opened={menuOpened} onClick={menu.toggle} hiddenFrom="sm" size="sm" aria-label={t('shell.menu')} />
          <IconBuildingStore />
          <Title order={4} lineClamp={1} visibleFrom="sm">
            {t('app.title')}
          </Title>
          <Group ml="auto" gap="xs" wrap="nowrap">
            <LanguageSwitch value={language} onChange={changeLanguage} />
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
            <ErrorFallback actionLabel={t('shell.reopen')} onAction={resetErrorBoundary} />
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

      <Modal opened={passwordOpened} onClose={passwordModal.close} title={t('shell.changePassword')}>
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
export const App = () => {
  const { t } = useTranslation();

  return (
    <ErrorBoundary
      onError={(error) => captureRenderError(error, 'app')}
      fallbackRender={() => (
        <ErrorFallback actionLabel={t('shell.reloadPage')} onAction={() => window.location.reload()} />
      )}
    >
      <AppContent />
    </ErrorBoundary>
  );
};

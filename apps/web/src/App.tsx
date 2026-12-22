import { AppShell, Box, Burger, Group, LoadingOverlay, Modal, Text, ThemeIcon } from '@mantine/core';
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
import { DISPLAY_FONT, PAGE_BACKGROUND } from './theme';
import { notifyError, notifySuccess } from './utils/notify';

type PageId = 'pos' | 'sales' | 'products' | 'receipts' | 'stocktakes' | 'suppliers' | 'reports' | 'users';

type NavLabelKey = `nav.${PageId}`;

type NavGroup = 'selling' | 'stock' | 'analytics' | 'admin';

type AppNavItem = Omit<NavItem<PageId>, 'label' | 'group'> & {
  labelKey: NavLabelKey;
  group: NavGroup;
  ownerOnly?: boolean;
};

const navItems: AppNavItem[] = [
  { id: 'pos', labelKey: 'nav.pos', group: 'selling', icon: <IconCash size={20} /> },
  { id: 'sales', labelKey: 'nav.sales', group: 'selling', icon: <IconReceipt size={20} /> },
  { id: 'products', labelKey: 'nav.products', group: 'stock', icon: <IconPackage size={20} /> },
  { id: 'receipts', labelKey: 'nav.receipts', group: 'stock', icon: <IconTruckDelivery size={20} />, ownerOnly: true },
  {
    id: 'stocktakes',
    labelKey: 'nav.stocktakes',
    group: 'stock',
    icon: <IconClipboardCheck size={20} />,
    ownerOnly: true,
  },
  { id: 'suppliers', labelKey: 'nav.suppliers', group: 'stock', icon: <IconTruck size={20} /> },
  { id: 'reports', labelKey: 'nav.reports', group: 'analytics', icon: <IconChartBar size={20} /> },
  { id: 'users', labelKey: 'nav.users', group: 'admin', icon: <IconUsers size={20} />, ownerOnly: true },
];

/** Store icon and name in the header; phones show the icon only. */
const Wordmark = ({ iconOnly = false }: { iconOnly?: boolean }) => {
  const { t } = useTranslation();
  return (
    <Group gap="xs" wrap="nowrap">
      <ThemeIcon size={32} radius="md">
        <IconBuildingStore size={20} />
      </ThemeIcon>
      {!iconOnly && (
        <Text ff={DISPLAY_FONT} fw={600} fz="sm" lineClamp={1}>
          {t('app.title')}
        </Text>
      )}
    </Group>
  );
};

type ShellProps = {
  user: CurrentUser;
  onLoggedOut: () => void;
};

/** Layout: header, side menu (a burger on phones and upright tablets) and the current page. */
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
    .map((item) => ({ id: item.id, icon: item.icon, label: t(item.labelKey), group: t(`nav.groups.${item.group}`) }));

  const openPage = (id: PageId) => {
    setPage(id);
    menu.close();
  };

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 232, breakpoint: 'md', collapsed: { mobile: !menuOpened } }}
      padding={{ base: 'md', sm: 'lg' }}
      styles={{
        main: { background: PAGE_BACKGROUND },
      }}
    >
      <AppShell.Header>
        <Group h="100%" px="md" wrap="nowrap">
          <Burger opened={menuOpened} onClick={menu.toggle} hiddenFrom="md" size="sm" aria-label={t('shell.menu')} />
          <Box hiddenFrom="sm">
            <Wordmark iconOnly />
          </Box>
          <Box visibleFrom="sm">
            <Wordmark />
          </Box>
          <Group ml="auto" gap="xs" wrap="nowrap">
            <LanguageSwitch value={language} onChange={changeLanguage} />
            <UserMenu name={user.name} onChangePassword={passwordModal.open} onLogout={handleLogout} />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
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
          {page === 'pos' && <PosPage key={user.id} userId={user.id} />}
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

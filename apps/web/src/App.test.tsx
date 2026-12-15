import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentUser } from '@crm/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGE_STORAGE_KEY } from './i18n/language';
import { App } from './App';
import { captureRenderError, setTrackedUser } from './errors/errorTracking';
import { changeOwnPassword, getMe, login, logout } from './api/auth';
import { setUnauthorizedHandler } from './api/request';
import { render } from './test/render';
import { notifyError, notifySuccess } from './utils/notify';

vi.mock('./api/auth', () => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  changeOwnPassword: vi.fn(),
}));
vi.mock('./api/request', () => ({ setUnauthorizedHandler: vi.fn(), request: vi.fn() }));
vi.mock('./utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));
vi.mock('./errors/errorTracking', () => ({ captureRenderError: vi.fn(), setTrackedUser: vi.fn() }));

// Which mocked modules throw while rendering; reset before each test.
const broken = vi.hoisted(() => ({ products: false, reports: false, nav: false, login: false }));

const owner: CurrentUser = { id: 1, name: 'Олена Власниця', login: 'olena', role: 'OWNER' };
const EXPIRED = 'Session expired, please sign in again';

const lastUnauthorizedHandler = () => {
  const calls = vi.mocked(setUnauthorizedHandler).mock.calls;
  return calls[calls.length - 1][0];
};

beforeEach(() => {
  vi.mocked(getMe).mockReset().mockResolvedValue(owner);
  vi.mocked(login).mockReset().mockResolvedValue(owner);
  vi.mocked(setUnauthorizedHandler).mockReset();
  vi.mocked(logout).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(changeOwnPassword).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
  vi.mocked(captureRenderError).mockReset();
  vi.mocked(setTrackedUser).mockReset();
  broken.products = false;
  broken.reports = false;
  broken.nav = false;
  broken.login = false;
});

// Pages are tested on their own; here we only check that the menu switches them.
// The till stands in with local state (a search box and a cart), so a remount would be visible.
vi.mock('./pages/PosPage', async () => {
  const { useState } = await import('react');
  return {
    PosPage: () => {
      const [search, setSearch] = useState('');
      const [cart, setCart] = useState<string[]>([]);
      return (
        <div>
          <p>pos page</p>
          <input aria-label="till search" value={search} onChange={(event) => setSearch(event.currentTarget.value)} />
          <button onClick={() => setCart([...cart, `product ${cart.length + 1}`])}>add product</button>
          <ul aria-label="till cart">
            {cart.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      );
    },
  };
});
vi.mock('./pages/ProductsPage', () => ({
  ProductsPage: () => {
    if (broken.products) {
      throw new Error('products crashed');
    }
    return <p>products page</p>;
  },
}));
vi.mock('./pages/ReportsPage', () => ({
  ReportsPage: () => {
    if (broken.reports) {
      throw new Error('reports crashed');
    }
    return <p>reports page</p>;
  },
}));
vi.mock('./components/AppNav', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./components/AppNav')>();
  return {
    AppNav: (props: Parameters<typeof actual.AppNav>[0]) => {
      if (broken.nav) {
        throw new Error('shell crashed');
      }
      return actual.AppNav(props);
    },
  };
});
vi.mock('./pages/LoginPage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./pages/LoginPage')>();
  return {
    LoginPage: (props: Parameters<typeof actual.LoginPage>[0]) => {
      if (broken.login) {
        throw new Error('login crashed');
      }
      return actual.LoginPage(props);
    },
  };
});
vi.mock('./pages/SalesPage', () => ({ SalesPage: () => <p>sales page</p> }));
vi.mock('./pages/ReceiptsPage', () => ({ ReceiptsPage: () => <p>receipts page</p> }));
vi.mock('./pages/StocktakesPage', () => ({ StocktakesPage: () => <p>stocktakes page</p> }));
vi.mock('./pages/SuppliersPage', () => ({ SuppliersPage: () => <p>suppliers page</p> }));
vi.mock('./pages/UsersPage', () => ({ UsersPage: () => <p>users page</p> }));

describe('App', () => {
  it('shows the store name and opens the checkout first', async () => {
    render(<App />);

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Cosmetics store')).toBeInTheDocument();
  });

  it('has a «Sales» tab between «Till» and «Products» that opens the sales page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    const labels = ['Till', 'Sales', 'Products'].map((label) => screen.getByText(label));
    expect(labels[0].compareDocumentPosition(labels[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(labels[1].compareDocumentPosition(labels[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(screen.getByText('Sales'));
    expect(screen.getByText('sales page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('switches pages from the menu', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Products'));
    expect(screen.getByText('products page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Receipts'));
    expect(screen.getByText('receipts page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Stocktakes'));
    expect(screen.getByText('stocktakes page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Suppliers'));
    expect(screen.getByText('suppliers page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Reports'));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('shows the loading overlay and no login page or shell while getMe is pending', () => {
    vi.mocked(getMe).mockReturnValue(new Promise(() => {}));
    render(<App />);

    expect(screen.queryByLabelText('Login')).not.toBeInTheDocument();
    expect(screen.queryByText('Till')).not.toBeInTheDocument();
    expect(document.querySelector('.mantine-LoadingOverlay-root')).toBeInTheDocument();
  });

  it('shows the shell with «Till» and the user name in the header when getMe succeeds', async () => {
    render(<App />);

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Till')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(screen.queryByLabelText('Login')).not.toBeInTheDocument();
  });

  it('shows the login page without the expired alert when getMe returns 401', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    expect(await screen.findByLabelText('Login')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('after a successful login shows «Till» and the user name', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Till')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('the registered unauthorized handler swaps the shell for the login page with the expired alert', async () => {
    render(<App />);
    await screen.findByText('pos page');

    act(() => lastUnauthorizedHandler()());

    expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
    expect(screen.getByLabelText('Login')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('logging in again after expiry shows the shell without the alert', async () => {
    render(<App />);
    await screen.findByText('pos page');
    act(() => lastUnauthorizedHandler()());

    await userEvent.type(await screen.findByLabelText('Login'), 'olena');
    await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
  });

  it('the header user menu has «Change password» and «Log out»', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));

    expect(await screen.findByRole('menuitem', { name: /Change password/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Log out/ })).toBeInTheDocument();
  });

  it('«Log out» calls logout and shows the plain login page without the alert or notifications', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));

    expect(await screen.findByLabelText('Login')).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('«Log out» still shows the plain login page when logout rejects with 401', async () => {
    vi.mocked(logout).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));

    expect(await screen.findByLabelText('Login')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('«Change password» opens a modal with the form', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Change password/ }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Current password')).toBeInTheDocument();
    expect(screen.getByLabelText('New password')).toBeInTheDocument();
    expect(screen.getByLabelText('Repeat new password')).toBeInTheDocument();
  });

  it('submitting calls changeOwnPassword, notifies success and closes the modal', async () => {
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Change password/ }));

    await userEvent.type(await screen.findByLabelText('Current password'), 'old-pass-1');
    await userEvent.type(screen.getByLabelText('New password'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(changeOwnPassword).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: 'new-pass-123' });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Password changed'));
    await vi.waitFor(() => expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument());
  });

  it('an OWNER sees «Users» in the nav and it opens the users page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Users'));

    expect(screen.getByText('users page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('a SELLER has no «Users» nav item', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(screen.getByText('Till')).toBeInTheDocument();
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
  });

  it('a rejected change notifies the error and keeps the modal open', async () => {
    const error = new Error('Невірний поточний пароль');
    vi.mocked(changeOwnPassword).mockRejectedValue(error);
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Change password/ }));

    await userEvent.type(await screen.findByLabelText('Current password'), 'wrong-pass');
    await userEvent.type(screen.getByLabelText('New password'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Current password')).toBeInTheDocument();
  });

  const navLabels = () =>
    Array.from(document.querySelectorAll('.mantine-NavLink-label')).map((node) => node.textContent);

  it('a SELLER nav is exactly «Till», «Sales», «Products», «Suppliers», «Reports»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(navLabels()).toEqual(['Till', 'Sales', 'Products', 'Suppliers', 'Reports']);
    expect(screen.queryByText('Receipts')).not.toBeInTheDocument();
    expect(screen.queryByText('Stocktakes')).not.toBeInTheDocument();
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
  });

  it('a SELLER can open «Suppliers»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Suppliers'));

    expect(screen.getByText('suppliers page')).toBeInTheDocument();
  });

  it('an OWNER nav has all eight items', async () => {
    render(<App />);
    await screen.findByText('pos page');

    expect(navLabels()).toEqual([
      'Till',
      'Sales',
      'Products',
      'Receipts',
      'Stocktakes',
      'Suppliers',
      'Reports',
      'Users',
    ]);
  });
  describe('error screens', () => {
    beforeEach(() => {
      // React logs every error caught by a boundary.
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    const openBrokenProducts = async () => {
      broken.products = true;
      render(<App />);
      await screen.findByText('pos page');
      await userEvent.click(screen.getByText('Products'));
    };

    it('a section that throws shows the fallback while the menu still works', async () => {
      await openBrokenProducts();

      expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
      expect(screen.getByText('We already know about it.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument();
      expect(screen.getByText('Till')).toBeInTheDocument();
      expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('the error reaches error tracking with the section tag', async () => {
      await openBrokenProducts();
      await screen.findByText('Something went wrong');

      expect(captureRenderError).toHaveBeenCalledTimes(1);
      const [error, section] = vi.mocked(captureRenderError).mock.calls[0];
      expect((error as Error).message).toBe('products crashed');
      expect(section).toBe('products');
    });

    it('«Reopen» renders the section again', async () => {
      await openBrokenProducts();
      await screen.findByText('Something went wrong');

      broken.products = false;
      await userEvent.click(screen.getByRole('button', { name: 'Reopen' }));

      expect(await screen.findByText('products page')).toBeInTheDocument();
      expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    });

    it('switching the section clears the fallback', async () => {
      await openBrokenProducts();
      await screen.findByText('Something went wrong');

      await userEvent.click(screen.getByText('Till'));

      expect(await screen.findByText('pos page')).toBeInTheDocument();
      expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
    });

    it('a different section reports its own tag', async () => {
      broken.reports = true;
      render(<App />);
      await screen.findByText('pos page');

      await userEvent.click(screen.getByText('Reports'));
      await screen.findByText('Something went wrong');

      expect(vi.mocked(captureRenderError).mock.calls[0][1]).toBe('reports');
    });

    it('an error in the shell shows the root fallback with «Reload page» that reloads the page', async () => {
      const reload = vi.fn();
      vi.stubGlobal('location', { ...window.location, reload });
      broken.nav = true;
      render(<App />);

      expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
      expect(screen.getByText('We already know about it.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reopen' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Reload page' }));

      expect(reload).toHaveBeenCalledTimes(1);
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('an error on the login screen shows the root fallback', async () => {
      vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
      broken.login = true;
      render(<App />);

      expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Reopen' })).not.toBeInTheDocument();
    });
  });

  describe('tracked user', () => {
    it('sets the user (id and role) when the page opens already logged in', async () => {
      render(<App />);
      await screen.findByText('pos page');

      expect(setTrackedUser).toHaveBeenLastCalledWith(expect.objectContaining({ id: 1, role: 'OWNER' }));
    });

    it('sets the user after login', async () => {
      vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
      render(<App />);

      await userEvent.type(await screen.findByLabelText('Login'), 'olena');
      await userEvent.type(screen.getByLabelText('Password'), 'secret-123');
      await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      await screen.findByText('pos page');

      expect(setTrackedUser).toHaveBeenLastCalledWith(expect.objectContaining({ id: 1, role: 'OWNER' }));
    });

    it('clears the user after logout', async () => {
      render(<App />);
      await screen.findByText('pos page');

      await userEvent.click(screen.getByText('Олена Власниця'));
      await userEvent.click(await screen.findByRole('menuitem', { name: /Log out/ }));
      await screen.findByLabelText('Login');

      expect(setTrackedUser).toHaveBeenLastCalledWith(null);
    });
  });

  describe('language', () => {
    const switchTo = async (label: 'EN' | 'УКР') => {
      await userEvent.click(screen.getByText(label));
    };

    it('AC-3: switching to Ukrainian in the header changes the menu and keeps the cart and the search text', async () => {
      render(<App />);
      await screen.findByText('pos page');
      await userEvent.type(screen.getByLabelText('till search'), 'balm');
      await userEvent.click(screen.getByRole('button', { name: 'add product' }));
      await userEvent.click(screen.getByRole('button', { name: 'add product' }));
      expect(screen.getByText('Till')).toBeInTheDocument();

      await switchTo('УКР');

      expect(navLabels()).toEqual([
        'Каса',
        'Продажі',
        'Товари',
        'Прихід',
        'Ревізія',
        'Постачальники',
        'Звіти',
        'Користувачі',
      ]);
      expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
      expect(screen.getByLabelText('till search')).toHaveValue('balm');
      const items = within(screen.getByRole('list', { name: 'till cart' })).getAllByRole('listitem');
      expect(items.map((item) => item.textContent)).toEqual(['product 1', 'product 2']);
      expect(getMe).toHaveBeenCalledTimes(1);
    });

    it('AC-3: switching back to English keeps the state too', async () => {
      render(<App />);
      await screen.findByText('pos page');
      await userEvent.type(screen.getByLabelText('till search'), 'balm');
      await switchTo('УКР');
      await switchTo('EN');

      expect(navLabels()[0]).toBe('Till');
      expect(screen.getByLabelText('till search')).toHaveValue('balm');
    });

    it('AC-3: the header texts and the burger label follow the language', async () => {
      render(<App />);
      await screen.findByText('pos page');
      // By label: the burger is hidden at jsdom's 1024 px, so it has no accessible role.
      expect(screen.getByLabelText('Menu')).toBeInTheDocument();

      await switchTo('УКР');

      expect(screen.getByLabelText('Меню')).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('uk');
      expect(document.title).toBe('Магазин косметики');
      await userEvent.click(screen.getByText('Олена Власниця'));
      expect(await screen.findByRole('menuitem', { name: /Змінити пароль/ })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /Вийти/ })).toBeInTheDocument();
    });

    it('AC-3: the change-password modal is Ukrainian after the switch and keeps the typed text', async () => {
      render(<App />);
      await screen.findByText('pos page');
      await userEvent.click(screen.getByText('Олена Власниця'));
      await userEvent.click(await screen.findByRole('menuitem', { name: /Change password/ }));
      await userEvent.type(await screen.findByLabelText('Current password'), 'old-pass-1');

      await switchTo('УКР');

      expect(screen.getByLabelText('Поточний пароль')).toHaveValue('old-pass-1');
      expect(screen.getByRole('button', { name: 'Зберегти' })).toBeInTheDocument();
    });

    it('AC-3: a section crash fallback and the notification text are Ukrainian when the language is Ukrainian', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      broken.products = true;
      render(<App />, { language: 'uk' });
      await screen.findByText('pos page');
      await userEvent.click(screen.getByText('Товари'));

      expect(await screen.findByText('Щось пішло не так')).toBeInTheDocument();
      expect(screen.getByText('Ми вже знаємо про це.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Відкрити знову' })).toBeInTheDocument();
    });

    it('AC-3: the root fallback button is Ukrainian when the language is Ukrainian', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      broken.nav = true;
      render(<App />, { language: 'uk' });

      expect(await screen.findByRole('button', { name: 'Оновити сторінку' })).toBeInTheDocument();
    });

    it('AC-3: the success notification after a password change is Ukrainian when the language is Ukrainian', async () => {
      render(<App />, { language: 'uk' });
      await screen.findByText('pos page');
      await userEvent.click(screen.getByText('Олена Власниця'));
      await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));
      await userEvent.type(await screen.findByLabelText('Поточний пароль'), 'old-pass-1');
      await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
      await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-123');
      await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

      await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Пароль змінено'));
    });

    it('AC-4: the language switch is in the header, outside the navigation, left of the user menu', async () => {
      render(<App />);
      await screen.findByText('pos page');

      const header = screen.getByRole('banner');
      const radioEn = within(header).getByRole('radio', { name: 'EN' });
      const radioUk = within(header).getByRole('radio', { name: 'УКР' });
      expect(radioEn).toBeChecked();
      expect(radioUk).not.toBeChecked();
      const navbar = document.querySelector('.mantine-AppShell-navbar') as HTMLElement;
      expect(within(navbar).queryByText('УКР')).not.toBeInTheDocument();
      expect(within(navbar).queryByText('EN')).not.toBeInTheDocument();
      const userButton = within(header).getByRole('button', { name: /Олена Власниця/ });
      expect(radioUk.compareDocumentPosition(userButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('AC-4: the switch is in the header for a seller too', async () => {
      vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
      render(<App />);
      await screen.findByText('pos page');

      expect(within(screen.getByRole('banner')).getByRole('radio', { name: 'УКР' })).toBeInTheDocument();
    });

    it('the login page shows the switch as well, and a switch there is kept after signing in', async () => {
      vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
      render(<App />);
      await userEvent.click(await screen.findByText('УКР'));

      await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
      await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
      await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
      await screen.findByText('pos page');

      expect(navLabels()[0]).toBe('Каса');
      expect(within(screen.getByRole('banner')).getByRole('radio', { name: 'УКР' })).toBeChecked();
    });

    it('AC-5: a stored Ukrainian choice survives logout and the next login', async () => {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, 'uk');
      render(<App />, { language: 'uk' });
      await screen.findByText('pos page');
      expect(navLabels()[0]).toBe('Каса');

      await userEvent.click(screen.getByText('Олена Власниця'));
      await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

      expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
      expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('uk');

      vi.mocked(login).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
      await userEvent.type(screen.getByLabelText('Логін'), 'ira');
      await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
      await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
      await screen.findByText('pos page');

      expect(navLabels()).toEqual(['Каса', 'Продажі', 'Товари', 'Постачальники', 'Звіти']);
      expect(document.documentElement.lang).toBe('uk');
      expect(within(screen.getByRole('banner')).getByRole('radio', { name: 'УКР' })).toBeChecked();
      expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('uk');
    });

    it('AC-5: the expired-session alert is Ukrainian when the language is Ukrainian', async () => {
      render(<App />, { language: 'uk' });
      await screen.findByText('pos page');
      act(() => lastUnauthorizedHandler()());

      expect(await screen.findByText('Сесія закінчилась, увійдіть знову')).toBeInTheDocument();
    });
  });
});

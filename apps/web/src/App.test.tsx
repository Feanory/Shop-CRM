import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentUser } from '@crm/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
const EXPIRED = 'Сесія закінчилась, увійдіть знову';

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
vi.mock('./pages/PosPage', () => ({ PosPage: () => <p>pos page</p> }));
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
    expect(screen.getByText('Магазин косметики')).toBeInTheDocument();
  });

  it('AC-1: has a «Продажі» tab between «Каса» and «Товари» that opens the sales page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    const labels = ['Каса', 'Продажі', 'Товари'].map((label) => screen.getByText(label));
    expect(labels[0].compareDocumentPosition(labels[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(labels[1].compareDocumentPosition(labels[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await userEvent.click(screen.getByText('Продажі'));
    expect(screen.getByText('sales page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('switches pages from the menu', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Товари'));
    expect(screen.getByText('products page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Прихід'));
    expect(screen.getByText('receipts page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Ревізія'));
    expect(screen.getByText('stocktakes page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Постачальники'));
    expect(screen.getByText('suppliers page')).toBeInTheDocument();

    await userEvent.click(screen.getByText('Звіти'));
    expect(screen.getByText('reports page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-1: shows the loading overlay and no login page or shell while getMe is pending', () => {
    vi.mocked(getMe).mockReturnValue(new Promise(() => {}));
    render(<App />);

    expect(screen.queryByLabelText('Логін')).not.toBeInTheDocument();
    expect(screen.queryByText('Каса')).not.toBeInTheDocument();
    expect(document.querySelector('.mantine-LoadingOverlay-root')).toBeInTheDocument();
  });

  it('AC-1: shows the shell with «Каса» and the user name in the header when getMe succeeds', async () => {
    render(<App />);

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(screen.queryByLabelText('Логін')).not.toBeInTheDocument();
  });

  it('AC-1: shows the login page without the expired alert when getMe returns 401', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-1: after a successful login shows «Каса» and the user name', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);

    await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
    expect(login).toHaveBeenCalledWith({ login: 'olena', password: 'secret-123' });
  });

  it('AC-6: the registered unauthorized handler swaps the shell for the login page with the expired alert', async () => {
    render(<App />);
    await screen.findByText('pos page');

    act(() => lastUnauthorizedHandler()());

    expect(await screen.findByText(EXPIRED)).toBeInTheDocument();
    expect(screen.getByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-6: logging in again after expiry shows the shell without the alert', async () => {
    render(<App />);
    await screen.findByText('pos page');
    act(() => lastUnauthorizedHandler()());

    await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
    await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));

    expect(await screen.findByText('pos page')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
  });

  it('AC-5: the header user menu has «Змінити пароль» and «Вийти»', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));

    expect(await screen.findByRole('menuitem', { name: /Змінити пароль/ })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Вийти/ })).toBeInTheDocument();
  });

  it('AC-5: «Вийти» calls logout and shows the plain login page without the alert or notifications', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(logout).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('AC-5: «Вийти» still shows the plain login page when logout rejects with 401', async () => {
    vi.mocked(logout).mockRejectedValue(new Error('Потрібен вхід'));
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));

    expect(await screen.findByLabelText('Логін')).toBeInTheDocument();
    expect(screen.queryByText(EXPIRED)).not.toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
    expect(notifySuccess).not.toHaveBeenCalled();
  });

  it('AC-29: «Змінити пароль» opens a modal with the form', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Новий пароль')).toBeInTheDocument();
    expect(screen.getByLabelText('Повторіть новий пароль')).toBeInTheDocument();
  });

  it('AC-29: submitting calls changeOwnPassword, notifies success and closes the modal', async () => {
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    await userEvent.type(await screen.findByLabelText('Поточний пароль'), 'old-pass-1');
    await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    expect(changeOwnPassword).toHaveBeenCalledWith({ currentPassword: 'old-pass-1', newPassword: 'new-pass-123' });
    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Пароль змінено'));
    await vi.waitFor(() => expect(screen.queryByLabelText('Поточний пароль')).not.toBeInTheDocument());
  });

  it('AC-10: an OWNER sees «Користувачі» in the nav and it opens the users page', async () => {
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Користувачі'));

    expect(screen.getByText('users page')).toBeInTheDocument();
    expect(screen.queryByText('pos page')).not.toBeInTheDocument();
  });

  it('AC-21: a SELLER has no «Користувачі» nav item', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(screen.getByText('Каса')).toBeInTheDocument();
    expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
  });

  it('AC-29: a rejected change notifies the error and keeps the modal open', async () => {
    const error = new Error('Невірний поточний пароль');
    vi.mocked(changeOwnPassword).mockRejectedValue(error);
    render(<App />);
    await screen.findByText('pos page');
    await userEvent.click(screen.getByText('Олена Власниця'));
    await userEvent.click(await screen.findByRole('menuitem', { name: /Змінити пароль/ }));

    await userEvent.type(await screen.findByLabelText('Поточний пароль'), 'wrong-pass');
    await userEvent.type(screen.getByLabelText('Новий пароль'), 'new-pass-123');
    await userEvent.type(screen.getByLabelText('Повторіть новий пароль'), 'new-pass-123');
    await userEvent.click(screen.getByRole('button', { name: 'Зберегти' }));

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalledWith(error));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Поточний пароль')).toBeInTheDocument();
  });

  const navLabels = () =>
    Array.from(document.querySelectorAll('.mantine-NavLink-label')).map((node) => node.textContent);

  it('AC-10: a SELLER nav is exactly «Каса», «Продажі», «Товари», «Постачальники», «Звіти»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    expect(navLabels()).toEqual(['Каса', 'Продажі', 'Товари', 'Постачальники', 'Звіти']);
    expect(screen.queryByText('Прихід')).not.toBeInTheDocument();
    expect(screen.queryByText('Ревізія')).not.toBeInTheDocument();
    expect(screen.queryByText('Користувачі')).not.toBeInTheDocument();
  });

  it('AC-10: a SELLER can open «Постачальники»', async () => {
    vi.mocked(getMe).mockResolvedValue({ id: 2, name: 'Іра Продавець', login: 'ira', role: 'SELLER' });
    render(<App />);
    await screen.findByText('pos page');

    await userEvent.click(screen.getByText('Постачальники'));

    expect(screen.getByText('suppliers page')).toBeInTheDocument();
  });

  it('AC-10: an OWNER nav has all eight items', async () => {
    render(<App />);
    await screen.findByText('pos page');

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
      await userEvent.click(screen.getByText('Товари'));
    };

    it('AC-8: a section that throws shows the fallback while the menu still works', async () => {
      await openBrokenProducts();

      expect(await screen.findByText('Щось пішло не так')).toBeInTheDocument();
      expect(screen.getByText('Ми вже знаємо про це.')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Відкрити знову' })).toBeInTheDocument();
      expect(screen.getByText('Каса')).toBeInTheDocument();
      expect(screen.getByText('Олена Власниця')).toBeInTheDocument();
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('AC-8: the error reaches error tracking with the section tag', async () => {
      await openBrokenProducts();
      await screen.findByText('Щось пішло не так');

      expect(captureRenderError).toHaveBeenCalledTimes(1);
      const [error, section] = vi.mocked(captureRenderError).mock.calls[0];
      expect((error as Error).message).toBe('products crashed');
      expect(section).toBe('products');
    });

    it('AC-8: «Відкрити знову» renders the section again', async () => {
      await openBrokenProducts();
      await screen.findByText('Щось пішло не так');

      broken.products = false;
      await userEvent.click(screen.getByRole('button', { name: 'Відкрити знову' }));

      expect(await screen.findByText('products page')).toBeInTheDocument();
      expect(screen.queryByText('Щось пішло не так')).not.toBeInTheDocument();
    });

    it('AC-8: switching the section clears the fallback', async () => {
      await openBrokenProducts();
      await screen.findByText('Щось пішло не так');

      await userEvent.click(screen.getByText('Каса'));

      expect(await screen.findByText('pos page')).toBeInTheDocument();
      expect(screen.queryByText('Щось пішло не так')).not.toBeInTheDocument();
    });

    it('AC-8: a different section reports its own tag', async () => {
      broken.reports = true;
      render(<App />);
      await screen.findByText('pos page');

      await userEvent.click(screen.getByText('Звіти'));
      await screen.findByText('Щось пішло не так');

      expect(vi.mocked(captureRenderError).mock.calls[0][1]).toBe('reports');
    });

    it('AC-8a: an error in the shell shows the root fallback with «Оновити сторінку» that reloads the page', async () => {
      const reload = vi.fn();
      vi.stubGlobal('location', { ...window.location, reload });
      broken.nav = true;
      render(<App />);

      expect(await screen.findByText('Щось пішло не так')).toBeInTheDocument();
      expect(screen.getByText('Ми вже знаємо про це.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Відкрити знову' })).not.toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Оновити сторінку' }));

      expect(reload).toHaveBeenCalledTimes(1);
      expect(notifyError).not.toHaveBeenCalled();
    });

    it('AC-8a: an error on the login screen shows the root fallback', async () => {
      vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
      broken.login = true;
      render(<App />);

      expect(await screen.findByText('Щось пішло не так')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Оновити сторінку' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Відкрити знову' })).not.toBeInTheDocument();
    });
  });

  describe('tracked user', () => {
    it('AC-19: sets the user (id and role) when the page opens already logged in', async () => {
      render(<App />);
      await screen.findByText('pos page');

      expect(setTrackedUser).toHaveBeenLastCalledWith(expect.objectContaining({ id: 1, role: 'OWNER' }));
    });

    it('AC-19: sets the user after login', async () => {
      vi.mocked(getMe).mockRejectedValue(new Error('Потрібен вхід'));
      render(<App />);

      await userEvent.type(await screen.findByLabelText('Логін'), 'olena');
      await userEvent.type(screen.getByLabelText('Пароль'), 'secret-123');
      await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
      await screen.findByText('pos page');

      expect(setTrackedUser).toHaveBeenLastCalledWith(expect.objectContaining({ id: 1, role: 'OWNER' }));
    });

    it('AC-19: clears the user after logout', async () => {
      render(<App />);
      await screen.findByText('pos page');

      await userEvent.click(screen.getByText('Олена Власниця'));
      await userEvent.click(await screen.findByRole('menuitem', { name: /Вийти/ }));
      await screen.findByLabelText('Логін');

      expect(setTrackedUser).toHaveBeenLastCalledWith(null);
    });
  });
});

import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CurrentUser } from '@crm/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { getMe, login } from './api/auth';
import { setUnauthorizedHandler } from './api/request';
import { render } from './test/render';

vi.mock('./api/auth', () => ({
  getMe: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  changeOwnPassword: vi.fn(),
}));
vi.mock('./api/request', () => ({ setUnauthorizedHandler: vi.fn(), request: vi.fn() }));
vi.mock('./utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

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
});

// Pages are tested on their own; here we only check that the menu switches them.
vi.mock('./pages/PosPage', () => ({ PosPage: () => <p>pos page</p> }));
vi.mock('./pages/ProductsPage', () => ({ ProductsPage: () => <p>products page</p> }));
vi.mock('./pages/ReportsPage', () => ({ ReportsPage: () => <p>reports page</p> }));
vi.mock('./pages/SalesPage', () => ({ SalesPage: () => <p>sales page</p> }));
vi.mock('./pages/ReceiptsPage', () => ({ ReceiptsPage: () => <p>receipts page</p> }));
vi.mock('./pages/StocktakesPage', () => ({ StocktakesPage: () => <p>stocktakes page</p> }));
vi.mock('./pages/SuppliersPage', () => ({ SuppliersPage: () => <p>suppliers page</p> }));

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
});

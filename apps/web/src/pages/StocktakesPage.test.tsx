import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getProductFilterOptions, getProducts } from '../api/products';
import {
  createStocktake,
  deleteStocktake,
  getStocktake,
  getStocktakes,
  postStocktake,
  removeStocktakeLine,
  scanStocktake,
  setStocktakeCount,
} from '../api/stocktakes';
import { makeProduct, makeStocktake, makeStocktakeItem, makeStocktakeSummary } from '../test/fixtures';
import { render } from '../test/render';
import { formatDateTime } from '../utils/date';
import { notifyError, notifySuccess } from '../utils/notify';
import { StocktakesPage } from './StocktakesPage';

vi.mock('../api/products', () => ({ getProductFilterOptions: vi.fn(), getProducts: vi.fn() }));
vi.mock('../api/stocktakes', () => ({
  createStocktake: vi.fn(),
  deleteStocktake: vi.fn(),
  getStocktake: vi.fn(),
  getStocktakes: vi.fn(),
  postStocktake: vi.fn(),
  removeStocktakeLine: vi.fn(),
  scanStocktake: vi.fn(),
  setStocktakeCount: vi.fn(),
}));
vi.mock('../utils/notify', () => ({ notifyError: vi.fn(), notifySuccess: vi.fn() }));

const soap = makeProduct({ id: 1, name: 'Мило', stock: 9 });
const cream = makeProduct({ id: 2, name: 'Крем', stock: 2 });
const soapLine = makeStocktakeItem({ productId: 1, counted: null, expected: 9, product: soap });
const creamLine = makeStocktakeItem({ productId: 2, counted: null, expected: 2, product: cream });
const started = makeStocktake({ id: 7, items: [soapLine, creamLine] });
/** After counting: 7 soaps of 9, cream not counted. */
const counted = makeStocktake({ id: 7, items: [{ ...soapLine, counted: 7 }, creamLine] });
const posted = makeStocktake({
  ...counted,
  status: 'POSTED',
  postedAt: '2026-11-19T12:00:00.000Z',
  items: [
    { ...soapLine, counted: 7, unitCost: '30.00' },
    { ...creamLine, counted: 0, unitCost: '30.00' },
  ],
});

const page = <T,>(items: T[]) => ({ items, total: items.length, page: 1, pageSize: 50 });

beforeEach(() => {
  vi.mocked(getStocktakes).mockReset().mockResolvedValue(page([]));
  vi.mocked(getStocktake).mockReset().mockResolvedValue(counted);
  vi.mocked(createStocktake).mockReset().mockResolvedValue(started);
  vi.mocked(scanStocktake)
    .mockReset()
    .mockResolvedValue({ item: { ...soapLine, counted: 1 }, addedOutsideScope: false });
  vi.mocked(setStocktakeCount)
    .mockReset()
    .mockResolvedValue({ item: { ...soapLine, counted: 7 }, addedOutsideScope: false });
  vi.mocked(removeStocktakeLine).mockReset().mockResolvedValue({ deleted: true });
  vi.mocked(postStocktake).mockReset().mockResolvedValue(posted);
  vi.mocked(deleteStocktake).mockReset().mockResolvedValue({ deleted: true });
  vi.mocked(getProductFilterOptions).mockReset().mockResolvedValue({ brands: [], categories: [] });
  vi.mocked(getProducts)
    .mockReset()
    .mockResolvedValue(page([soap]));
  vi.mocked(notifyError).mockReset();
  vi.mocked(notifySuccess).mockReset();
});

const scan = (barcode: string) => userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), `${barcode}{Enter}`);

const startWholeStore = async () => {
  render(<StocktakesPage />);
  await screen.findByText('No stocktakes yet');
  await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Start a stocktake' }));
  await screen.findByText('Stocktake #7');
};

describe('StocktakesPage', () => {
  it('offers to continue a stocktake in progress instead of starting a new one', async () => {
    vi.mocked(getStocktakes).mockResolvedValue(page([makeStocktakeSummary({ id: 7 })]));
    render(<StocktakesPage />);

    expect(await screen.findByText('Stocktake #7 is still in progress')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start a stocktake' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(getStocktake).toHaveBeenCalledWith(7);
    expect(await screen.findByText('Stocktake #7')).toBeInTheDocument();
  });

  it('starts a stocktake and counts by scanning, without showing the expected stock', async () => {
    await startWholeStore();

    expect(createStocktake).toHaveBeenCalledWith({ scope: 'ALL', scopeValue: null, note: null });
    expect(notifySuccess).toHaveBeenCalledWith('Stocktake #7 started');

    await scan('4820000000001');

    expect(scanStocktake).toHaveBeenCalledWith(7, '4820000000001');
    expect(await screen.findByText('1 шт')).toBeInTheDocument();
    expect(screen.getByLabelText('Пораховано: Мило')).toHaveValue('1');
    // Blind count: 9 (the expected stock of the soap) is nowhere on the screen.
    expect(screen.queryByText('9')).not.toBeInTheDocument();
  });

  it('tells when a scanned product was not in the list', async () => {
    vi.mocked(scanStocktake).mockResolvedValue({
      item: makeStocktakeItem({ productId: 5, counted: 1, product: makeProduct({ id: 5, name: 'Гель' }) }),
      addedOutsideScope: true,
    });
    await startWholeStore();

    await scan('111');

    await vi.waitFor(() =>
      expect(notifySuccess).toHaveBeenCalledWith('“Гель” was not on the stocktake list: the product is added'),
    );
    expect(screen.getByLabelText('Пораховано: Гель')).toHaveValue('1');
  });

  it('shows an unknown barcode as an error', async () => {
    vi.mocked(scanStocktake).mockRejectedValue(new Error('Товар зі штрихкодом 000 не знайдено'));
    await startWholeStore();

    await scan('000');

    await vi.waitFor(() => expect(notifyError).toHaveBeenCalled());
  });

  it('reviews the differences and posts, writing off what was not counted', async () => {
    await startWholeStore();
    await userEvent.type(screen.getByLabelText('Пораховано: Мило'), '7{Enter}');
    expect(setStocktakeCount).toHaveBeenCalledWith(7, 1, 7);

    await userEvent.click(screen.getByRole('button', { name: 'Next: review' }));

    expect(await screen.findByText('Check the differences')).toBeInTheDocument();
    expect(getStocktake).toHaveBeenCalledWith(7);
    expect(screen.getByText('−2')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Post the stocktake' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Не пораховано товарів: 1')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByLabelText('Їх немає в магазині: поставити залишок 0'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Провести' }));

    expect(postStocktake).toHaveBeenCalledWith(7, 'ZERO');
    expect(await screen.findByText('Stocktake posted')).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalledWith('Stocktake #7 posted, stock updated');
    expect(screen.queryByRole('button', { name: 'Post the stocktake' })).not.toBeInTheDocument();
  });

  it('deletes a stocktake after confirmation', async () => {
    await startWholeStore();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const question = await screen.findByText(/Everything you counted will be lost/);
    const dialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await vi.waitFor(() => expect(deleteStocktake).toHaveBeenCalledWith(7));
    expect(notifySuccess).toHaveBeenCalledWith('Stocktake deleted');
    expect(await screen.findByText('No stocktakes yet')).toBeInTheDocument();
  });

  it('removes a line', async () => {
    await startWholeStore();

    await userEvent.click(screen.getByRole('button', { name: 'Прибрати: Крем' }));

    expect(removeStocktakeLine).toHaveBeenCalledWith(7, 2);
    await vi.waitFor(() => expect(screen.queryByText('Крем')).not.toBeInTheDocument());
  });

  it('shows the list texts in English', async () => {
    vi.mocked(getStocktakes).mockResolvedValue(page([makeStocktakeSummary({ id: 7, countedCount: 4, itemCount: 10 })]));
    render(<StocktakesPage />);

    expect(await screen.findByRole('heading', { name: 'Stocktakes' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('All stocktakes')).toHaveAttribute('aria-label', 'Status');
    expect(screen.getByText('Brand: Lavanda. Counted 4 of 10 items.')).toBeInTheDocument();
  });

  it('opens the start form in a modal titled in English', async () => {
    render(<StocktakesPage />);
    await screen.findByText('No stocktakes yet');

    await userEvent.click(screen.getByRole('button', { name: 'Start a stocktake' }));

    expect(await screen.findByText('New stocktake')).toBeInTheDocument();
  });

  it('shows the steps and the back button of an opened stocktake in English', async () => {
    await startWholeStore();

    expect(screen.getByRole('button', { name: 'Back to the list' })).toBeInTheDocument();
    expect(screen.getByText('in progress')).toBeInTheDocument();
    expect(screen.getByText('Brand: Lavanda')).toBeInTheDocument();
    for (const text of ['Count', 'Scan products', 'Review', 'Differences', 'Done', 'Stock updated']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }

    await userEvent.click(screen.getByRole('button', { name: 'Next: review' }));

    expect(await screen.findByText('Check the differences')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Products with less stock than in the system (shortage) are red, with more (surplus) green. If something looks odd, go back to counting and count that product again.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to counting' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Post the stocktake' })).toBeInTheDocument();
  });

  it('shows the done alert with the posted date in English', async () => {
    vi.mocked(getStocktake).mockResolvedValue(posted);
    vi.mocked(getStocktakes).mockResolvedValue(page([makeStocktakeSummary({ id: 7, status: 'POSTED' })]));
    render(<StocktakesPage />);
    await userEvent.click(await screen.findByText('Brand: Lavanda'));

    expect(await screen.findByText('Stocktake posted')).toBeInTheDocument();
    expect(
      screen.getByText(
        `${formatDateTime('2026-11-19T12:00:00.000Z', 'en')}. Stock in the system is updated, the differences are recorded in the stock movements.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('posted')).toBeInTheDocument();
  });

  it('names the deleting question in English', async () => {
    await startWholeStore();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Delete the stocktake?')).toBeInTheDocument();
    expect(
      screen.getByText('Everything you counted will be lost. Stock in the system will not change.'),
    ).toBeInTheDocument();
  });

  it('renders the list in Ukrainian', async () => {
    vi.mocked(getStocktakes).mockResolvedValue(page([makeStocktakeSummary({ id: 7, countedCount: 4, itemCount: 10 })]));
    render(<StocktakesPage />, { language: 'uk' });

    expect(await screen.findByRole('heading', { name: 'Ревізія' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Усі ревізії')).toHaveAttribute('aria-label', 'Статус');
    expect(screen.getByText('Ревізія №7 ще триває')).toBeInTheDocument();
    expect(screen.getByText('Бренд: Lavanda. Пораховано 4 з 10 позицій.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Продовжити' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Почати ревізію' })).toBeInTheDocument();
  });

  it('renders an opened stocktake in Ukrainian and toasts in Ukrainian', async () => {
    render(<StocktakesPage />, { language: 'uk' });
    await screen.findByText('Ревізій ще не було');
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Як це працює')).toBeInTheDocument();
    expect(screen.getByText('Нова ревізія')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Почати ревізію' }));

    expect(await screen.findByText('Ревізія №7')).toBeInTheDocument();
    expect(notifySuccess).toHaveBeenCalledWith('Ревізію №7 розпочато');
    expect(screen.getByRole('button', { name: 'До списку' })).toBeInTheDocument();
    expect(screen.getByText('триває')).toBeInTheDocument();
    expect(screen.getByText('Бренд: Lavanda')).toBeInTheDocument();
    for (const text of ['Підрахунок', 'Скануйте товари', 'Перевірка', 'Розбіжності', 'Готово', 'Залишки оновлено']) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Видалити' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Далі: перевірка' }));

    expect(await screen.findByText('Перевірте розбіжності')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Червоним позначено товари, яких менше, ніж у програмі (недостача), зеленим ті, яких більше (надлишок). Якщо щось виглядає дивно, поверніться до підрахунку і перерахуйте цей товар.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Назад до підрахунку' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Провести ревізію' })).toBeInTheDocument();
  });

  it('renders a posted stocktake and the delete question in Ukrainian', async () => {
    vi.mocked(getStocktake).mockResolvedValue(posted);
    vi.mocked(getStocktakes).mockResolvedValue(page([makeStocktakeSummary({ id: 7, status: 'POSTED' })]));
    render(<StocktakesPage />, { language: 'uk' });
    await userEvent.click(await screen.findByText('Бренд: Lavanda'));

    expect(await screen.findByText('Ревізію проведено')).toBeInTheDocument();
    expect(
      screen.getByText(
        `${formatDateTime('2026-11-19T12:00:00.000Z', 'uk')}. Залишки в програмі оновлено, розбіжності записано в журнал руху товарів.`,
      ),
    ).toBeInTheDocument();
  });

  it('asks to confirm the deletion in Ukrainian and toasts in Ukrainian', async () => {
    render(<StocktakesPage />, { language: 'uk' });
    await screen.findByText('Ревізій ще не було');
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Почати ревізію' }));
    await screen.findByText('Ревізія №7');

    await userEvent.click(screen.getByRole('button', { name: 'Видалити' }));
    expect(await screen.findByText('Видалити ревізію?')).toBeInTheDocument();
    const question = screen.getByText('Усе, що ви порахували, буде втрачено. Залишки в програмі не зміняться.');
    const dialog = question.closest('[role="dialog"]') as HTMLElement;
    await userEvent.click(within(dialog).getByRole('button', { name: 'Видалити' }));

    await vi.waitFor(() => expect(deleteStocktake).toHaveBeenCalledWith(7));
    expect(notifySuccess).toHaveBeenCalledWith('Ревізію видалено');
  });

  it('toasts the added product in Ukrainian', async () => {
    vi.mocked(scanStocktake).mockResolvedValue({
      item: makeStocktakeItem({ productId: 5, counted: 1, product: makeProduct({ id: 5, name: 'Гель' }) }),
      addedOutsideScope: true,
    });
    render(<StocktakesPage />, { language: 'uk' });
    await screen.findByText('Ревізій ще не було');
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Почати ревізію' }));
    await screen.findByText('Ревізія №7');

    await userEvent.type(screen.getByPlaceholderText(/Скануйте штрихкод/), '111{Enter}');

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('«Гель» не було в списку ревізії: товар додано'));
  });

  it('toasts the posting in Ukrainian', async () => {
    render(<StocktakesPage />, { language: 'uk' });
    await screen.findByText('Ревізій ще не було');
    await userEvent.click(screen.getByRole('button', { name: 'Почати ревізію' }));
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Почати ревізію' }));
    await screen.findByText('Ревізія №7');
    await userEvent.click(screen.getByRole('button', { name: 'Далі: перевірка' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Провести ревізію' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByLabelText('Їх немає в магазині: поставити залишок 0'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Провести' }));

    await vi.waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Ревізію №7 проведено, залишки оновлено'));
  });
});

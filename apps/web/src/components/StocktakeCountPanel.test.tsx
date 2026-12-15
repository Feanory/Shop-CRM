import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakeCountPanel } from './StocktakeCountPanel';

const soapProduct = makeProduct({ id: 1, name: 'Мило', sku: 'S-1', stock: 9 });
const soap = makeStocktakeItem({ productId: 1, counted: 3, product: soapProduct });
const cream = makeStocktakeItem({ productId: 2, counted: null, product: makeProduct({ id: 2, name: 'Крем' }) });

const getProgressLine = (text: string) =>
  screen.getByText((_, element) => element?.tagName === 'P' && element.textContent === text);

const renderPanel = (
  overrides: Partial<Parameters<typeof StocktakeCountPanel>[0]> = {},
  language: 'en' | 'uk' = 'en',
) => {
  const props = {
    items: [soap, cream],
    lastCounted: null,
    onScan: vi.fn(),
    search: '',
    onSearchChange: vi.fn(),
    searchResults: [],
    onPick: vi.fn(),
    onSetCount: vi.fn(),
    onRemoveLine: vi.fn(),
    ...overrides,
  };
  render(<StocktakeCountPanel {...props} />, { language });
  return props;
};

describe('StocktakeCountPanel', () => {
  it('shows the instruction and the progress', () => {
    renderPanel();

    expect(screen.getByText('How to count')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Scan every item: one scan = 1 pc. Or type the quantity into the table. Everything is saved automatically, so you can stop and continue later.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Not counted (1)')).toBeInTheDocument();
    expect(screen.getByText('All (2)')).toBeInTheDocument();
    expect(screen.getByText('Counted (1)')).toBeInTheDocument();
    expect(getProgressLine('Items counted: 1 of 2')).toBeInTheDocument();
    expect(screen.getByText('1').tagName).toBe('B');
  });

  it('passes scans on', async () => {
    const props = renderPanel();

    await userEvent.type(screen.getByPlaceholderText(/Scan a barcode/), '482{Enter}');

    expect(props.onScan).toHaveBeenCalledWith('482');
  });

  it('confirms the last counted product', () => {
    renderPanel({ lastCounted: soap });

    expect(screen.getByText('3 pcs').tagName).toBe('B');
    expect(screen.getByText('Мило:', { exact: false })).toBeInTheDocument();
  });

  it('filters the lines', async () => {
    renderPanel();

    await userEvent.click(screen.getByText('Not counted (1)'));

    expect(screen.getByText('Крем')).toBeInTheDocument();
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
  });

  it('picks a product by name without showing its stock', async () => {
    const props = renderPanel({ search: 'мило', searchResults: [soapProduct] });

    expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('S-1'));

    expect(props.onPick).toHaveBeenCalledWith(soapProduct);
    expect(props.onSearchChange).toHaveBeenCalledWith('');
  });

  it('says why a filter is empty', async () => {
    renderPanel({ items: [soap] });
    await userEvent.click(screen.getByText('Not counted (0)'));
    expect(screen.getByText('All products are counted')).toBeInTheDocument();
  });

  it('says nothing is counted yet', async () => {
    renderPanel({ items: [cream] });
    await userEvent.click(screen.getByText('Counted (0)'));
    expect(screen.getByText('Nothing counted yet')).toBeInTheDocument();
  });

  it('says there are no products yet', () => {
    renderPanel({ items: [] });
    expect(screen.getByText('No products yet. Scan a barcode or find a product by name.')).toBeInTheDocument();
  });

  it('keeps a product name with markup and placeholders literal in the last counted line', () => {
    const odd = makeStocktakeItem({
      productId: 3,
      counted: 3,
      product: makeProduct({ id: 3, name: '<b>Gel</b> {{x}} $t(common.cancel) &amp;' }),
    });
    const { container } = render(
      <StocktakeCountPanel
        items={[odd]}
        lastCounted={odd}
        onScan={vi.fn()}
        search=""
        onSearchChange={vi.fn()}
        searchResults={[]}
        onPick={vi.fn()}
        onSetCount={vi.fn()}
        onRemoveLine={vi.fn()}
      />,
    );

    const line = screen.getByText(
      (_, element) => element?.tagName === 'P' && element.textContent?.endsWith(': 3 pcs') === true,
    );
    expect(line.textContent).toBe('<b>Gel</b> {{x}} $t(common.cancel) &amp;: 3 pcs');
    expect(line.querySelectorAll('b')).toHaveLength(1);
    expect(container.querySelector('b')?.textContent).toBe('3 pcs');
  });

  it('renders in Ukrainian', async () => {
    renderPanel({ lastCounted: soap }, 'uk');

    expect(screen.getByText('Як рахувати')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Скануйте кожну одиницю товару: одне сканування = 1 шт. Або впишіть кількість у таблиці вручну. Усе зберігається автоматично, тож ревізію можна перервати й продовжити пізніше.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('3 шт').tagName).toBe('B');
    expect(getProgressLine('Пораховано позицій: 1 з 2')).toBeInTheDocument();
    expect(screen.getByText('Усі (2)')).toBeInTheDocument();
    expect(screen.getByText('Не пораховано (1)')).toBeInTheDocument();
    expect(screen.getByText('Пораховано (1)')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Пораховано (1)'));
    expect(screen.queryByText('Крем')).not.toBeInTheDocument();
  });

  it('renders the empty texts in Ukrainian', async () => {
    renderPanel({ items: [] }, 'uk');
    expect(
      screen.getByText('Товарів ще немає. Відскануйте штрихкод або знайдіть товар за назвою.'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByText('Пораховано (0)'));
    expect(screen.getByText('Ще нічого не пораховано')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Не пораховано (0)'));
    expect(screen.getByText('Усі товари пораховано')).toBeInTheDocument();
  });
});

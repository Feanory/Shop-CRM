import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { makeProduct, makeStocktakeItem } from '../test/fixtures';
import { render } from '../test/render';
import { StocktakeCountPanel } from './StocktakeCountPanel';

const soapProduct = makeProduct({ id: 1, name: 'Мило', sku: 'S-1', stock: 9 });
const soap = makeStocktakeItem({ productId: 1, counted: 3, product: soapProduct });
const cream = makeStocktakeItem({ productId: 2, counted: null, product: makeProduct({ id: 2, name: 'Крем' }) });

const renderPanel = (overrides: Partial<Parameters<typeof StocktakeCountPanel>[0]> = {}) => {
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
  render(<StocktakeCountPanel {...props} />);
  return props;
};

describe('StocktakeCountPanel', () => {
  it('shows the instruction and the progress', () => {
    renderPanel();

    expect(screen.getByText('Як рахувати')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('Не пораховано (1)')).toBeInTheDocument();
  });

  it('passes scans on', async () => {
    const props = renderPanel();

    await userEvent.type(screen.getByPlaceholderText(/Скануйте штрихкод/), '482{Enter}');

    expect(props.onScan).toHaveBeenCalledWith('482');
  });

  it('confirms the last counted product', () => {
    renderPanel({ lastCounted: soap });

    expect(screen.getByText('3 шт')).toBeInTheDocument();
  });

  it('filters the lines', async () => {
    renderPanel();

    await userEvent.click(screen.getByText('Не пораховано (1)'));

    expect(screen.getByText('Крем')).toBeInTheDocument();
    expect(screen.queryByText('Мило')).not.toBeInTheDocument();
  });

  it('picks a product by name without showing its stock', async () => {
    const props = renderPanel({ search: 'мило', searchResults: [soapProduct] });

    expect(screen.queryByText(/залишок/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('S-1'));

    expect(props.onPick).toHaveBeenCalledWith(soapProduct);
    expect(props.onSearchChange).toHaveBeenCalledWith('');
  });
});

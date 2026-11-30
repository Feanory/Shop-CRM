import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Product } from '@crm/shared';
import { makeProduct } from '../test/fixtures';
import { render } from '../test/render';
import { ProductPicker } from './ProductPicker';

const soap = makeProduct({ id: 1, name: 'Мило', sku: 'S-1', stock: 4 });

describe('ProductPicker', () => {
  it('reports what the user types', async () => {
    const onSearchChange = vi.fn();
    render(<ProductPicker search="" onSearchChange={onSearchChange} results={[]} onPick={vi.fn()} />);

    await userEvent.type(screen.getByLabelText('Пошук товару'), 'м');

    expect(onSearchChange).toHaveBeenCalledWith('м');
  });

  it('lists found products and picks one on click', async () => {
    const onPick = vi.fn();
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={onPick} />);

    expect(screen.getByText('S-1 · залишок 4')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Мило'));

    expect(onPick).toHaveBeenCalledWith(soap);
  });

  it('hides the stock and the price for a blind stocktake', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} hideStock />);

    expect(screen.getByText('S-1')).toBeInTheDocument();
    expect(screen.queryByText(/залишок/)).not.toBeInTheDocument();
    expect(screen.queryByText(/грн/)).not.toBeInTheDocument();
  });

  it('says when nothing is found, but not while loading or with an empty search', () => {
    const { rerender } = render(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} onPick={vi.fn()} />);
    expect(screen.getByText('Нічого не знайдено')).toBeInTheDocument();

    rerender(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} loading onPick={vi.fn()} />);
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();

    rerender(<ProductPicker search="" onSearchChange={vi.fn()} results={[]} onPick={vi.fn()} />);
    expect(screen.queryByText('Нічого не знайдено')).not.toBeInTheDocument();
  });

  it('AC-11: shows the purchase price by default', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} />);

    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides the price but keeps the stock', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} showCost={false} />);

    expect(screen.getByText('S-1 · залишок 4')).toBeInTheDocument();
    expect(screen.queryByText(/грн/)).not.toBeInTheDocument();
  });

  it('AC-11: showCost={false} works with a product that has no purchasePrice', async () => {
    const { purchasePrice: _hidden, ...rest } = soap;
    const sellerProduct = rest as Product;
    const onPick = vi.fn();
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[sellerProduct]} onPick={onPick} showCost={false} />);

    expect(screen.queryByText(/NaN|undefined|грн/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Мило'));
    expect(onPick).toHaveBeenCalledWith(sellerProduct);
  });
});

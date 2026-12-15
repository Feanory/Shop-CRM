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

    await userEvent.type(screen.getByLabelText('Find a product'), 'м');

    expect(onSearchChange).toHaveBeenCalledWith('м');
  });

  it('lists found products and picks one on click', async () => {
    const onPick = vi.fn();
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={onPick} />);

    expect(screen.getByText('S-1 · in stock 4')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Мило'));

    expect(onPick).toHaveBeenCalledWith(soap);
  });

  it('hides the stock and the price for a blind stocktake', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} hideStock />);

    expect(screen.getByText('S-1')).toBeInTheDocument();
    expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
    expect(screen.queryByText(/UAH/)).not.toBeInTheDocument();
  });

  it('says when nothing is found, but not while loading or with an empty search', () => {
    const { rerender } = render(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} onPick={vi.fn()} />);
    expect(screen.getByText('Nothing found')).toBeInTheDocument();

    rerender(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} loading onPick={vi.fn()} />);
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();

    rerender(<ProductPicker search="" onSearchChange={vi.fn()} results={[]} onPick={vi.fn()} />);
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();
  });

  it('AC-11: shows the purchase price by default', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} />);

    expect(screen.getByText(/30.00 UAH/)).toBeInTheDocument();
  });

  it('AC-11: showCost={false} hides the price but keeps the stock', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} showCost={false} />);

    expect(screen.getByText('S-1 · in stock 4')).toBeInTheDocument();
    expect(screen.queryByText(/UAH/)).not.toBeInTheDocument();
  });

  it('AC-11: showCost={false} works with a product that has no purchasePrice', async () => {
    const { purchasePrice: _hidden, ...rest } = soap;
    const sellerProduct = rest as Product;
    const onPick = vi.fn();
    render(
      <ProductPicker
        search="мило"
        onSearchChange={vi.fn()}
        results={[sellerProduct]}
        onPick={onPick}
        showCost={false}
      />,
    );

    expect(screen.queryByText(/NaN|undefined|UAH/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByText('Мило'));
    expect(onPick).toHaveBeenCalledWith(sellerProduct);
  });

  describe('till mode (price="retail", showBrand)', () => {
    const mousse = makeProduct({
      id: 2,
      name: 'Мус для волосся Kallos',
      sku: 'KL-101',
      brand: 'Kallos',
      stock: 4,
      purchasePrice: '77.00',
      retailPrice: '189.00',
    });

    it('AC-4: shows brand, SKU and stock under the name and the retail price on the right', () => {
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[mousse]}
          onPick={vi.fn()}
          price="retail"
          showBrand
        />,
      );

      expect(screen.getByText('Мус для волосся Kallos')).toBeInTheDocument();
      expect(screen.getByText('Kallos · KL-101 · in stock 4')).toBeInTheDocument();
      expect(screen.getByText(/189.00 UAH/)).toBeInTheDocument();
    });

    it('AC-4: a product without a brand shows "KL-101 · in stock 4" with no stray separator', () => {
      const noBrand = makeProduct({ ...mousse, brand: null });
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[noBrand]}
          onPick={vi.fn()}
          price="retail"
          showBrand
        />,
      );

      expect(screen.getByText('KL-101 · in stock 4')).toBeInTheDocument();
    });

    it('AC-4: an empty brand is skipped as well', () => {
      const emptyBrand = makeProduct({ ...mousse, brand: '' });
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[emptyBrand]}
          onPick={vi.fn()}
          price="retail"
          showBrand
        />,
      );

      expect(screen.getByText('KL-101 · in stock 4')).toBeInTheDocument();
    });

    it('AC-4: never shows the purchase price with price="retail", even with showCost', () => {
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[mousse]}
          onPick={vi.fn()}
          price="retail"
          showBrand
          showCost
        />,
      );

      expect(screen.queryByText(/77,00/)).not.toBeInTheDocument();
      expect(screen.getByText(/189.00 UAH/)).toBeInTheDocument();
    });

    it('AC-4: shows the retail price when showCost is false (seller)', () => {
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[mousse]}
          onPick={vi.fn()}
          price="retail"
          showBrand
          showCost={false}
        />,
      );

      expect(screen.getByText(/189.00 UAH/)).toBeInTheDocument();
    });

    it('hideStock hides both the stock and the retail price', () => {
      render(
        <ProductPicker
          search="мус"
          onSearchChange={vi.fn()}
          results={[mousse]}
          onPick={vi.fn()}
          price="retail"
          showBrand
          hideStock
        />,
      );

      expect(screen.queryByText(/in stock/)).not.toBeInTheDocument();
      expect(screen.queryByText(/UAH/)).not.toBeInTheDocument();
    });
  });

  it('AC-27: by default the brand is not shown and the purchase price stays on the right', () => {
    const withBrand = makeProduct({
      id: 3,
      sku: 'KL-101',
      brand: 'Kallos',
      stock: 4,
      purchasePrice: '77.00',
      retailPrice: '189.00',
    });
    render(<ProductPicker search="мус" onSearchChange={vi.fn()} results={[withBrand]} onPick={vi.fn()} />);

    expect(screen.getByText('KL-101 · in stock 4')).toBeInTheDocument();
    expect(screen.getByText(/77.00 UAH/)).toBeInTheDocument();
    expect(screen.queryByText(/189,00/)).not.toBeInTheDocument();
  });

  it('AC-10a: answered={false} hides "Nothing found" for the current text', () => {
    const { rerender } = render(
      <ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} answered={false} onPick={vi.fn()} />,
    );
    expect(screen.queryByText('Nothing found')).not.toBeInTheDocument();

    rerender(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} answered onPick={vi.fn()} />);
    expect(screen.getByText('Nothing found')).toBeInTheDocument();
  });

  it('AC-3: shows the placeholder and the details in English', () => {
    render(<ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} />);

    expect(screen.getByPlaceholderText('Or find by name or SKU')).toBeInTheDocument();
    expect(screen.getByLabelText('Find a product')).toBeInTheDocument();
    expect(screen.getByText('S-1 · in stock 4')).toBeInTheDocument();
  });

  it('AC-3: shows the texts and the price in Ukrainian', () => {
    const { rerender } = render(
      <ProductPicker search="мило" onSearchChange={vi.fn()} results={[soap]} onPick={vi.fn()} />,
      { language: 'uk' },
    );

    expect(screen.getByLabelText('Пошук товару')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Або знайдіть за назвою чи артикулом')).toBeInTheDocument();
    expect(screen.getByText('S-1 · залишок 4')).toBeInTheDocument();
    expect(screen.getByText(/30,00 грн/)).toBeInTheDocument();

    rerender(<ProductPicker search="xyz" onSearchChange={vi.fn()} results={[]} onPick={vi.fn()} />);
    expect(screen.getByText('Нічого не знайдено')).toBeInTheDocument();
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TopProductsList } from './TopProductsList';

describe('TopProductsList', () => {
  it('shows products in the given order with quantities', () => {
    render(
      <TopProductsList
        products={[
          { productId: 2, name: 'Крем', quantity: 5 },
          { productId: 1, name: 'Мило', quantity: 2 },
        ]}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Крем — 5 шт.');
    expect(items[1]).toHaveTextContent('Мило — 2 шт.');
  });
});

import type { CartLine } from '../types/cart';
import { lineTotal } from '../utils/cart';
import { formatMoney } from '../utils/money';

interface CartTableProps {
  cart: CartLine[];
  onChangeQuantity: (productId: number, delta: number) => void;
}

export function CartTable({ cart, onChangeQuantity }: CartTableProps) {
  return (
    <table>
      <thead>
        <tr>
          <th>Товар</th>
          <th>Ціна</th>
          <th>К-сть</th>
          <th>Сума</th>
        </tr>
      </thead>
      <tbody>
        {cart.map((line) => (
          <tr key={line.product.id}>
            <td>{line.product.name}</td>
            <td>{formatMoney(line.product.retailPrice)}</td>
            <td>
              <button aria-label="Менше" onClick={() => onChangeQuantity(line.product.id, -1)}>
                −
              </button>{' '}
              {line.quantity}{' '}
              <button aria-label="Більше" onClick={() => onChangeQuantity(line.product.id, 1)}>
                +
              </button>
            </td>
            <td>{formatMoney(lineTotal(line))}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

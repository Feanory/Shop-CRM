import type { Product } from '@crm/shared';
import { formatMoney } from '../utils/money';

interface ProductsTableProps {
  products: Product[];
}

/** Product list. Rows at or below the minimum stock are highlighted. */
export function ProductsTable({ products }: ProductsTableProps) {
  return (
    <table>
      <thead>
        <tr>
          <th>Артикул</th>
          <th>Назва</th>
          <th>Бренд</th>
          <th>Ноти</th>
          <th>Ціна</th>
          <th>Залишок</th>
        </tr>
      </thead>
      <tbody>
        {products.map((product) => (
          <tr key={product.id} className={isLowStock(product) ? 'low' : ''}>
            <td>{product.sku}</td>
            <td>{product.name}</td>
            <td>{product.brand}</td>
            <td>{product.scentNotes.join(', ')}</td>
            <td>{formatMoney(product.retailPrice)}</td>
            <td>{product.stock}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function isLowStock(product: Product): boolean {
  return product.stock <= product.minStock;
}

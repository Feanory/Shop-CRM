import type { TopProduct } from '../types/reports';

interface TopProductsListProps {
  products: TopProduct[];
}

export function TopProductsList({ products }: TopProductsListProps) {
  return (
    <ol>
      {products.map((product) => (
        <li key={product.productId}>
          {product.name} — {product.quantity} шт.
        </li>
      ))}
    </ol>
  );
}

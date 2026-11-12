import type { LowStockItem } from '../types/reports';

interface LowStockListProps {
  items: LowStockItem[];
}

export function LowStockList({ items }: LowStockListProps) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          {item.name}: {item.stock} (мін. {item.minStock})
        </li>
      ))}
    </ul>
  );
}

const SOLD_WINDOW_DAYS = 30;

interface OrderQuantityInput {
  /** Units sold minus returned over the last 30 days. */
  sold: number;
  stock: number;
  minStock: number;
  /** How many days of sales the order should cover. */
  days: number;
}

/** How many units to order; 0 or less means nothing is needed. */
export const calculateOrderQuantity = ({ sold, stock, minStock, days }: OrderQuantityInput) => {
  const need = Math.ceil((sold * days) / SOLD_WINDOW_DAYS);
  return Math.max(need, minStock) - stock;
};

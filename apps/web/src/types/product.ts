export type { NewProduct } from '@crm/shared';

/** Stock operations available in the product card. */
export type StockOperation = 'receipt' | 'writeOff' | 'inventory';

/** What the stock operation form submits. */
export interface StockOperationValues {
  /** Receipt / write-off: how many units. Inventory: the counted stock. */
  quantity: number;
  /** Receipt only: purchase price per unit. */
  unitCost?: number;
  /** Write-off reason or inventory note. */
  note: string;
}

// Types shared between API, web and MCP server. Types only: the API runs this package's .ts files
// directly in Node, where `./x.js` imports do not resolve. Runtime code gets its own entry in
// package.json `exports` (e.g. `@crm/shared/system-notes`).
// Money values come over JSON as strings (Prisma Decimal) — convert with Number() only for display.

import type { ApiErrorInfo } from './api-errors.js';

export type * from './api-errors.js';
export type { SystemNote, WriteOffReason } from './system-notes.js';

export type Language = 'en' | 'uk';

export type PaymentMethod = 'CASH' | 'CARD';
export type FiscalStatus = 'PENDING' | 'FISCALIZED' | 'FAILED' | 'SKIPPED';
export type MovementType = 'RECEIPT' | 'SALE' | 'WRITE_OFF' | 'ADJUSTMENT' | 'RETURN';

export interface Product {
  id: number;
  sku: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  scentNotes: string[];
  /** Absent for sellers. */
  purchasePrice?: string;
  retailPrice: string;
  stock: number;
  minStock: number;
  horoshopId: string | null;
  isActive: boolean;
  createdAt: string;
}

/** Body of POST /api/products and PATCH /api/products/:id. Prices are numbers here; the API answers with strings. */
export interface NewProduct {
  sku: string;
  name: string;
  barcode: string | null;
  brand: string | null;
  category: string | null;
  /** Left out when the user may not see costs (seller). */
  purchasePrice?: number;
  retailPrice: number;
  minStock: number;
  scentNotes: string[];
  /** Invoice line this product was made from; the API remembers the type translation. */
  invoiceLine?: { type: string; scent: string };
}

/** One page of a list endpoint, e.g. GET /api/products. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type ProductSortField =
  'name' | 'sku' | 'brand' | 'category' | 'retailPrice' | 'purchasePrice' | 'stock' | 'createdAt';
export type StockFilter = 'all' | 'in' | 'low' | 'out';
export type ProductStatus = 'active' | 'archived';
export type SortOrder = 'asc' | 'desc';

/** Query of GET /api/products. All fields optional. */
export interface ProductListQuery {
  q?: string;
  brand?: string;
  category?: string;
  stock?: StockFilter;
  status?: ProductStatus;
  sort?: ProductSortField;
  order?: SortOrder;
  page?: number;
  pageSize?: number;
}

export interface FilterOption {
  value: string;
  count: number;
}

/** GET /api/products/filter-options */
export interface ProductFilterOptions {
  brands: FilterOption[];
  categories: FilterOption[];
}

/** A stock ledger row. quantity is signed: + receipt/return, - sale/write-off. */
export interface StockMovement {
  id: number;
  productId: number;
  type: MovementType;
  quantity: number;
  /** Absent for sellers. */
  unitCost?: string | null;
  saleId: number | null;
  returnId: number | null;
  note: string | null;
  createdAt: string;
}

/** Where the store sold the goods. The Instagram price is the product's base (retail) price. */
export type SalesChannel = 'INSTAGRAM' | 'HOROSHOP';

/** GET and PUT /api/channel-surcharge: how much Horoshop prices are above the base price. */
export interface ChannelSurcharge {
  percent: string;
}

/** Body of PUT /api/channel-surcharge. */
export interface UpdateChannelSurchargeRequest {
  /** 0-100, at most 2 decimals. */
  percent: number;
}

/** Body of PATCH /api/sales/:id/channel. */
export interface UpdateSaleChannelRequest {
  channel: SalesChannel;
}

export interface CreateSaleItem {
  productId: number;
  quantity: number;
  /** The base price the till showed. The API refuses the sale when it is not the current one. */
  basePrice?: number;
  /** Price of one unit typed by hand; without it the API counts the price of the channel. */
  unitPrice?: number;
  /** Line discount in hryvnias. Send this or `discountPercent`, not both. */
  discount?: number;
  /** Line discount in percent of price × quantity. */
  discountPercent?: number;
}

export interface CreateSaleRequest {
  items: CreateSaleItem[];
  /** INSTAGRAM when missing. */
  channel?: SalesChannel;
  /** Required for HOROSHOP: the percent the till showed. The API refuses the sale when it is not the current one. */
  surchargePercent?: number;
  paymentMethod: PaymentMethod;
  customerPhone?: string;
  /** Receipt discount in hryvnias. Send this or `discountPercent`, not both. */
  discount?: number;
  /** Receipt discount in percent (0–100); the API turns it into an amount. */
  discountPercent?: number;
}

export interface Sale {
  id: number;
  total: string;
  discount: string;
  paymentMethod: PaymentMethod;
  fiscalStatus: FiscalStatus;
  fiscalId: string | null;
  createdAt: string;
}

export type SaleSource = 'POS' | 'HOROSHOP' | 'IMPORT';
export type ReturnStatus = 'NONE' | 'PARTIAL' | 'FULL';

export interface SaleListItem {
  id: number;
  createdAt: string;
  source: SaleSource;
  /** null = not specified. */
  channel: SalesChannel | null;
  total: string;
  paymentMethod: PaymentMethod;
  returnStatus: ReturnStatus;
  sellerName: string | null;
}

export interface SaleDetailItem {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  quantity: number;
  returnedQuantity: number;
  price: string;
  discount: string;
  amount: string;
}

export interface SaleReturnItem {
  saleItemId: number;
  productName: string;
  quantity: number;
  amount: string;
}

export interface SaleReturn {
  id: number;
  saleId: number;
  createdAt: string;
  total: string;
  paymentMethod: PaymentMethod;
  fiscalStatus: FiscalStatus;
  fiscalId: string | null;
  comment: string | null;
  userName: string | null;
  items: SaleReturnItem[];
}

export interface SaleDetail {
  id: number;
  createdAt: string;
  source: SaleSource;
  /** null = not specified. */
  channel: SalesChannel | null;
  /** What the customer paid above the base prices, as sold (returns do not change it). */
  surcharge: string;
  subtotal: string;
  discount: string;
  total: string;
  paymentMethod: PaymentMethod;
  fiscalStatus: FiscalStatus;
  fiscalId: string | null;
  customerPhone: string | null;
  returnStatus: ReturnStatus;
  returnable: boolean;
  sellerName: string | null;
  items: SaleDetailItem[];
  returns: SaleReturn[];
}

export interface CreateSaleReturnRequest {
  items: { saleItemId: number; quantity: number }[];
  comment?: string;
}

export interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  note: string | null;
  isActive: boolean;
  createdAt: string;
}

/** Body of POST /api/suppliers and PATCH /api/suppliers/:id. */
export interface NewSupplier {
  name: string;
  phone: string | null;
  email: string | null;
  note: string | null;
}

export type SupplierStatus = 'active' | 'archived' | 'all';

/** DRAFT can be edited and does not touch stock; POSTED is final. */
export type ReceiptStatus = 'DRAFT' | 'POSTED';

/** Header of a goods receipt. */
export interface ReceiptHeader {
  id: number;
  supplierId: number | null;
  supplier: { name: string } | null;
  invoiceNumber: string | null;
  status: ReceiptStatus;
  total: string;
  note: string | null;
  createdAt: string;
  postedAt: string | null;
}

/** A row of GET /api/receipts. */
export interface ReceiptSummary extends ReceiptHeader {
  itemCount: number;
}

export interface ReceiptItem {
  id: number;
  productId: number;
  quantity: number;
  unitCost: string;
  /** New retail price set on posting; null keeps the product's price. */
  retailPrice: string | null;
  product: Product;
}

/** GET /api/receipts/:id */
export interface Receipt extends ReceiptHeader {
  items: ReceiptItem[];
}

export interface SaveReceiptItem {
  productId: number;
  quantity: number;
  unitCost: number;
  retailPrice: number | null;
}

/** Body of POST /api/receipts and PUT /api/receipts/:id. */
export interface SaveReceiptRequest {
  supplierId: number | null;
  invoiceNumber: string | null;
  note: string | null;
  items: SaveReceiptItem[];
  /** Item No -> product pairs from an invoice, remembered per supplier. */
  itemMatches?: ItemMatch[];
}

/** "Item No at this supplier is this product". */
export interface ItemMatch {
  itemNo: string;
  productId: number;
}

/** One invoice file: a base64 body without the `data:` prefix. */
export interface RecognizeInvoiceFile {
  mimeType: string;
  data: string;
}

/** Body of POST /api/receipts/recognize. rate and delivery are strings the owner typed. */
export interface RecognizeInvoiceRequest {
  supplierId: number;
  rate: string;
  delivery?: string;
  files: RecognizeInvoiceFile[];
}

/** memory = known Item No; check = the owner confirms a match; notFound = no product found. */
export type RecognizedLineStatus = 'memory' | 'check' | 'notFound';

export interface RecognizedLine {
  itemNo: string | null;
  scent: string | null;
  type: string | null;
  typeUk: string | null;
  quantity: number | null;
  /** Two decimals, or null when quantity or sum is unknown. */
  unitCost: string | null;
  status: RecognizedLineStatus;
  product: Product | null;
  candidates: Product[];
}

/** A warning about the recognised invoice; the web turns it into text in the current language. */
export type InvoiceWarning =
  | { code: 'SUBTOTAL_MISMATCH'; params: { linesSum: string; subtotal: string } }
  | { code: 'EXTRAS_NOT_INCLUDED'; params: { tax: string | null; orderDiscount: string | null } }
  | { code: 'DELIVERY_NOT_DISTRIBUTED'; params: { delivery: string } };

/** Answer of POST /api/receipts/recognize. */
export interface RecognizeInvoiceResponse {
  invoiceNumber: string | null;
  /** Rate with 2 to 4 decimals, "." as the separator. */
  rate: string;
  /** Delivery with 2 decimals. */
  delivery: string;
  brand: string | null;
  linesSubtotal: string;
  expectedTotal: string;
  warnings: InvoiceWarning[];
  lines: RecognizedLine[];
}

export interface ReceiptListQuery {
  status?: ReceiptStatus;
  page?: number;
  pageSize?: number;
}

/** IN_PROGRESS is being counted and does not touch stock; POSTED is final. */
export type StocktakeStatus = 'IN_PROGRESS' | 'POSTED';
/** What a stocktake covers: the whole store, one brand, one category, or only scanned products. */
export type StocktakeScope = 'ALL' | 'BRAND' | 'CATEGORY' | 'CUSTOM';
/** What posting does with lines nobody counted: ZERO = the goods are gone, KEEP = leave their stock. */
export type UncountedAction = 'ZERO' | 'KEEP';

/** Header of a stocktake. */
export interface StocktakeHeader {
  id: number;
  status: StocktakeStatus;
  scope: StocktakeScope;
  /** Brand or category name for those scopes. */
  scopeValue: string | null;
  note: string | null;
  /** Value of the missing goods at purchase price; filled on posting. */
  shortageCost: string;
  /** Value of the extra goods at purchase price; filled on posting. */
  surplusCost: string;
  createdAt: string;
  postedAt: string | null;
}

/** A row of GET /api/stocktakes. */
export interface StocktakeSummary extends StocktakeHeader {
  itemCount: number;
  countedCount: number;
}

export interface StocktakeItem {
  id: number;
  productId: number;
  /** null = not counted yet. */
  counted: number | null;
  countedAt: string | null;
  /** Stock the system had when the line was counted. Live while in progress, stored after posting. */
  expected: number | null;
  /** Purchase price at posting. */
  unitCost: string | null;
  product: Product;
}

/** GET /api/stocktakes/:id */
export interface Stocktake extends StocktakeHeader {
  items: StocktakeItem[];
}

/** Body of POST /api/stocktakes. */
export interface CreateStocktakeRequest {
  scope: StocktakeScope;
  scopeValue: string | null;
  note: string | null;
}

/** Answer of POST /api/stocktakes/:id/scan and PUT /api/stocktakes/:id/items/:productId. */
export interface StocktakeCountResult {
  item: StocktakeItem;
  /** The product was not in the list and got a new line. */
  addedOutsideScope: boolean;
}

export interface StocktakeListQuery {
  status?: StocktakeStatus;
  page?: number;
  pageSize?: number;
}

/** User role: the owner sees everything, the seller has restricted access. */
export type Role = 'OWNER' | 'SELLER';

/** GET /api/auth/me, POST /api/auth/login */
export interface CurrentUser {
  id: number;
  name: string;
  login: string;
  role: Role;
}

/** A row of GET /api/users */
export interface UserSummary extends CurrentUser {
  isActive: boolean;
  createdAt: string;
}

/** Body of POST /api/auth/login. */
export interface LoginRequest {
  login: string;
  password: string;
}

/** Body of POST /api/auth/password. */
export interface ChangeOwnPasswordRequest {
  currentPassword: string;
  newPassword: string;
}

/** Body of POST /api/users. */
export interface CreateUserRequest {
  name: string;
  login: string;
  password: string;
  role: Role;
}

/** Body of PATCH /api/users/:id. */
export interface UpdateUserRequest {
  name?: string;
  role?: Role;
  isActive?: boolean;
}

/** Body of PUT /api/users/:id/password. */
export interface SetUserPasswordRequest {
  password: string;
}

/** Answer of actions that return no data. */
export interface OkResponse {
  ok: true;
}

/** One product to reorder, from GET /api/reports/order-list. */
export interface OrderListItem {
  productId: number;
  sku: string;
  name: string;
  brand: string | null;
  stock: number;
  /** Units sold minus returned over the last 30 days, never below 0. */
  sold: number;
  order: number;
  /** order x purchase price; null when the purchase price is 0. */
  sum: string | null;
}

/** Answer of GET /api/reports/order-list. */
export interface OrderList {
  days: number;
  brand: string | null;
  items: OrderListItem[];
  /** Sum of the known item sums; null when every sum is null. */
  total: string | null;
}

/** One finished question and answer of the conversation kept in the browser. */
export interface QuestionTurn {
  question: string;
  answer: string;
}

/** Body of POST /api/report-questions. */
export interface AskQuestionRequest {
  question: string;
  history?: QuestionTurn[];
  explainOrderList?: boolean;
  /** Language of the answer; the server uses 'en' when missing. */
  language?: Language;
}

/** Answer of POST /api/report-questions: exactly one of answer and error is not null. */
export interface AskQuestionResponse {
  answer: string | null;
  /** The last order list the model asked for; null in explain mode. */
  orderList: OrderList | null;
  error: ApiErrorInfo | null;
}

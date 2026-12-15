import { errorsEn } from './errors.en';

export const en = {
  app: {
    title: 'Cosmetics store',
  },
  errors: errorsEn,
  common: {
    save: 'Save',
    cancel: 'Cancel',
  },
  nav: {
    pos: 'Till',
    sales: 'Sales',
    products: 'Products',
    receipts: 'Receipts',
    stocktakes: 'Stocktakes',
    suppliers: 'Suppliers',
    reports: 'Reports',
    users: 'Users',
  },
  shell: {
    menu: 'Menu',
    changePassword: 'Change password',
    logout: 'Log out',
    passwordChanged: 'Password changed',
    reopen: 'Reopen',
    reloadPage: 'Reload page',
  },
  login: {
    login: 'Login',
    password: 'Password',
    submit: 'Sign in',
    expired: 'Session expired, please sign in again',
  },
  changePassword: {
    current: 'Current password',
    new: 'New password',
    hint: 'at least 8 characters',
    repeat: 'Repeat new password',
    tooShort: 'Password must be at least 8 characters',
    mismatch: 'Passwords do not match',
  },
  errorFallback: {
    title: 'Something went wrong',
    text: 'We already know about it.',
  },
  language: {
    label: 'Language',
  },
  confirm: {
    confirm: 'Confirm',
    cancel: 'Cancel',
  },
  notify: {
    success: 'Done',
    error: 'Error',
    warning: 'Warning',
  },
  clipboard: {
    copyFailed: 'Could not copy the list',
  },
  orderList: {
    days_one: '{{count}} day',
    days_other: '{{count}} days',
    title: 'Stock for {{days}}',
    unit: 'pcs',
  },
  questions: {
    hint: 'Questions and sales and stock data are processed by Google Gemini. Do not write customer names or phone numbers here. AI can make mistakes.',
    ready: {
      order: 'What to order?',
      slow: 'What sells poorly?',
      week: 'How did the week go?',
    },
    full: {
      slow: 'Which products have not sold in the last 60 days and how many are in stock?',
      week: 'How did the last 7 days go compared to the previous 7?',
    },
    placeholder: 'Ask about sales, stock or orders',
    label: 'Question',
    ask: 'Ask',
    reset: 'Start over',
    waiting: 'Waiting for the answer',
    copied: 'List copied',
    markerText: 'Shown order list: stock for {{days}}',
    markerBrand: 'brand',
  },
  paymentMethod: {
    CASH: 'Cash',
    CARD: 'Card',
  },
  pos: {
    title: 'Till',
    scanPlaceholder: 'Scan a barcode or type it in',
    saleDone: 'Sale #{{id}} for {{total}}, {{status}}',
    picker: {
      label: 'Find a product',
      placeholder: 'Or find by name or SKU',
      nothingFound: 'Nothing found',
      inStock: 'in stock {{stock}}',
    },
    cart: {
      empty: 'The cart is empty. Scan or find a product.',
      product: 'Product',
      price: 'Price',
      quantity: 'Qty',
      discount: 'Discount',
      total: 'Total',
      inStock: 'in stock {{stock}}',
      less: 'Less',
      more: 'More',
    },
    checkout: {
      phone: 'Customer phone (optional)',
      subtotal: 'Subtotal: {{sum}}',
      discount: 'Discount: −{{sum}}',
      total: 'Total: {{sum}}',
      discountTooBig: 'The discount is larger than the sum',
    },
    discount: {
      type: 'Discount type',
      amountMode: 'UAH',
      label: 'Discount',
      onProduct: 'Discount on {{name}}',
      onTheProduct: 'Discount on the product',
    },
  },
  systemNotes: {
    stockCorrection: 'Stock correction',
    stocktake: 'Stocktake #{{id}}',
    torgsoftImport: 'Torgsoft stock import',
    reasons: {
      damaged: 'Damaged',
      expired: 'Expired',
      tester: 'Tester',
      lost: 'Lost / shortage',
      gift: 'Gift to a customer',
      other: 'Other',
    },
  },
  products: {
    title: 'Products',
    newProduct: 'New product',
    loading: 'Loading',
    pcs: '{{quantity}} pcs',
    added: 'Product “{{name}}” added',
    saved: 'Changes saved',
    received: 'Stock received',
    writtenOff: 'Product written off',
    counted: 'Stock updated',
    writeOffTitle: 'Write off the product?',
    writeOffMessage: '{{name}}: {{quantity}} pcs ({{note}})',
    writeOffConfirm: 'Write off',
    archiveTitle: 'Archive the product?',
    archiveMessage:
      '“{{name}}” will disappear from the list and the till. Its movement history is kept, and the product can be restored.',
    archiveConfirm: 'Archive',
    archived: 'Product archived',
    restored: 'Product restored from the archive',
    table: {
      empty: 'No products found',
      sku: 'SKU',
      name: 'Name',
      brand: 'Brand',
      category: 'Category',
      cost: 'Cost',
      price: 'Price',
      stock: 'Stock',
    },
    filters: {
      search: 'Search',
      searchPlaceholder: 'Search: name, brand, SKU, barcode',
      brand: 'Brand',
      category: 'Category',
      nothingFound: 'Not found',
      stock: 'Stock',
      all: 'All',
      inStock: 'In stock',
      low: 'Low',
      out: 'Out of stock',
      status: 'Status',
      active: 'Active',
      archived: 'Archived',
      reset: 'Reset',
    },
    card: {
      archivedBadge: 'Archived',
      stock: 'Stock',
      retail: 'Retail',
      cost: 'Cost',
      markup: 'Markup',
      details: 'Details',
      receive: 'Receive',
      writeOff: 'Write off',
      stockCount: 'Stock count',
      history: 'History',
      saveChanges: 'Save changes',
      archive: 'Archive',
      restore: 'Restore from the archive',
    },
    form: {
      sku: 'SKU',
      name: 'Name',
      barcode: 'Barcode',
      brand: 'Brand',
      category: 'Category',
      minStock: 'Min. stock',
      minStockHint: 'Below this the product is in the “Running low” report',
      purchasePrice: 'Purchase price, UAH',
      retailPrice: 'Retail price, UAH',
      scentNotes: 'Scent notes',
      scentNotesPlaceholder: 'Enter after each one',
      submit: 'Add product',
      skuRequired: 'Enter the SKU',
      nameRequired: 'Enter the name',
      priceRequired: 'Enter the price',
    },
    lowStock: {
      empty: 'Everything is in stock',
      item: '{{stock}} (min. {{min}})',
    },
  },
  recognition: {
    note: 'Recognised: rate {{rate}}, delivery ${{delivery}}',
  },
  warnings: {
    SUBTOTAL_MISMATCH:
      'Line total ${{linesSum}} does not match the invoice subtotal ${{subtotal}}. A screenshot may be missing',
    DELIVERY_NOT_DISTRIBUTED: 'Delivery ${{delivery}} is not distributed: no lines with a sum',
    EXTRAS_TAX: 'The invoice has tax ${{tax}}. It is not included in the purchase price',
    EXTRAS_DISCOUNT: 'The invoice has an order discount ${{orderDiscount}}. It is not included in the purchase price',
    EXTRAS_BOTH:
      'The invoice has tax ${{tax}} and an order discount ${{orderDiscount}}. They are not included in the purchase price',
  },
};

/**
 * What the uk dictionary must contain: the same keys as en, and for every plural base that en has
 * as `<base>_other` also `<base>_few` and `<base>_many` (Ukrainian has four plural forms).
 * All other keys must match exactly: a missing or an extra key fails typecheck.
 */
type WithUkPlurals<Key> = Key extends `${infer Base}_other` ? Key | `${Base}_few` | `${Base}_many` : Key;

type UkStrings<T> = {
  [K in WithUkPlurals<keyof T>]: K extends keyof T ? (T[K] extends string ? string : UkStrings<T[K]>) : string;
};

export type Dictionary = UkStrings<typeof en>;

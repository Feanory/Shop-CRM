/** Tool definitions sent to the model. Data only; the logic lives in ai-tools.ts. */
const DATE_PROPERTY = { type: 'string', description: 'Date YYYY-MM-DD in Kyiv time, inclusive' };
const PERIOD_PROPERTIES = {
  from: { ...DATE_PROPERTY, description: 'First day, YYYY-MM-DD in Kyiv time, inclusive' },
  to: { ...DATE_PROPERTY, description: 'Last day, YYYY-MM-DD in Kyiv time, inclusive' },
};

export const AI_TOOL_DEFINITIONS = [
  {
    type: 'function',
    name: 'order_list',
    description:
      'What to order from suppliers: active products that will run out, computed by the CRM. Rows: name, sku, brand, stock, sold (units sold in the last 30 days, net of returns), order (units to order), largest order first.',
    parameters: {
      type: 'object',
      properties: {
        days: { type: 'integer', description: 'Days of sales to cover, 1-90. Default 14' },
        brand: { type: 'string', description: 'Only this brand' },
      },
    },
  },
  {
    type: 'function',
    name: 'products',
    description:
      'Product catalog, sorted by name. Rows: name, sku, brand, category, stock (units on hand), minStock (minimum wanted), retailPrice (UAH).',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search in name, sku, brand' },
        stock: { type: 'string', enum: ['all', 'in', 'low', 'out'], description: 'Stock filter. Default all' },
      },
    },
  },
  {
    type: 'function',
    name: 'product_sales',
    description:
      'Sales per product for a period, net of returns, largest quantity first. Rows: name, sku, brand, quantity (units sold), revenue (UAH).',
    parameters: {
      type: 'object',
      properties: {
        ...PERIOD_PROPERTIES,
        query: { type: 'string', description: 'Search in name, sku, brand' },
      },
      required: ['from', 'to'],
    },
  },
  {
    type: 'function',
    name: 'sales_summary',
    description:
      'Totals for a period. One row: revenue (UAH, sales minus returns), returns (UAH returned), receipts (number of sales).',
    parameters: { type: 'object', properties: PERIOD_PROPERTIES, required: ['from', 'to'] },
  },
  {
    type: 'function',
    name: 'sales_by_day',
    description:
      'Sales per Kyiv day for a period. Rows: day, receipts (number of sales), discount (UAH), revenue (UAH, net of returns).',
    parameters: { type: 'object', properties: PERIOD_PROPERTIES, required: ['from', 'to'] },
  },
  {
    type: 'function',
    name: 'sales_by_group',
    description:
      'Sales per brand or category for a period, net of returns. Rows: group, quantity (units), discount (UAH), revenue (UAH).',
    parameters: {
      type: 'object',
      properties: {
        ...PERIOD_PROPERTIES,
        groupBy: { type: 'string', enum: ['brand', 'category'], description: 'Group by brand or category' },
      },
      required: ['from', 'to', 'groupBy'],
    },
  },
  {
    type: 'function',
    name: 'dead_stock',
    description:
      'Products in stock that have not sold for a number of days, largest stock first. Rows: name, sku, brand, stock (units), lastSaleAt (Kyiv date of the last sale, or null if never sold).',
    parameters: {
      type: 'object',
      properties: {
        days: { type: 'integer', description: 'Days without a sale, 1-3650. Default 60' },
      },
    },
  },
];

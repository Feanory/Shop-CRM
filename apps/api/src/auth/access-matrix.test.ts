import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';
import { ProductsController } from '../products/products.controller.js';
import { ReceiptsController } from '../receipts/receipts.controller.js';
import { StocktakesController } from '../stocktakes/stocktakes.controller.js';
import { SuppliersController } from '../suppliers/suppliers.controller.js';
import { ReportsController } from '../reports/reports.controller.js';
import { ChannelSurchargeController } from '../sales/channel-surcharge.controller.js';
import { SalesController } from '../sales/sales.controller.js';
import { ReportQuestionsController } from '../report-questions/report-questions.controller.js';
import { UsersController } from './users.controller.js';
import { AuthController } from './auth.controller.js';
import { EnvelopeController } from '../error-tracking/envelope.controller.js';
import { AlertsController } from '../error-tracking/alerts.controller.js';
import {
  IS_PUBLIC_KEY,
  NO_MCP_KEY,
  ROLES_KEY,
  SELLER_FORBIDS_KEY,
  type SellerForbidsOptions,
} from './auth.decorators.js';

// Copy of contracts.md "Seller access matrix for existing routes".
// seller: 'allowed' = no Roles; 'owner' = Roles('OWNER') on handler or class.
interface Row {
  route: string;
  controller: new (...args: never[]) => object;
  handler: string;
  seller: 'allowed' | 'owner';
  forbids?: SellerForbidsOptions;
}

const rows: Row[] = [
  {
    route: 'GET /products',
    controller: ProductsController,
    handler: 'list',
    seller: 'allowed',
    forbids: { query: { sort: 'purchasePrice' } },
  },
  {
    route: 'GET /products/filter-options',
    controller: ProductsController,
    handler: 'filterOptions',
    seller: 'allowed',
  },
  { route: 'GET /products/:id', controller: ProductsController, handler: 'get', seller: 'allowed' },
  { route: 'GET /products/barcode/:code', controller: ProductsController, handler: 'byBarcode', seller: 'allowed' },
  { route: 'GET /products/:id/movements', controller: ProductsController, handler: 'movements', seller: 'allowed' },
  {
    route: 'POST /products',
    controller: ProductsController,
    handler: 'create',
    seller: 'allowed',
    forbids: { body: ['purchasePrice', 'invoiceLine'] },
  },
  {
    route: 'PATCH /products/:id',
    controller: ProductsController,
    handler: 'update',
    seller: 'allowed',
    forbids: { body: ['purchasePrice'] },
  },
  { route: 'POST /products/:id/write-off', controller: ProductsController, handler: 'writeOff', seller: 'allowed' },
  { route: 'POST /products/:id/inventory', controller: ProductsController, handler: 'inventory', seller: 'owner' },
  { route: 'POST /products/receipts', controller: ProductsController, handler: 'receive', seller: 'owner' },

  { route: 'GET /receipts', controller: ReceiptsController, handler: 'list', seller: 'owner' },
  { route: 'GET /receipts/:id', controller: ReceiptsController, handler: 'get', seller: 'owner' },
  { route: 'POST /receipts', controller: ReceiptsController, handler: 'create', seller: 'owner' },
  { route: 'PUT /receipts/:id', controller: ReceiptsController, handler: 'update', seller: 'owner' },
  { route: 'DELETE /receipts/:id', controller: ReceiptsController, handler: 'remove', seller: 'owner' },
  { route: 'POST /receipts/:id/post', controller: ReceiptsController, handler: 'post', seller: 'owner' },
  { route: 'POST /receipts/recognize', controller: ReceiptsController, handler: 'recognize', seller: 'owner' },

  { route: 'GET /stocktakes', controller: StocktakesController, handler: 'list', seller: 'owner' },
  { route: 'GET /stocktakes/:id', controller: StocktakesController, handler: 'get', seller: 'owner' },
  { route: 'POST /stocktakes', controller: StocktakesController, handler: 'create', seller: 'owner' },
  { route: 'POST /stocktakes/:id/scan', controller: StocktakesController, handler: 'scan', seller: 'owner' },
  {
    route: 'PUT /stocktakes/:id/items/:productId',
    controller: StocktakesController,
    handler: 'setCount',
    seller: 'owner',
  },
  {
    route: 'DELETE /stocktakes/:id/items/:productId',
    controller: StocktakesController,
    handler: 'removeItem',
    seller: 'owner',
  },
  { route: 'DELETE /stocktakes/:id', controller: StocktakesController, handler: 'remove', seller: 'owner' },
  { route: 'POST /stocktakes/:id/post', controller: StocktakesController, handler: 'post', seller: 'owner' },

  { route: 'GET /suppliers', controller: SuppliersController, handler: 'list', seller: 'allowed' },
  { route: 'GET /suppliers/:id', controller: SuppliersController, handler: 'get', seller: 'allowed' },
  { route: 'POST /suppliers', controller: SuppliersController, handler: 'create', seller: 'owner' },
  { route: 'PATCH /suppliers/:id', controller: SuppliersController, handler: 'update', seller: 'owner' },

  { route: 'GET /reports/summary', controller: ReportsController, handler: 'summary', seller: 'allowed' },
  { route: 'GET /reports/sales-by-day', controller: ReportsController, handler: 'salesByDay', seller: 'allowed' },
  { route: 'GET /reports/sales-by-group', controller: ReportsController, handler: 'salesByGroup', seller: 'allowed' },
  {
    route: 'GET /reports/sales-by-channel',
    controller: ReportsController,
    handler: 'salesByChannel',
    seller: 'allowed',
  },
  { route: 'GET /reports/low-stock', controller: ReportsController, handler: 'lowStock', seller: 'owner' },
  { route: 'GET /reports/discounts', controller: ReportsController, handler: 'discounts', seller: 'owner' },
  { route: 'GET /reports/stock-value', controller: ReportsController, handler: 'stockValue', seller: 'owner' },
  { route: 'GET /reports/dead-stock', controller: ReportsController, handler: 'deadStock', seller: 'owner' },
  { route: 'GET /reports/order-list', controller: ReportsController, handler: 'orderList', seller: 'owner' },
  { route: 'GET /reports/movements', controller: ReportsController, handler: 'movements', seller: 'owner' },

  { route: 'POST /report-questions', controller: ReportQuestionsController, handler: 'ask', seller: 'owner' },

  { route: 'GET /sales', controller: SalesController, handler: 'list', seller: 'allowed' },
  { route: 'GET /sales/:id', controller: SalesController, handler: 'get', seller: 'allowed' },
  { route: 'POST /sales', controller: SalesController, handler: 'create', seller: 'allowed' },
  { route: 'POST /sales/:id/returns', controller: SalesController, handler: 'createReturn', seller: 'allowed' },

  { route: 'PATCH /sales/:id/channel', controller: SalesController, handler: 'changeChannel', seller: 'allowed' },
  { route: 'GET /channel-surcharge', controller: ChannelSurchargeController, handler: 'get', seller: 'allowed' },
  { route: 'PUT /channel-surcharge', controller: ChannelSurchargeController, handler: 'set', seller: 'allowed' },

  { route: 'GET /users', controller: UsersController, handler: 'list', seller: 'owner' },
  { route: 'POST /users', controller: UsersController, handler: 'create', seller: 'owner' },
  { route: 'PATCH /users/:id', controller: UsersController, handler: 'update', seller: 'owner' },
  { route: 'PUT /users/:id/password', controller: UsersController, handler: 'setPassword', seller: 'owner' },
  { route: 'DELETE /users/:id', controller: UsersController, handler: 'remove', seller: 'owner' },
];

const reflector = new Reflector();

const metadata = <T>(key: string, row: Row): T | undefined => {
  const handler = (row.controller.prototype as Record<string, () => unknown>)[row.handler];
  return reflector.getAllAndOverride<T | undefined>(key, [handler, row.controller]);
};

describe('seller access matrix', () => {
  it.each(rows)('$route ($handler) matches the contract', (row) => {
    const roles = metadata<string[]>(ROLES_KEY, row);
    const forbids = metadata<SellerForbidsOptions>(SELLER_FORBIDS_KEY, row);

    if (row.seller === 'owner') {
      expect(roles).toEqual(['OWNER']);
    } else {
      expect(roles).toBeUndefined();
    }
    expect(forbids).toEqual(row.forbids);
  });

  it('every handler of the covered controllers is listed in the matrix', () => {
    const controllers = [
      ProductsController,
      ReceiptsController,
      StocktakesController,
      SuppliersController,
      ReportsController,
      ReportQuestionsController,
      SalesController,
      UsersController,
    ];
    for (const controller of controllers) {
      const methods = Object.getOwnPropertyNames(controller.prototype).filter((name) => name !== 'constructor');
      const listed = rows.filter((row) => row.controller === controller).map((row) => row.handler);
      expect(listed.sort(), controller.name).toEqual(methods.sort());
    }
  });
});

describe('MCP access', () => {
  it.each([
    ['UsersController', UsersController],
    ['AuthController', AuthController],
    ['ReportQuestionsController', ReportQuestionsController],
  ])('AC-34: %s is marked @NoMcp()', (_name, controller) => {
    expect(reflector.get(NO_MCP_KEY, controller)).toBe(true);
  });

  it.each([
    ['ProductsController', ProductsController],
    ['SalesController', SalesController],
    ['ReportsController', ReportsController],
  ])('%s stays readable for MCP (no @NoMcp())', (_name, controller) => {
    expect(reflector.get(NO_MCP_KEY, controller)).toBeUndefined();
  });
});

describe('invoice recognition access', () => {
  it('AC-2: POST /receipts/recognize (recognize) is @NoMcp()', () => {
    const handler = (ReceiptsController.prototype as unknown as Record<string, () => unknown>).recognize;
    expect(reflector.getAllAndOverride(NO_MCP_KEY, [handler, ReceiptsController])).toBe(true);
  });
});

describe('public routes', () => {
  it('POST /errors/envelope (receive) is @Public()', () => {
    expect(reflector.get(IS_PUBLIC_KEY, EnvelopeController.prototype.receive)).toBe(true);
  });

  it('POST /errors/alerts/:secret (receive) is @Public()', () => {
    expect(reflector.get(IS_PUBLIC_KEY, AlertsController.prototype.receive)).toBe(true);
  });
});

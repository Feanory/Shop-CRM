import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  adjustment,
  costTotals,
  movementsAfter,
  stockAtCount,
  type CostLine,
  type TimedMovement,
} from './stocktake-math.js';
import { CreateStocktakeDto, ListStocktakesQueryDto, type UncountedAction } from './stocktakes.dto.js';

const DEFAULT_PAGE_SIZE = 50;

/** Posting a whole-store count touches every product; the default 5 s can be too short. */
const POST_TIMEOUT_MS = 60 * 1000;

/** Lines in shelf-walking order: by product name. */
const WITH_ITEMS = {
  items: { include: { product: true }, orderBy: [{ product: { name: 'asc' } }, { id: 'asc' }] },
} satisfies Prisma.StocktakeInclude;

/** Enough of a stocktake to find the movements made while it was counted. */
interface CountWindow {
  createdAt: Date;
  items: { productId: number }[];
}

@Injectable()
export class StocktakesService {
  constructor(private readonly prisma: PrismaService) {}

  /** One page of stocktakes, newest first, with the number of lines and of counted lines. */
  async list(query: ListStocktakesQueryDto = {}) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: Prisma.StocktakeWhereInput = {};
    if (query.status) {
      where.status = query.status;
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.stocktake.findMany({
        where,
        include: { _count: { select: { items: true } } },
        orderBy: { id: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.stocktake.count({ where }),
    ]);

    const countedById = await this.countedLines(rows.map((row) => row.id));
    const items = rows.map(({ _count, ...stocktake }) => ({
      ...stocktake,
      itemCount: _count.items,
      countedCount: countedById.get(stocktake.id) ?? 0,
    }));
    return { items, total, page, pageSize };
  }

  /**
   * The whole stocktake. While it is in progress, `expected` of every line is calculated
   * on the fly: the stock at the moment the line was counted. After posting it is stored.
   */
  async get(id: number) {
    const stocktake = await this.prisma.stocktake.findUnique({ where: { id }, include: WITH_ITEMS });
    if (!stocktake) {
      throw new NotFoundException(`Ревізію №${id} не знайдено`);
    }
    if (stocktake.status === 'POSTED') {
      return stocktake;
    }

    const movements = await this.movementsDuring(this.prisma, stocktake);
    const items = stocktake.items.map((item) => ({
      ...item,
      expected: stockAtCount(item.product.stock, movementsAfter(movements, item.productId, item.countedAt)),
    }));
    return { ...stocktake, items };
  }

  /**
   * Starts a stocktake. For a brand, a category or the whole store the lines are filled
   * with every active product in it, so nothing can be forgotten. Only one at a time.
   */
  async create(dto: CreateStocktakeDto) {
    const active = await this.prisma.stocktake.findFirst({ where: { status: 'IN_PROGRESS' }, select: { id: true } });
    if (active) {
      throw new BadRequestException(`Ревізію №${active.id} вже розпочато. Завершіть або видаліть її.`);
    }

    let productIds: number[] = [];
    const productWhere = productsInScope(dto);
    if (productWhere) {
      const products = await this.prisma.product.findMany({ where: productWhere, select: { id: true } });
      productIds = products.map((product) => product.id);
      if (productIds.length === 0) {
        throw new BadRequestException('Немає активних товарів для цієї ревізії');
      }
    }

    let scopeValue: string | null = null;
    if (dto.scope === 'BRAND' || dto.scope === 'CATEGORY') {
      scopeValue = dto.scopeValue ?? null;
    }
    const created = await this.prisma.stocktake.create({
      data: {
        scope: dto.scope,
        scopeValue,
        note: dto.note ?? null,
        items: { create: productIds.map((productId) => ({ productId })) },
      },
    });
    return this.get(created.id);
  }

  /** One scanned unit: +1 to the product's line, adding the line when the product is not listed yet. */
  async scan(id: number, barcode: string) {
    const product = await this.prisma.product.findUnique({ where: { barcode } });
    if (!product) {
      throw new NotFoundException(`Товар зі штрихкодом ${barcode} не знайдено`);
    }
    return this.changeCount(id, product.id, (current) => (current ?? 0) + 1);
  }

  /** Sets the exact counted amount; null marks the line as not counted again. */
  async setCount(id: number, productId: number, counted: number | null) {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) {
      throw new NotFoundException(`Товар ${productId} не знайдено`);
    }
    return this.changeCount(id, productId, () => counted);
  }

  /** Removes a line from a stocktake in progress, e.g. a product scanned by mistake. */
  async removeItem(id: number, productId: number) {
    await this.requireInProgress(this.prisma, id);
    await this.prisma.stocktakeItem.deleteMany({ where: { stocktakeId: id, productId } });
    return { deleted: true };
  }

  /** Cancels a stocktake in progress. Posted ones stay forever: they explain the stock. */
  async remove(id: number) {
    const deleted = await this.prisma.stocktake.deleteMany({ where: { id, status: 'IN_PROGRESS' } });
    if (deleted.count === 0) {
      await this.requireInProgress(this.prisma, id);
    }
    return { deleted: true };
  }

  /** Posts a stocktake: stock is set to the counted amounts, with an ADJUSTMENT movement per difference. */
  async post(id: number, uncounted: UncountedAction) {
    await this.prisma.$transaction((tx) => this.postWithin(tx, id, uncounted), { timeout: POST_TIMEOUT_MS });
    return this.get(id);
  }

  private async postWithin(tx: Prisma.TransactionClient, id: number, uncounted: UncountedAction) {
    const stocktake = await tx.stocktake.findUnique({ where: { id }, include: { items: { orderBy: { id: 'asc' } } } });
    if (!stocktake) {
      throw new NotFoundException(`Ревізію №${id} не знайдено`);
    }
    if (stocktake.items.length === 0) {
      throw new BadRequestException('У ревізії немає жодного товару');
    }

    const postedAt = new Date();
    // Only a stocktake in progress can be posted; the condition also stops two people posting it at once.
    const claimed = await tx.stocktake.updateMany({
      where: { id, status: 'IN_PROGRESS' },
      data: { status: 'POSTED', postedAt },
    });
    if (claimed.count === 0) {
      throw new BadRequestException('Ревізію вже проведено');
    }

    const movements = await this.movementsDuring(tx, stocktake);
    const products = await tx.product.findMany({
      where: { id: { in: stocktake.items.map((item) => item.productId) } },
    });
    const productsById = new Map(products.map((product) => [product.id, product]));
    const costLines: CostLine[] = [];

    for (const item of stocktake.items) {
      let counted = item.counted;
      let countedAt = item.countedAt;
      if (counted === null) {
        if (uncounted === 'KEEP') {
          continue;
        }
        // "Not found on the shelf" = counted as zero right now.
        counted = 0;
        countedAt = postedAt;
      }

      const product = productsById.get(item.productId);
      if (!product) {
        throw new NotFoundException(`Товар ${item.productId} не знайдено`);
      }
      const expected = stockAtCount(product.stock, movementsAfter(movements, item.productId, countedAt));
      const difference = adjustment(counted, expected);

      await tx.stocktakeItem.update({
        where: { id: item.id },
        data: { counted, countedAt, expected, unitCost: product.purchasePrice },
      });
      if (difference === 0) {
        continue;
      }

      // increment, not set: a sale in the same instant still takes its unit off.
      await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: difference } } });
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: 'ADJUSTMENT',
          quantity: difference,
          unitCost: product.purchasePrice,
          stocktakeId: id,
          note: `Ревізія №${id}`,
        },
      });
      costLines.push({ difference, unitCost: product.purchasePrice });
    }

    await tx.stocktake.update({ where: { id }, data: costTotals(costLines) });
  }

  /** Changes the count of one line in one transaction; creates the line when it is missing. */
  private changeCount(id: number, productId: number, nextCount: (current: number | null) => number | null) {
    return this.prisma.$transaction(async (tx) => {
      await this.requireInProgress(tx, id);
      const key = { stocktakeId_productId: { stocktakeId: id, productId } };
      const existing = await tx.stocktakeItem.findUnique({ where: key });
      const counted = nextCount(existing ? existing.counted : null);
      let countedAt: Date | null = null;
      if (counted !== null) {
        countedAt = new Date();
      }
      const item = await tx.stocktakeItem.upsert({
        where: key,
        create: { stocktakeId: id, productId, counted, countedAt },
        update: { counted, countedAt },
        include: { product: true },
      });
      return { item, addedOutsideScope: existing === null };
    });
  }

  /** Stock movements of the listed products since the stocktake started. */
  private movementsDuring(db: Prisma.TransactionClient, stocktake: CountWindow): Promise<TimedMovement[]> {
    const productIds = stocktake.items.map((item) => item.productId);
    if (productIds.length === 0) {
      return Promise.resolve([]);
    }
    return db.stockMovement.findMany({
      where: { productId: { in: productIds }, createdAt: { gt: stocktake.createdAt } },
      select: { productId: true, quantity: true, createdAt: true },
    });
  }

  /** Number of counted lines per stocktake. */
  private async countedLines(ids: number[]): Promise<Map<number, number>> {
    if (ids.length === 0) {
      return new Map();
    }
    const rows = await this.prisma.stocktakeItem.groupBy({
      by: ['stocktakeId'],
      where: { stocktakeId: { in: ids }, counted: { not: null } },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.stocktakeId, row._count._all]));
  }

  /** 404 when the stocktake is missing, 400 when it is already posted. */
  private async requireInProgress(db: Prisma.TransactionClient, id: number) {
    const stocktake = await db.stocktake.findUnique({ where: { id }, select: { status: true } });
    if (!stocktake) {
      throw new NotFoundException(`Ревізію №${id} не знайдено`);
    }
    if (stocktake.status !== 'IN_PROGRESS') {
      throw new BadRequestException('Ревізію вже проведено, її не можна змінити');
    }
  }
}

/** Products a new stocktake starts with; null for a custom one that starts empty. */
function productsInScope(dto: CreateStocktakeDto): Prisma.ProductWhereInput | null {
  if (dto.scope === 'ALL') {
    return { isActive: true };
  }
  if (dto.scope === 'BRAND') {
    return { isActive: true, brand: dto.scopeValue };
  }
  if (dto.scope === 'CATEGORY') {
    return { isActive: true, category: dto.scopeValue };
  }
  return null;
}

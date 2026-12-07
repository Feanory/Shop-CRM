import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { SaleReturn } from '@crm/shared';
import { Prisma } from '../generated/prisma/client.js';
import { ErrorReporter } from '../error-tracking/error-reporter.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FiscalService } from './fiscal.service.js';
import { lineAmount, refundAmount } from './return-amount.js';
import { validateReturnRequest, type ValidatedReturnRequest } from './return-request.js';

const WITH_ITEMS = {
  items: { include: { saleItem: { include: { product: true } } }, orderBy: { id: 'asc' } },
  user: { select: { name: true } },
} satisfies Prisma.SaleReturnInclude;

type SaleReturnWithItems = Prisma.SaleReturnGetPayload<{ include: typeof WITH_ITEMS }>;

interface LockedSaleItem {
  id: number;
  quantity: number;
  returnedQuantity: number;
}

interface ReturnLine {
  saleItemId: number;
  productId: number;
  quantity: number;
  amount: Prisma.Decimal;
  unitCost: Prisma.Decimal;
}

type SaleWithItems = Prisma.SaleGetPayload<{ include: { items: { include: { product: true } } } }>;

const sumAmounts = (lines: ReturnLine[]): Prisma.Decimal => {
  let total = new Prisma.Decimal(0);
  for (const line of lines) {
    total = total.add(line.amount);
  }
  return total;
};

const toContract = (saleReturn: SaleReturnWithItems): SaleReturn => {
  return {
    id: saleReturn.id,
    saleId: saleReturn.saleId,
    createdAt: saleReturn.createdAt.toISOString(),
    total: new Prisma.Decimal(saleReturn.total).toFixed(2),
    paymentMethod: saleReturn.paymentMethod,
    fiscalStatus: saleReturn.fiscalStatus,
    fiscalId: saleReturn.fiscalId,
    comment: saleReturn.comment,
    userName: saleReturn.user ? saleReturn.user.name : null,
    items: saleReturn.items.map((item) => ({
      saleItemId: item.saleItemId,
      productName: item.saleItem.product.name,
      quantity: item.quantity,
      amount: new Prisma.Decimal(item.amount).toFixed(2),
    })),
  };
};

@Injectable()
export class SaleReturnsService {
  private readonly logger = new Logger(SaleReturnsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fiscal: FiscalService,
    private readonly reporter: ErrorReporter,
  ) {}

  /**
   * 1. Validates the request shape.
   * 2. Saves the return, stock and movements in one DB transaction.
   * 3. Then fiscalizes it. A PRRO outage must not lose the return, so failures only mark it FAILED.
   */
  async create(saleId: number, body: unknown, userId: number | null): Promise<SaleReturn> {
    const request = validateReturnRequest(body);
    const saved = await this.saveReturn(saleId, request, userId);
    return this.fiscalize(saved.id);
  }

  async saveReturn(
    saleId: number,
    request: ValidatedReturnRequest,
    userId: number | null,
  ): Promise<{ id: number }> {
    return this.prisma.$transaction(async (tx) => {
      const sale = await this.findReturnableSale(tx, saleId);

      // Lock the lines so concurrent returns of the same sale run one after another.
      // returnedQuantity is read only after the lock is taken.
      const locked = await tx.$queryRaw<LockedSaleItem[]>`
        SELECT "id", "quantity", "returnedQuantity" FROM "SaleItem" WHERE "saleId" = ${saleId} FOR UPDATE`;

      const lines = this.buildReturnLines(sale, locked, request);
      const total = sumAmounts(lines);

      const saleReturn = await tx.saleReturn.create({
        data: {
          saleId,
          userId,
          total,
          paymentMethod: sale.paymentMethod,
          comment: request.comment,
          items: {
            create: lines.map((line) => ({
              saleItemId: line.saleItemId,
              quantity: line.quantity,
              amount: line.amount,
              unitCost: line.unitCost,
            })),
          },
        },
      });

      for (const line of lines) {
        await this.restockLine(tx, { saleId, returnId: saleReturn.id, comment: request.comment, line });
      }

      return { id: saleReturn.id };
    });
  }

  private async findReturnableSale(tx: Prisma.TransactionClient, saleId: number) {
    const sale = await tx.sale.findUnique({
      where: { id: saleId },
      include: { items: { include: { product: true } } },
    });
    if (!sale) {
      throw new NotFoundException(`Чек №${saleId} не знайдено`);
    }
    if (sale.source !== 'POS') {
      throw new BadRequestException('Повернення можливе лише для чеків каси');
    }
    return sale;
  }

  private buildReturnLines(
    sale: SaleWithItems,
    locked: LockedSaleItem[],
    request: ValidatedReturnRequest,
  ): ReturnLine[] {
    for (const requested of request.items) {
      const inSale = sale.items.some((item) => item.id === requested.saleItemId);
      const inLocked = locked.some((item) => item.id === requested.saleItemId);
      if (!inSale || !inLocked) {
        throw new BadRequestException('Позиція не з цього чека');
      }
    }

    const lines: ReturnLine[] = [];
    for (const requested of request.items) {
      const saleItem = sale.items.find((item) => item.id === requested.saleItemId);
      const lockedItem = locked.find((item) => item.id === requested.saleItemId);
      if (!saleItem || !lockedItem) {
        throw new BadRequestException('Позиція не з цього чека');
      }
      const name = saleItem.product.name;
      const available = lockedItem.quantity - lockedItem.returnedQuantity;
      if (available === 0) {
        throw new ConflictException(`Товар "${name}" уже повернено повністю`);
      }
      if (requested.quantity > available) {
        throw new ConflictException(`Можна повернути не більше ${available} шт. товару "${name}"`);
      }
      const amount = refundAmount({
        lineAmount: lineAmount(saleItem.price, saleItem.quantity, saleItem.discount),
        sold: saleItem.quantity,
        returnedBefore: lockedItem.returnedQuantity,
        quantity: requested.quantity,
      });
      lines.push({
        saleItemId: saleItem.id,
        productId: saleItem.productId,
        quantity: requested.quantity,
        amount,
        unitCost: saleItem.unitCost,
      });
    }
    return lines;
  }

  private async restockLine(
    tx: Prisma.TransactionClient,
    params: { saleId: number; returnId: number; comment: string | null; line: ReturnLine },
  ) {
    const { saleId, returnId, comment, line } = params;
    await tx.saleItem.update({
      where: { id: line.saleItemId },
      data: { returnedQuantity: { increment: line.quantity } },
    });
    await tx.product.update({
      where: { id: line.productId },
      data: { stock: { increment: line.quantity } },
    });
    await tx.stockMovement.create({
      data: {
        productId: line.productId,
        type: 'RETURN',
        quantity: line.quantity,
        unitCost: line.unitCost,
        saleId,
        returnId,
        note: comment,
      },
    });
  }

  private async fiscalize(returnId: number): Promise<SaleReturn> {
    let fiscalStatus: 'FISCALIZED' | 'SKIPPED' | 'FAILED' = 'FAILED';
    let fiscalId: string | null = null;
    try {
      const result = await this.fiscal.fiscalizeReturn({ id: returnId });
      fiscalStatus = result.status;
      fiscalId = result.fiscalId;
    } catch (error) {
      this.logger.error(
        `Fiscalization of return ${returnId} failed`,
        error instanceof Error ? error.stack : String(error),
      );
      this.reporter.warn('Fiscalization failed', error, { kind: 'return', number: String(returnId) });
    }
    const updated = await this.prisma.saleReturn.update({
      where: { id: returnId },
      data: { fiscalStatus, fiscalId },
      include: WITH_ITEMS,
    });
    return toContract(updated);
  }
}

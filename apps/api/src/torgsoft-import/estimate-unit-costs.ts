import { Prisma } from '../generated/prisma/client.js';
import type { DailyTrade } from './read-trade-report.js';
import type { TorgsoftSaleLine } from './torgsoft-sales.js';

/**
 * Where a line's cost came from:
 * - product: the product's current purchase price;
 * - trade-report: the day's cost from the Torgsoft trade report, minus what the known products cost;
 * - average: the average cost share of revenue (days not covered by the trade report).
 */
export type CostSource = 'product' | 'trade-report' | 'average';

export interface CostedSaleLine extends TorgsoftSaleLine {
  unitCost: Prisma.Decimal;
  costSource: CostSource;
}

/**
 * The sales report has no cost, and many sold products are no longer in stock, so we do not know theirs.
 * Products we have keep their purchase price. For the rest, the cost left over from the trade report's
 * daily cost is spread over them in proportion to what was paid, so daily totals match Torgsoft.
 * Unit costs are rounded to kopecks, so a day can differ from Torgsoft by a few kopecks.
 */
export function estimateUnitCosts(
  lines: TorgsoftSaleLine[],
  productCosts: Map<string, Prisma.Decimal>,
  tradeDays: Map<string, DailyTrade>,
): CostedSaleLine[] {
  const averageRatio = averageCostRatio(lines, productCosts, tradeDays);
  const ratioByDay = new Map<string, Prisma.Decimal>();
  for (const [day, dayLines] of groupByDay(lines)) {
    const ratio = tradeReportRatio(dayLines, productCosts, tradeDays.get(day));
    if (ratio) {
      ratioByDay.set(day, ratio);
    }
  }

  return lines.map((line) => {
    const productCost = productCosts.get(line.sku);
    if (productCost) {
      return { ...line, unitCost: productCost, costSource: 'product' };
    }

    let ratio = averageRatio;
    let costSource: CostSource = 'average';
    const dayRatio = ratioByDay.get(line.day);
    if (dayRatio) {
      ratio = dayRatio;
      costSource = 'trade-report';
    }
    if (!ratio) {
      throw new Error(`No cost for "${line.title}": no trade report and no known product costs to average`);
    }
    const unitCost = line.paid.div(line.quantity).mul(ratio).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    return { ...line, unitCost, costSource };
  });
}

/** Cost per 1 UAH paid for the day's unknown products, or null if the trade report cannot tell. */
function tradeReportRatio(
  dayLines: TorgsoftSaleLine[],
  productCosts: Map<string, Prisma.Decimal>,
  trade: DailyTrade | undefined,
): Prisma.Decimal | null {
  if (!trade) {
    return null;
  }

  let knownCost = new Prisma.Decimal(0);
  let unknownPaid = new Prisma.Decimal(0);
  for (const line of dayLines) {
    const productCost = productCosts.get(line.sku);
    if (productCost) {
      knownCost = knownCost.add(productCost.mul(line.quantity));
    } else {
      unknownPaid = unknownPaid.add(line.paid);
    }
  }

  const leftover = trade.cost.sub(knownCost);
  // Current prices of known products can exceed what Torgsoft counted; then the day tells us nothing.
  if (unknownPaid.lte(0) || leftover.lte(0)) {
    return null;
  }
  return leftover.div(unknownPaid);
}

/** Cost share of revenue: from the trade report if we have it, otherwise from the products we know. */
function averageCostRatio(
  lines: TorgsoftSaleLine[],
  productCosts: Map<string, Prisma.Decimal>,
  tradeDays: Map<string, DailyTrade>,
): Prisma.Decimal | null {
  let cost = new Prisma.Decimal(0);
  let revenue = new Prisma.Decimal(0);
  if (tradeDays.size > 0) {
    for (const trade of tradeDays.values()) {
      cost = cost.add(trade.cost);
      revenue = revenue.add(trade.revenue);
    }
  } else {
    for (const line of lines) {
      const productCost = productCosts.get(line.sku);
      if (productCost) {
        cost = cost.add(productCost.mul(line.quantity));
        revenue = revenue.add(line.paid);
      }
    }
  }

  if (revenue.lte(0)) {
    return null;
  }
  return cost.div(revenue);
}

function groupByDay(lines: TorgsoftSaleLine[]): Map<string, TorgsoftSaleLine[]> {
  const byDay = new Map<string, TorgsoftSaleLine[]>();
  for (const line of lines) {
    const dayLines = byDay.get(line.day);
    if (dayLines) {
      dayLines.push(line);
    } else {
      byDay.set(line.day, [line]);
    }
  }
  return byDay;
}

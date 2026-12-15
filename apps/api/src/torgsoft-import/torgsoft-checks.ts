import { Prisma } from '../generated/prisma/client.js';
import type { TorgsoftSaleLine } from './torgsoft-sales.js';

/** One Torgsoft receipt ("Check No. 350") with its lines and totals. */
export interface TorgsoftCheck<Line extends TorgsoftSaleLine = TorgsoftSaleLine> {
  checkNumber: number;
  day: string;
  lines: Line[];
  /** Sum of shelf prices. */
  subtotal: Prisma.Decimal;
  /** What was paid; subtotal - total is the discount. */
  total: Prisma.Decimal;
}

/** Groups report lines into checks, ordered by check number. */
export function groupChecks<Line extends TorgsoftSaleLine>(lines: Line[]): TorgsoftCheck<Line>[] {
  const byNumber = new Map<number, TorgsoftCheck<Line>>();
  for (const line of lines) {
    let check = byNumber.get(line.checkNumber);
    if (!check) {
      check = {
        checkNumber: line.checkNumber,
        day: line.day,
        lines: [],
        subtotal: new Prisma.Decimal(0),
        total: new Prisma.Decimal(0),
      };
      byNumber.set(line.checkNumber, check);
    }
    // Check numbers are unique within a report; the same number on another day means they restarted.
    if (check.day !== line.day) {
      throw new Error(`Check №${line.checkNumber} appears on ${check.day} and ${line.day}`);
    }
    check.lines.push(line);
    check.subtotal = check.subtotal.add(line.price.mul(line.quantity));
    check.total = check.total.add(line.paid);
  }

  return [...byNumber.values()].sort((a, b) => a.checkNumber - b.checkNumber);
}

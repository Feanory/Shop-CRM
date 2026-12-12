import { Injectable } from '@nestjs/common';
import { escapeLike } from '../../prisma/like-pattern.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { classifyFound, normalizeText, type LineMatch, type MatchedProduct } from './line-matching.js';
import type { ParsedLine } from './recognition-response.js';

const FIND_LIMIT = 6;

const PRODUCT_SELECT = { id: true, name: true, sku: true } as const;

@Injectable()
export class LineMatchingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async matchLines(supplierId: number, lines: ParsedLine[]): Promise<LineMatch[]> {
    const remembered = await this.loadMemory(supplierId, lines);
    const translations = await this.loadTranslations(lines);

    const results: LineMatch[] = [];
    for (const line of lines) {
      const fromMemory = line.itemNo === null ? undefined : remembered.get(line.itemNo);
      if (fromMemory) {
        results.push({ status: 'memory', product: fromMemory, candidates: [] });
        continue;
      }

      let typeUk = line.typeUk;
      if (line.type !== null) {
        const stored = translations.get(normalizeText(line.type));
        if (stored !== undefined) {
          typeUk = stored;
        }
      }
      if (line.scent === null || typeUk === null) {
        results.push({ status: 'notFound', product: null, candidates: [] });
        continue;
      }
      results.push(classifyFound(await this.findByName(line.scent, typeUk)));
    }
    return results;
  }

  private async loadMemory(supplierId: number, lines: ParsedLine[]): Promise<Map<string, MatchedProduct>> {
    const itemNos = lines.flatMap((line) => (line.itemNo === null ? [] : [line.itemNo]));
    const result = new Map<string, MatchedProduct>();
    if (itemNos.length === 0) {
      return result;
    }
    const rows = await this.prisma.supplierItemMatch.findMany({
      where: { supplierId, itemNo: { in: itemNos }, product: { isActive: true } },
      select: { itemNo: true, product: { select: PRODUCT_SELECT } },
    });
    for (const row of rows) {
      result.set(row.itemNo, row.product);
    }
    return result;
  }

  private async loadTranslations(lines: ParsedLine[]): Promise<Map<string, string>> {
    const sources = lines.flatMap((line) => (line.type === null ? [] : [normalizeText(line.type)]));
    const result = new Map<string, string>();
    if (sources.length === 0) {
      return result;
    }
    const rows = await this.prisma.productTypeTranslation.findMany({ where: { source: { in: sources } } });
    for (const row of rows) {
      result.set(row.source, row.target);
    }
    return result;
  }

  private findByName(scent: string, typeUk: string): Promise<MatchedProduct[]> {
    const scentPattern = `%${escapeLike(normalizeText(scent))}%`;
    const typePattern = `%${escapeLike(normalizeText(typeUk))}%`;
    // The regex is a bound parameter: a literal '\s' in a template string would lose its backslash.
    const whitespace = '\\s+';
    return this.prisma.$queryRaw<MatchedProduct[]>`
      SELECT id, name, sku FROM "Product"
      WHERE "isActive" = true
        AND regexp_replace(lower(name), ${whitespace}, ' ', 'g') LIKE ${scentPattern}
        AND regexp_replace(lower(name), ${whitespace}, ' ', 'g') LIKE ${typePattern}
      ORDER BY name
      LIMIT ${FIND_LIMIT}`;
  }
}

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsString, Max, Min } from 'class-validator';

export const REPORT_GROUPS = ['brand', 'category'] as const;
export type ReportGroup = (typeof REPORT_GROUPS)[number];

export const MOVEMENT_TYPES = ['RECEIPT', 'SALE', 'WRITE_OFF', 'ADJUSTMENT', 'RETURN'] as const;
export type MovementTypeFilter = (typeof MOVEMENT_TYPES)[number];

/** Report period; both ends optional (defaults: start of today .. now). */
export class PeriodQueryDto {
  @IsOptional() @IsISO8601() from?: string;
  @IsOptional() @IsISO8601() to?: string;
}

export class GroupQueryDto {
  @IsOptional() @IsIn(REPORT_GROUPS) groupBy?: ReportGroup;
}

export class GroupedPeriodQueryDto extends PeriodQueryDto {
  @IsOptional() @IsIn(REPORT_GROUPS) groupBy?: ReportGroup;
}

export class MovementsQueryDto extends PeriodQueryDto {
  @IsOptional() @IsIn(MOVEMENT_TYPES) type?: MovementTypeFilter;
}

export class OrderListQueryDto {
  /** How many days of sales the order should cover. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90) days?: number;
  @IsOptional() @IsString() brand?: string;
}

export class DeadStockQueryDto {
  /** Products without sales for at least this many days. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(3650) days?: number;
}

import { Type } from 'class-transformer';
import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export const STOCKTAKE_STATUSES = ['IN_PROGRESS', 'POSTED'] as const;
export type StocktakeStatus = (typeof STOCKTAKE_STATUSES)[number];

export const STOCKTAKE_SCOPES = ['ALL', 'BRAND', 'CATEGORY', 'CUSTOM'] as const;
export type StocktakeScope = (typeof STOCKTAKE_SCOPES)[number];

/** What to do with lines nobody counted: ZERO = the goods are gone, KEEP = leave their stock as is. */
export const UNCOUNTED_ACTIONS = ['ZERO', 'KEEP'] as const;
export type UncountedAction = (typeof UNCOUNTED_ACTIONS)[number];

export const MAX_PAGE_SIZE = 200;
export const MAX_COUNT = 1_000_000;

/** Body of POST /stocktakes. */
export class CreateStocktakeDto {
  @IsIn(STOCKTAKE_SCOPES) scope: StocktakeScope;
  /** Brand or category name; required for those scopes. */
  @ValidateIf((dto: CreateStocktakeDto) => dto.scope === 'BRAND' || dto.scope === 'CATEGORY')
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  scopeValue?: string | null;
  @IsOptional() @IsString() @MaxLength(1000) note?: string | null;
}

/** Body of POST /stocktakes/:id/scan: one scanned unit. */
export class ScanDto {
  @IsString() @IsNotEmpty() @MaxLength(100) barcode: string;
}

/** Body of PUT /stocktakes/:id/items/:productId. null clears the count. */
export class SetCountDto {
  @ValidateIf((dto: SetCountDto) => dto.counted !== null)
  @IsInt()
  @Min(0)
  @Max(MAX_COUNT)
  counted: number | null;
}

/** Body of POST /stocktakes/:id/post. */
export class PostStocktakeDto {
  @IsIn(UNCOUNTED_ACTIONS) uncounted: UncountedAction;
}

/** GET /stocktakes query string. Numbers arrive as strings, hence @Type. */
export class ListStocktakesQueryDto {
  @IsOptional() @IsIn(STOCKTAKE_STATUSES) status?: StocktakeStatus;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_PAGE_SIZE) pageSize?: number;
}

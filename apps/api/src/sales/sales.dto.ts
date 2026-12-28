import type { SalesChannel } from '@crm/shared';
import { Type } from 'class-transformer';
import {
  Allow,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const SALES_CHANNELS: SalesChannel[] = ['INSTAGRAM', 'HOROSHOP'];
const MAX_UNIT_PRICE = 999999.99;

/** Like IsOptional, but null is refused: the prices are compared and counted, so null must not reach them. */
const IsOptionalNotNull = () => ValidateIf((_dto: object, value: unknown) => value !== undefined);

export class SaleItemDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
  /** The base price the till showed. */
  @IsOptionalNotNull() @IsNumber() @Min(0) basePrice?: number;
  /** Price of one unit typed by hand. */
  @IsOptionalNotNull() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(MAX_UNIT_PRICE) unitPrice?: number;
  /** Line discount in hryvnias. */
  @IsOptional() @IsNumber() @Min(0) discount?: number;
  /** Line discount in percent of price × quantity. */
  @IsOptional() @IsNumber() @Min(0) @Max(100) discountPercent?: number;
}

export class CreateSaleDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @IsOptional() @IsIn(SALES_CHANNELS) channel?: SalesChannel;
  /** The surcharge percent the till showed. */
  @ValidateIf((dto: CreateSaleDto) => dto.channel === 'HOROSHOP')
  @IsNumber()
  @Min(0)
  @Max(100)
  surchargePercent?: number;

  @IsIn(['CASH', 'CARD']) paymentMethod: 'CASH' | 'CARD';
  @IsOptional() @IsString() customerPhone?: string;
  /** Receipt discount in hryvnias. */
  @IsOptional() @IsNumber() @Min(0) discount?: number;
  /** Receipt discount in percent of the subtotal; the API rounds the amount to kopecks. */
  @IsOptional() @IsNumber() @Min(0) @Max(100) discountPercent?: number;
}

export class UpdateSaleChannelDto {
  @IsIn(SALES_CHANNELS) channel: SalesChannel;
}

/**
 * Body of POST /sales/:id/returns. Fields are only whitelisted here; their content is
 * validated by return-request.ts so the client gets one Ukrainian error message.
 */
export class CreateSaleReturnDto {
  @Allow() items: unknown;
  @Allow() comment?: unknown;
}

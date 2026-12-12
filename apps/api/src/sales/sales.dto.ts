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
  ValidateNested,
} from 'class-validator';

export class SaleItemDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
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

  @IsIn(['CASH', 'CARD']) paymentMethod: 'CASH' | 'CARD';
  @IsOptional() @IsString() customerPhone?: string;
  /** Receipt discount in hryvnias. */
  @IsOptional() @IsNumber() @Min(0) discount?: number;
  /** Receipt discount in percent of the subtotal; the API rounds the amount to kopecks. */
  @IsOptional() @IsNumber() @Min(0) @Max(100) discountPercent?: number;
}

/**
 * Body of POST /sales/:id/returns. Fields are only whitelisted here; their content is
 * validated by return-request.ts so the client gets one Ukrainian error message.
 */
export class CreateSaleReturnDto {
  @Allow() items: unknown;
  @Allow() comment?: unknown;
}

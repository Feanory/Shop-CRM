import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class SaleItemDto {
  @IsInt() productId: number;
  @IsInt() @IsPositive() quantity: number;
}

export class CreateSaleDto {
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => SaleItemDto)
  items: SaleItemDto[];

  @IsIn(['CASH', 'CARD']) paymentMethod: 'CASH' | 'CARD';
  @IsOptional() @IsString() customerPhone?: string;
  @IsOptional() @IsNumber() @Min(0) discount?: number;
}

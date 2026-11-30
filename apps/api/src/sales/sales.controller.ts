import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { parseStoreDate } from './store-date.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { CreateSaleDto, CreateSaleReturnDto } from './sales.dto.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
export class SalesController {
  constructor(
    private readonly sales: SalesService,
    private readonly saleReturns: SaleReturnsService,
  ) {}

  @Post(':id/returns')
  createReturn(@Param('id', ParseIntPipe) id: number, @Body() body: CreateSaleReturnDto) {
    return this.saleReturns.create(id, body);
  }

  @Post()
  create(@Body() dto: CreateSaleDto) {
    return this.sales.create(dto);
  }

  @Get()
  list(@Query('date') date?: string) {
    return this.sales.list(parseStoreDate(date));
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.sales.get(id);
  }
}

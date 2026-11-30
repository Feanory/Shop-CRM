import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { parseStoreDate } from './store-date.js';
import { CreateSaleDto } from './sales.dto.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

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

import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import type { CurrentUser as CurrentUserType } from '@crm/shared';
import { CurrentUser } from '../auth/auth.decorators.js';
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
  createReturn(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateSaleReturnDto,
    @CurrentUser() user: CurrentUserType,
  ) {
    return this.saleReturns.create(id, body, user.id);
  }

  @Post()
  create(@Body() dto: CreateSaleDto, @CurrentUser() user: CurrentUserType) {
    return this.sales.create(dto, user.id);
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

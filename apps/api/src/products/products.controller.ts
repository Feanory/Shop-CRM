import { Roles, SellerForbids } from '../auth/auth.decorators.js';
import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import {
  CreateProductDto,
  CreateReceiptDto,
  InventoryDto,
  ListProductsQueryDto,
  UpdateProductDto,
  WriteOffDto,
} from './products.dto.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  /** Paged list: ?q=&brand=&category=&stock=&status=&sort=&order=&page=&pageSize= */
  @SellerForbids({ query: { sort: 'purchasePrice' } })
  @Get()
  list(@Query() query: ListProductsQueryDto) {
    return this.products.list(query);
  }

  @Get('filter-options')
  filterOptions() {
    return this.products.filterOptions();
  }

  @Get(':id/movements')
  movements(@Param('id', ParseIntPipe) id: number) {
    return this.products.movements(id);
  }

  @Post(':id/write-off')
  writeOff(@Param('id', ParseIntPipe) id: number, @Body() dto: WriteOffDto) {
    return this.products.writeOff(id, dto);
  }

  @Roles('OWNER')
  @Post(':id/inventory')
  inventory(@Param('id', ParseIntPipe) id: number, @Body() dto: InventoryDto) {
    return this.products.inventory(id, dto);
  }

  @Get('barcode/:code')
  byBarcode(@Param('code') code: string) {
    return this.products.findByBarcode(code);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.products.get(id);
  }

  @SellerForbids({ body: ['purchasePrice', 'invoiceLine'] })
  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.products.create(dto);
  }

  @SellerForbids({ body: ['purchasePrice'] })
  @Patch(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateProductDto) {
    return this.products.update(id, dto);
  }

  @Roles('OWNER')
  @Post('receipts')
  receive(@Body() dto: CreateReceiptDto) {
    return this.products.receive(dto);
  }
}

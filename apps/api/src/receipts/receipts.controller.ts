import { Roles } from '../auth/auth.decorators.js';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import { ListReceiptsQueryDto, SaveReceiptDto } from './receipts.dto.js';
import { ReceiptsService } from './receipts.service.js';

/** Goods receipts: drafts are edited freely, posting changes the stock. */
@Roles('OWNER')
@Controller('receipts')
export class ReceiptsController {
  constructor(private readonly receipts: ReceiptsService) {}

  /** Paged list: ?status=DRAFT|POSTED&page=&pageSize= */
  @Get()
  list(@Query() query: ListReceiptsQueryDto) {
    return this.receipts.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.get(id);
  }

  @Post()
  create(@Body() dto: SaveReceiptDto) {
    return this.receipts.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: SaveReceiptDto) {
    return this.receipts.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.remove(id);
  }

  @Post(':id/post')
  post(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.post(id);
  }
}

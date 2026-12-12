import { Roles } from '../auth/auth.decorators.js';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, Put, Query } from '@nestjs/common';
import {
  CreateStocktakeDto,
  ListStocktakesQueryDto,
  PostStocktakeDto,
  ScanDto,
  SetCountDto,
} from './stocktakes.dto.js';
import { StocktakesService } from './stocktakes.service.js';

/** Stocktakes: count the goods, check the differences, post to fix the stock. */
@Roles('OWNER')
@Controller('stocktakes')
export class StocktakesController {
  constructor(private readonly stocktakes: StocktakesService) {}

  /** Paged list: ?status=IN_PROGRESS|POSTED&page=&pageSize= */
  @Get()
  list(@Query() query: ListStocktakesQueryDto) {
    return this.stocktakes.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.stocktakes.get(id);
  }

  @Post()
  create(@Body() dto: CreateStocktakeDto) {
    return this.stocktakes.create(dto);
  }

  @Post(':id/scan')
  scan(@Param('id', ParseIntPipe) id: number, @Body() dto: ScanDto) {
    return this.stocktakes.scan(id, dto.barcode);
  }

  @Put(':id/items/:productId')
  setCount(
    @Param('id', ParseIntPipe) id: number,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: SetCountDto,
  ) {
    return this.stocktakes.setCount(id, productId, dto.counted);
  }

  @Delete(':id/items/:productId')
  removeItem(@Param('id', ParseIntPipe) id: number, @Param('productId', ParseIntPipe) productId: number) {
    return this.stocktakes.removeItem(id, productId);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.stocktakes.remove(id);
  }

  @Post(':id/post')
  post(@Param('id', ParseIntPipe) id: number, @Body() dto: PostStocktakeDto) {
    return this.stocktakes.post(id, dto.uncounted);
  }
}

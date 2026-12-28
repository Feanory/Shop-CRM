import { Roles } from '../auth/auth.decorators.js';
import { Controller, Get, Query } from '@nestjs/common';
import {
  DeadStockQueryDto,
  GroupedPeriodQueryDto,
  GroupQueryDto,
  MovementsQueryDto,
  OrderListQueryDto,
  PeriodQueryDto,
} from './reports.dto.js';
import { OrderListService } from './order-list.service.js';
import { ReportsService } from './reports.service.js';

/** All period reports take ?from=&to= ISO dates and default to today. */
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly orderListService: OrderListService,
  ) {}

  /** What to reorder; ?days=14&brand=Kallos */
  @Roles('OWNER')
  @Get('order-list')
  orderList(@Query() query: OrderListQueryDto) {
    return this.orderListService.orderList(query.days, query.brand);
  }

  /** Products at or below their minStock. */
  @Roles('OWNER')
  @Get('low-stock')
  lowStock() {
    return this.reports.lowStock();
  }

  /** Revenue, number of receipts and top products. */
  @Get('summary')
  summary(@Query() query: PeriodQueryDto) {
    return this.reports.summary(query.from, query.to);
  }

  @Get('sales-by-day')
  salesByDay(@Query() query: PeriodQueryDto) {
    return this.reports.salesByDay(query.from, query.to);
  }

  /** Sale lines sold with a discount. */
  @Roles('OWNER')
  @Get('discounts')
  discounts(@Query() query: PeriodQueryDto) {
    return this.reports.discountedLines(query.from, query.to);
  }

  /** ?groupBy=brand|category */
  @Get('sales-by-group')
  salesByGroup(@Query() query: GroupedPeriodQueryDto) {
    return this.reports.salesByGroup(query.groupBy, query.from, query.to);
  }

  @Get('sales-by-channel')
  salesByChannel(@Query() query: PeriodQueryDto) {
    return this.reports.salesByChannel(query.from, query.to);
  }

  /** Current stock value; ?groupBy=brand|category */
  @Roles('OWNER')
  @Get('stock-value')
  stockValue(@Query() query: GroupQueryDto) {
    return this.reports.stockValue(query.groupBy);
  }

  /** ?type=WRITE_OFF|RECEIPT|... */
  @Roles('OWNER')
  @Get('movements')
  movements(@Query() query: MovementsQueryDto) {
    return this.reports.movements(query.from, query.to, query.type);
  }

  /** ?days=60 */
  @Roles('OWNER')
  @Get('dead-stock')
  deadStock(@Query() query: DeadStockQueryDto) {
    return this.reports.deadStock(query.days);
  }
}

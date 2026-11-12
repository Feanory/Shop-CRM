import { Controller, Get, Query } from '@nestjs/common';
import { ReportsService } from './reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Products at or below their minStock. */
  @Get('low-stock')
  lowStock() {
    return this.reports.lowStock();
  }

  /** Revenue, number of receipts and top products for a period (defaults to today). */
  @Get('summary')
  summary(@Query('from') from?: string, @Query('to') to?: string) {
    return this.reports.summary(from, to);
  }
}

import { Module } from '@nestjs/common';
import { OrderListService } from './order-list.service.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';

@Module({
  controllers: [ReportsController],
  providers: [ReportsService, OrderListService],
  exports: [ReportsService, OrderListService],
})
export class ReportsModule {}

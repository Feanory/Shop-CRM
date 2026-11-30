import { Module } from '@nestjs/common';
import { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  controllers: [SalesController],
  providers: [SalesService, SaleReturnsService, FiscalService],
})
export class SalesModule {}

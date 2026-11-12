import { Module } from '@nestjs/common';
import { FiscalService } from './fiscal.service.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  controllers: [SalesController],
  providers: [SalesService, FiscalService],
})
export class SalesModule {}

import { Module } from '@nestjs/common';
import { FiscalService } from './fiscal.service';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  controllers: [SalesController],
  providers: [SalesService, FiscalService],
})
export class SalesModule {}

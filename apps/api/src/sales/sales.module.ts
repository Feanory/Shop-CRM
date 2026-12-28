import { Module } from '@nestjs/common';
import { ChannelSurchargeController } from './channel-surcharge.controller.js';
import { ChannelSurchargeService } from './channel-surcharge.service.js';
import { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  controllers: [SalesController, ChannelSurchargeController],
  providers: [SalesService, SaleReturnsService, FiscalService, ChannelSurchargeService],
})
export class SalesModule {}

import { Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { AiSalesService } from './ai-sales.service.js';
import { AiToolsService } from './ai-tools.js';
import { GeminiModule } from './gemini.module.js';
import { ReportQuestionsController } from './report-questions.controller.js';
import { ReportQuestionsService } from './report-questions.service.js';

@Module({
  imports: [ReportsModule, ProductsModule, GeminiModule],
  controllers: [ReportQuestionsController],
  providers: [AiSalesService, AiToolsService, ReportQuestionsService],
  exports: [GeminiModule],
})
export class ReportQuestionsModule {}

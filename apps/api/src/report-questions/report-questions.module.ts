import { Logger, Module } from '@nestjs/common';
import { ProductsModule } from '../products/products.module.js';
import { ReportsModule } from '../reports/reports.module.js';
import { AiSalesService } from './ai-sales.service.js';
import { AiToolsService } from './ai-tools.js';
import { readGeminiConfig } from './gemini-config.js';
import { createGeminiClient, GEMINI_CLIENT } from './gemini-client.js';
import { ReportQuestionsController } from './report-questions.controller.js';
import { ReportQuestionsService } from './report-questions.service.js';

@Module({
  imports: [ReportsModule, ProductsModule],
  controllers: [ReportQuestionsController],
  providers: [
    AiSalesService,
    AiToolsService,
    ReportQuestionsService,
    {
      // A factory, so the env is read after ConfigModule has loaded .env.
      provide: GEMINI_CLIENT,
      useFactory: () => {
        const logger = new Logger('Gemini');
        const config = readGeminiConfig(process.env, logger);
        return createGeminiClient({ config, fetch, logger });
      },
    },
  ],
  exports: [GEMINI_CLIENT],
})
export class ReportQuestionsModule {}

import { Module } from '@nestjs/common';
import { GeminiModule } from '../report-questions/gemini.module.js';
import { InvoiceRecognitionService } from './invoice-recognition/invoice-recognition.service.js';
import { LineMatchingRepository } from './invoice-recognition/line-matching.repository.js';
import { ReceiptsController } from './receipts.controller.js';
import { ReceiptsService } from './receipts.service.js';

@Module({
  imports: [GeminiModule],
  controllers: [ReceiptsController],
  providers: [ReceiptsService, InvoiceRecognitionService, LineMatchingRepository],
  exports: [ReceiptsService],
})
export class ReceiptsModule {}

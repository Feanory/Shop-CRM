import { NoMcp, Roles } from '../auth/auth.decorators.js';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { RecognizeInvoiceDto } from './invoice-recognition/invoice-recognition.dto.js';
import { InvoiceRecognitionService } from './invoice-recognition/invoice-recognition.service.js';
import { ListReceiptsQueryDto, SaveReceiptDto } from './receipts.dto.js';
import { ReceiptsService } from './receipts.service.js';

/** Goods receipts: drafts are edited freely, posting changes the stock. */
@Roles('OWNER')
@Controller('receipts')
export class ReceiptsController {
  constructor(
    private readonly receipts: ReceiptsService,
    private readonly invoiceRecognition: InvoiceRecognitionService,
  ) {}

  /** Reads invoice photos or a PDF with Gemini; nothing is saved. */
  @Post('recognize')
  @HttpCode(200)
  @NoMcp()
  async recognize(@Body() dto: RecognizeInvoiceDto) {
    await this.receipts.assertActiveSupplier(dto.supplierId);
    return this.invoiceRecognition.recognize(dto);
  }

  /** Paged list: ?status=DRAFT|POSTED&page=&pageSize= */
  @Get()
  list(@Query() query: ListReceiptsQueryDto) {
    return this.receipts.list(query);
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.get(id);
  }

  @Post()
  create(@Body() dto: SaveReceiptDto) {
    return this.receipts.create(dto);
  }

  @Put(':id')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: SaveReceiptDto) {
    return this.receipts.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.remove(id);
  }

  @Post(':id/post')
  post(@Param('id', ParseIntPipe) id: number) {
    return this.receipts.post(id);
  }
}

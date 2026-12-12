import { HttpException, Inject, Injectable, UnprocessableEntityException } from '@nestjs/common';
import type { RecognizeInvoiceFile, RecognizeInvoiceResponse } from '@crm/shared';
import { Prisma, type Product } from '../../generated/prisma/client.js';
import { GEMINI_MESSAGES, GeminiError } from '../../report-questions/gemini-errors.js';
import { GEMINI_CLIENT, type GeminiClient } from '../../report-questions/gemini-client.js';
import { dedupeLines } from './dedupe-lines.js';
import { calculateInvoiceCosts } from './invoice-costs.js';
import { LineMatchingRepository } from './line-matching.repository.js';
import { buildRecognitionNote } from './recognition-note.js';
import { RECOGNITION_RESPONSE_FORMAT, buildRecognitionInput } from './recognition-request.js';
import { parseRecognition } from './recognition-response.js';
import { INVOICE_SYSTEM_INSTRUCTION } from './system-instruction.js';

const TIMEOUT_MS = 90_000;
const MAX_HEADER_TEXT = 100;
const MAX_NAME = 200;

const OVERLOADED_MESSAGE = 'Gemini зараз перевантажений, спробуйте за хвилину';
const RECOGNITION_FAILED_MESSAGE = 'Не вдалося розпізнати накладну, спробуйте ще раз';
const NO_LINES_MESSAGE = 'Не вдалося знайти товари на зображеннях';

export interface RecognizeInvoiceInput {
  supplierId: number;
  rate: Prisma.Decimal | string;
  delivery?: Prisma.Decimal | string;
  files: RecognizeInvoiceFile[];
}

type RecognizedLineResult = Omit<RecognizeInvoiceResponse['lines'][number], 'product' | 'candidates'> & {
  product: Product | null;
  candidates: Product[];
};

/** Same as RecognizeInvoiceResponse, but products are Prisma rows (Decimal turns into a string in JSON). */
export type RecognizeInvoiceResult = Omit<RecognizeInvoiceResponse, 'lines'> & { lines: RecognizedLineResult[] };

const toDecimal = (value: Prisma.Decimal | string | undefined): Prisma.Decimal => {
  if (value === undefined) {
    return new Prisma.Decimal(0);
  }
  if (typeof value === 'string') {
    return new Prisma.Decimal(value.trim().replace(',', '.'));
  }
  return value;
};

const cut = (value: string | null, max: number): string | null => (value === null ? null : value.slice(0, max));

const mapGeminiError = (error: GeminiError): HttpException => {
  if (error.kind === 'notConfigured') {
    return new HttpException(GEMINI_MESSAGES.notConfigured, 503);
  }
  if (error.kind === 'keyRejected') {
    return new HttpException(GEMINI_MESSAGES.keyRejected, 502);
  }
  if (error.kind === 'overloaded') {
    return new HttpException(OVERLOADED_MESSAGE, 503);
  }
  return new HttpException(RECOGNITION_FAILED_MESSAGE, 502);
};

@Injectable()
export class InvoiceRecognitionService {
  constructor(
    @Inject(GEMINI_CLIENT) private readonly client: GeminiClient,
    private readonly repository: LineMatchingRepository,
  ) {}

  async recognize(input: RecognizeInvoiceInput): Promise<RecognizeInvoiceResult> {
    const rate = toDecimal(input.rate);
    const delivery = toDecimal(input.delivery);

    const steps = await this.askGemini(input.files);
    let parsed;
    try {
      parsed = parseRecognition(steps);
    } catch (error) {
      if (error instanceof GeminiError) {
        throw mapGeminiError(error);
      }
      throw error;
    }

    const lines = dedupeLines(parsed.lines);
    if (lines.length === 0) {
      throw new UnprocessableEntityException(NO_LINES_MESSAGE);
    }

    const costs = calculateInvoiceCosts({ lines, header: parsed.header, delivery, rate });
    const matches = await this.repository.matchLines(input.supplierId, lines);

    return {
      invoiceNumber: cut(parsed.header.orderNumber, MAX_HEADER_TEXT),
      note: buildRecognitionNote(rate, delivery),
      brand: cut(parsed.header.brand, MAX_HEADER_TEXT),
      linesSubtotal: costs.linesSum,
      expectedTotal: costs.expectedTotal,
      warnings: costs.warnings,
      lines: lines.map((line, index) => ({
        itemNo: line.itemNo,
        scent: line.scent,
        type: line.type,
        typeUk: cut(matches[index].typeUk ?? line.typeUk, MAX_NAME),
        quantity: line.quantity,
        unitCost: costs.unitCosts[index],
        status: matches[index].status,
        product: matches[index].product,
        candidates: matches[index].candidates,
      })),
    };
  }

  /** Tries the models in order with one shared timeout; only 429/5xx errors move on to the next model. */
  private async askGemini(files: RecognizeInvoiceFile[]): Promise<unknown[]> {
    // AbortSignal.timeout is not controlled by fake timers, so the timer is made by hand (unref: it never keeps Node alive).
    const controller = new AbortController();
    setTimeout(() => controller.abort(), TIMEOUT_MS).unref();
    const signal = controller.signal;
    const input = buildRecognitionInput(files);
    const models = this.client.models;

    for (let i = 0; i < models.length; i++) {
      try {
        const answer = await this.client.createInteraction({
          model: models[i],
          input,
          tools: [],
          systemInstruction: INVOICE_SYSTEM_INSTRUCTION,
          signal,
          responseFormat: RECOGNITION_RESPONSE_FORMAT,
        });
        return answer.steps;
      } catch (error) {
        if (!(error instanceof GeminiError)) {
          throw error;
        }
        if (error.fallbackMayHelp && i < models.length - 1) {
          continue;
        }
        throw mapGeminiError(error);
      }
    }
    throw new HttpException(RECOGNITION_FAILED_MESSAGE, 502);
  }
}

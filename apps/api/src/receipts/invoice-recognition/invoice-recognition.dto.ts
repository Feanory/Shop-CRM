import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  Matches,
  ValidateBy,
  ValidateNested,
} from 'class-validator';

const RATE_MESSAGE = 'Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми';
const DELIVERY_MESSAGE = 'Доставка має бути числом від 0, не більше 2 знаків після коми';
const FILES_MESSAGE = 'Можна до 10 зображень або один PDF, разом до 10 МБ';

export const MAX_FILES = 10;
export const MAX_TOTAL_BYTES = 10_485_760;
const PDF = 'application/pdf';
const MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', PDF];
// Flat pattern on purpose: a nested one overflows the stack on multi-megabyte strings.
const BASE64_CHARS = /^[A-Za-z0-9+/]*={0,2}$/;

const decodedBytes = (data: string): number => {
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return (data.length / 4) * 3 - padding;
};

const isBase64 = (value: unknown): boolean =>
  typeof value === 'string' && value.length > 0 && value.length % 4 === 0 && BASE64_CHARS.test(value);

const isRateInRange = (value: unknown): boolean => {
  if (typeof value !== 'string') {
    return false;
  }
  const rate = Number(value.replace(',', '.'));
  return rate >= 0.0001 && rate <= 1000;
};

/** Mixed PDFs and images, several PDFs, or more than 10 MB of files are not allowed. */
const isAllowedFileSet = (files: unknown): boolean => {
  if (!Array.isArray(files)) {
    return false;
  }
  let pdfCount = 0;
  let totalBytes = 0;
  for (const file of files) {
    if (file?.mimeType === PDF) {
      pdfCount += 1;
    }
    if (isBase64(file?.data)) {
      totalBytes += decodedBytes(file.data);
    }
  }
  if (pdfCount > 0 && files.length > 1) {
    return false;
  }
  return totalBytes <= MAX_TOTAL_BYTES;
};

export class RecognizeFileDto {
  @IsIn(MIME_TYPES, { message: FILES_MESSAGE }) mimeType: string;
  @ValidateBy({ name: 'isBase64Data', validator: { validate: isBase64 } }, { message: FILES_MESSAGE }) data: string;
}

/** Body of POST /receipts/recognize: the invoice photos or one PDF, as base64. */
export class RecognizeInvoiceDto {
  @IsInt() supplierId: number;

  @Matches(/^\d{1,4}([.,]\d{1,4})?$/, { message: RATE_MESSAGE })
  @ValidateBy({ name: 'isRateInRange', validator: { validate: isRateInRange } }, { message: RATE_MESSAGE })
  rate: string;

  @Matches(/^\d{1,6}([.,]\d{1,2})?$/, { message: DELIVERY_MESSAGE }) delivery: string = '0';

  @IsArray({ message: FILES_MESSAGE })
  @ArrayMinSize(1, { message: FILES_MESSAGE })
  @ArrayMaxSize(MAX_FILES, { message: FILES_MESSAGE })
  @ValidateBy({ name: 'isAllowedFileSet', validator: { validate: isAllowedFileSet } }, { message: FILES_MESSAGE })
  @ValidateNested({ each: true })
  @Type(() => RecognizeFileDto)
  files: RecognizeFileDto[];
}

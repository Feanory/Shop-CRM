import type { RecognizeInvoiceFile } from '@crm/shared';

const nullableString = { type: ['string', 'null'] };

const lineSchema = {
  type: 'object',
  properties: {
    image: { type: ['integer', 'null'] },
    itemNo: nullableString,
    scent: nullableString,
    type: nullableString,
    typeUk: nullableString,
    quantity: { type: ['integer', 'null'] },
    sum: nullableString,
  },
};

const headerSchema = {
  type: 'object',
  properties: {
    orderNumber: nullableString,
    brand: nullableString,
    subtotal: nullableString,
    tax: nullableString,
    orderDiscount: nullableString,
  },
};

export const RECOGNITION_RESPONSE_FORMAT = {
  type: 'text',
  mime_type: 'application/json',
  schema: {
    type: 'object',
    properties: {
      header: headerSchema,
      lines: { type: 'array', items: lineSchema },
    },
    required: ['header', 'lines'],
  },
};

export const buildRecognitionInput = (files: RecognizeInvoiceFile[]): Record<string, unknown>[] => {
  const content: Record<string, unknown>[] = [];
  files.forEach((file, index) => {
    if (file.mimeType === 'application/pdf') {
      content.push({ type: 'document', data: file.data, mime_type: file.mimeType });
      return;
    }
    content.push({ type: 'text', text: `Зображення ${index + 1}` });
    content.push({ type: 'image', data: file.data, mime_type: file.mimeType });
  });
  return [{ type: 'user_input', content }];
};

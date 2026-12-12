import { getInvoiceMimeType } from './invoiceFiles';

const MAX_IMAGES = 10;
const MAX_TOTAL_BYTES = 10_485_760;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
const PDF_TYPE = 'application/pdf';

const FILES_MESSAGE = 'Можна до 10 зображень або один PDF, разом до 10 МБ';
const RATE_MESSAGE = 'Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми';
const DELIVERY_MESSAGE = 'Доставка має бути числом від 0, не більше 2 знаків після коми';

/** Validation rules for the invoice recognition form: each returns an error text, or null when the value is fine. */
export const invoiceFormRules = {
  supplierId: (value: string | null) => (value ? null : 'Виберіть постачальника'),
  rate: (value: string) => {
    const text = value.trim().replace(',', '.');
    if (!/^\d+(\.\d{1,4})?$/.test(text)) {
      return RATE_MESSAGE;
    }
    const rate = Number(text);
    if (rate < 0.0001 || rate > 1000) {
      return RATE_MESSAGE;
    }
    return null;
  },
  delivery: (value: string) => {
    const text = value.trim().replace(',', '.');
    if (!text) {
      return null;
    }
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) {
      return DELIVERY_MESSAGE;
    }
    return null;
  },
  files: (files: File[]) => {
    if (files.length === 0) {
      return FILES_MESSAGE;
    }
    const types = files.map(getInvoiceMimeType);
    const pdfCount = types.filter((type) => type === PDF_TYPE).length;
    const imageCount = types.filter((type) => type !== null && IMAGE_TYPES.includes(type)).length;
    const onlyPdf = pdfCount === 1 && files.length === 1;
    const onlyImages = imageCount === files.length && files.length <= MAX_IMAGES;
    if (!onlyPdf && !onlyImages) {
      return FILES_MESSAGE;
    }
    const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      return FILES_MESSAGE;
    }
    return null;
  },
};

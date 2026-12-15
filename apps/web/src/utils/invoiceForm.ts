import type { Language } from '@crm/shared';
import { i18n } from '../i18n';
import { getInvoiceMimeType } from './invoiceFiles';

const MAX_IMAGES = 10;
const MAX_TOTAL_BYTES = 10_485_760;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];
const PDF_TYPE = 'application/pdf';

/** Validation rules for the invoice recognition form: each returns an error text, or null when the value is fine. */
export const invoiceFormRules = (language: Language) => {
  const t = i18n.getFixedT(language);

  return {
    supplierId: (value: string | null) => (value ? null : t('errors.SUPPLIER_REQUIRED')),
    rate: (value: string) => {
      const text = value.trim().replace(',', '.');
      if (!/^\d+(\.\d{1,4})?$/.test(text)) {
        return t('errors.RATE_INVALID');
      }
      const rate = Number(text);
      if (rate < 0.0001 || rate > 1000) {
        return t('errors.RATE_INVALID');
      }
      return null;
    },
    delivery: (value: string) => {
      const text = value.trim().replace(',', '.');
      if (!text) {
        return null;
      }
      if (!/^\d{1,6}(\.\d{1,2})?$/.test(text)) {
        return t('errors.DELIVERY_INVALID');
      }
      return null;
    },
    files: (files: File[]) => {
      if (files.length === 0) {
        return t('errors.FILES_INVALID');
      }
      const types = files.map(getInvoiceMimeType);
      const pdfCount = types.filter((type) => type === PDF_TYPE).length;
      const imageCount = types.filter((type) => type !== null && IMAGE_TYPES.includes(type)).length;
      const onlyPdf = pdfCount === 1 && files.length === 1;
      const onlyImages = imageCount === files.length && files.length <= MAX_IMAGES;
      if (!onlyPdf && !onlyImages) {
        return t('errors.FILES_INVALID');
      }
      const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
      if (totalBytes > MAX_TOTAL_BYTES) {
        return t('errors.FILES_INVALID');
      }
      return null;
    },
  };
};

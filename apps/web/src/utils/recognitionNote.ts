import type { Language, RecognizeInvoiceResponse } from '@crm/shared';
import { i18n } from '../i18n';

/** The draft note for a recognised invoice, e.g. "Recognised: rate 41.25, delivery $12.00"; Ukrainian writes the rate with a comma. */
export const recognitionNote = (
  response: Pick<RecognizeInvoiceResponse, 'rate' | 'delivery'>,
  language: Language,
): string => {
  const rate = language === 'uk' ? response.rate.replace('.', ',') : response.rate;
  return i18n.getFixedT(language)('recognition.note', { rate, delivery: response.delivery });
};

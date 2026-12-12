import type {
  Page,
  Receipt,
  ReceiptListQuery,
  ReceiptSummary,
  RecognizeInvoiceRequest,
  RecognizeInvoiceResponse,
  SaveReceiptRequest,
} from '@crm/shared';
import { request } from './request';

const toQueryString = (query: ReceiptListQuery): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  if (!text) {
    return '';
  }
  return `?${text}`;
};

export const getReceipts = (query: ReceiptListQuery = {}): Promise<Page<ReceiptSummary>> =>
  request(`/receipts${toQueryString(query)}`);

export const getReceipt = (id: number): Promise<Receipt> => request(`/receipts/${id}`);

/** Saves a new draft. Stock does not change until the receipt is posted. */
export const createReceipt = (receipt: SaveReceiptRequest): Promise<Receipt> =>
  request('/receipts', { method: 'POST', body: JSON.stringify(receipt) });

export const updateReceipt = (id: number, receipt: SaveReceiptRequest): Promise<Receipt> =>
  request(`/receipts/${id}`, { method: 'PUT', body: JSON.stringify(receipt) });

export const deleteReceipt = (id: number): Promise<{ deleted: boolean }> =>
  request(`/receipts/${id}`, { method: 'DELETE' });

/** Posts a draft: adds the stock. Cannot be undone. */
export const postReceipt = (id: number): Promise<Receipt> => request(`/receipts/${id}/post`, { method: 'POST' });

/** Sends invoice photos or a PDF to the AI and returns the recognized lines. Nothing is saved. */
export const recognizeInvoice = (
  body: RecognizeInvoiceRequest,
  signal?: AbortSignal,
): Promise<RecognizeInvoiceResponse> =>
  request('/receipts/recognize', { method: 'POST', body: JSON.stringify(body), signal });

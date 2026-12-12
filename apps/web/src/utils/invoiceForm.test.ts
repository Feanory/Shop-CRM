import { describe, expect, it } from 'vitest';
import { invoiceFormRules } from './invoiceForm';

const FILES_MESSAGE = 'Можна до 10 зображень або один PDF, разом до 10 МБ';
const RATE_MESSAGE = 'Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми';
const DELIVERY_MESSAGE = 'Доставка має бути числом від 0, не більше 2 знаків після коми';

const makeFile = (name: string, type: string, size = 1000) => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};
const image = (name = 'a.jpg', size = 1000) => makeFile(name, 'image/jpeg', size);
const pdf = (name = 'a.pdf', size = 1000) => makeFile(name, 'application/pdf', size);

describe('invoiceFormRules', () => {
  describe('supplierId', () => {
    it('AC-4: requires a supplier', () => {
      expect(invoiceFormRules.supplierId(null)).toBe('Виберіть постачальника');
      expect(invoiceFormRules.supplierId('')).toBe('Виберіть постачальника');
    });

    it('accepts a chosen supplier', () => {
      expect(invoiceFormRules.supplierId('3')).toBeNull();
    });
  });

  describe('rate', () => {
    it.each(['41.5', '41,5', '1000', '0,0001', '0.0001', '1', '12.3456'])('accepts %s', (value) => {
      expect(invoiceFormRules.rate(value)).toBeNull();
    });

    it.each(['', ' ', 'abc', '0', '0,00001', '0,00009', '1000,01', '1001', '1,23456', '-1', '1e2', '12345'])(
      'AC-4: rejects %j',
      (value) => {
        expect(invoiceFormRules.rate(value)).toBe(RATE_MESSAGE);
      },
    );
  });

  describe('delivery', () => {
    it.each(['', '0', '100', '100.5', '100,55', '0,5'])('accepts %j (optional)', (value) => {
      expect(invoiceFormRules.delivery(value)).toBeNull();
    });

    it.each(['abc', '-5', '1,234', '1.234', '1234567'])('AC-4: rejects %j', (value) => {
      expect(invoiceFormRules.delivery(value)).toBe(DELIVERY_MESSAGE);
    });
  });

  describe('files', () => {
    it('AC-5: rejects no files', () => {
      expect(invoiceFormRules.files([])).toBe(FILES_MESSAGE);
    });

    it('AC-5: accepts one image, ten images and one PDF', () => {
      expect(invoiceFormRules.files([image()])).toBeNull();
      expect(invoiceFormRules.files(Array.from({ length: 10 }, (_, i) => image(`${i}.jpg`)))).toBeNull();
      expect(invoiceFormRules.files([pdf()])).toBeNull();
    });

    it('AC-5: rejects eleven images', () => {
      expect(invoiceFormRules.files(Array.from({ length: 11 }, (_, i) => image(`${i}.jpg`)))).toBe(FILES_MESSAGE);
    });

    it('AC-5: rejects two PDFs and a PDF mixed with an image', () => {
      expect(invoiceFormRules.files([pdf('a.pdf'), pdf('b.pdf')])).toBe(FILES_MESSAGE);
      expect(invoiceFormRules.files([pdf(), image()])).toBe(FILES_MESSAGE);
    });

    it('AC-5: rejects an unknown file type', () => {
      expect(invoiceFormRules.files([makeFile('notes.txt', 'text/plain')])).toBe(FILES_MESSAGE);
    });

    it('detects the type by extension when File.type is empty', () => {
      expect(invoiceFormRules.files([makeFile('IMG_1.HEIC', '')])).toBeNull();
      expect(invoiceFormRules.files([makeFile('notes.txt', '')])).toBe(FILES_MESSAGE);
    });

    it('AC-5: accepts a total of exactly 10 485 760 bytes and rejects one byte more', () => {
      expect(invoiceFormRules.files([image('a.jpg', 5_242_880), image('b.jpg', 5_242_880)])).toBeNull();
      expect(invoiceFormRules.files([image('a.jpg', 5_242_880), image('b.jpg', 5_242_881)])).toBe(FILES_MESSAGE);
    });
  });
});

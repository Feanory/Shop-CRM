import { describe, expect, it } from 'vitest';
import { invoiceFormRules } from './invoiceForm';

const FILES_MESSAGE = 'Up to 10 images or one PDF, 10 MB in total';
const RATE_MESSAGE = 'Rate must be a number from 0.0001 to 1000, at most 4 decimals';
const DELIVERY_MESSAGE = 'Delivery must be a number from 0, at most 2 decimals';
const SUPPLIER_MESSAGE = 'Choose a supplier';
const rules = invoiceFormRules('en');

const makeFile = (name: string, type: string, size = 1000) => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};
const image = (name = 'a.jpg', size = 1000) => makeFile(name, 'image/jpeg', size);
const pdf = (name = 'a.pdf', size = 1000) => makeFile(name, 'application/pdf', size);

describe('invoiceFormRules in Ukrainian', () => {
  const ukRules = invoiceFormRules('uk');

  it('AC-20: returns the Ukrainian texts', () => {
    expect(ukRules.supplierId(null)).toBe('Виберіть постачальника');
    expect(ukRules.rate('abc')).toBe('Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми');
    expect(ukRules.delivery('-5')).toBe('Доставка має бути числом від 0, не більше 2 знаків після коми');
    expect(ukRules.files([])).toBe('Можна до 10 зображень або один PDF, разом до 10 МБ');
  });

  it('AC-20: the same values pass as in English, a comma stays a decimal separator', () => {
    expect(ukRules.supplierId('3')).toBeNull();
    expect(ukRules.rate('41,5')).toBeNull();
    expect(ukRules.rate('41.5')).toBeNull();
    expect(ukRules.rate('1001')).not.toBeNull();
    expect(ukRules.delivery('')).toBeNull();
    expect(ukRules.delivery('12,5')).toBeNull();
    expect(ukRules.delivery('1,234')).not.toBeNull();
    expect(ukRules.files([image()])).toBeNull();
  });
});

describe('invoiceFormRules', () => {
  it('AC-20: returns the English texts for every rule', () => {
    expect(rules.supplierId(null)).toBe(SUPPLIER_MESSAGE);
    expect(rules.rate('abc')).toBe(RATE_MESSAGE);
    expect(rules.delivery('-5')).toBe(DELIVERY_MESSAGE);
    expect(rules.files([])).toBe(FILES_MESSAGE);
  });

  describe('supplierId', () => {
    it('AC-4: requires a supplier', () => {
      expect(rules.supplierId(null)).toBe(SUPPLIER_MESSAGE);
      expect(rules.supplierId('')).toBe(SUPPLIER_MESSAGE);
    });

    it('accepts a chosen supplier', () => {
      expect(rules.supplierId('3')).toBeNull();
    });
  });

  describe('rate', () => {
    it.each(['41.5', '41,5', '1000', '0,0001', '0.0001', '1', '12.3456'])('accepts %s', (value) => {
      expect(rules.rate(value)).toBeNull();
    });

    it.each(['', ' ', 'abc', '0', '0,00001', '0,00009', '1000,01', '1001', '1,23456', '-1', '1e2', '12345'])(
      'AC-4: rejects %j',
      (value) => {
        expect(rules.rate(value)).toBe(RATE_MESSAGE);
      },
    );
  });

  describe('delivery', () => {
    it.each(['', '0', '100', '100.5', '100,55', '0,5'])('accepts %j (optional)', (value) => {
      expect(rules.delivery(value)).toBeNull();
    });

    it.each(['abc', '-5', '1,234', '1.234', '1234567'])('AC-4: rejects %j', (value) => {
      expect(rules.delivery(value)).toBe(DELIVERY_MESSAGE);
    });
  });

  describe('files', () => {
    it('AC-5: rejects no files', () => {
      expect(rules.files([])).toBe(FILES_MESSAGE);
    });

    it('AC-5: accepts one image, ten images and one PDF', () => {
      expect(rules.files([image()])).toBeNull();
      expect(rules.files(Array.from({ length: 10 }, (_, i) => image(`${i}.jpg`)))).toBeNull();
      expect(rules.files([pdf()])).toBeNull();
    });

    it('AC-5: rejects eleven images', () => {
      expect(rules.files(Array.from({ length: 11 }, (_, i) => image(`${i}.jpg`)))).toBe(FILES_MESSAGE);
    });

    it('AC-5: rejects two PDFs and a PDF mixed with an image', () => {
      expect(rules.files([pdf('a.pdf'), pdf('b.pdf')])).toBe(FILES_MESSAGE);
      expect(rules.files([pdf(), image()])).toBe(FILES_MESSAGE);
    });

    it('AC-5: rejects an unknown file type', () => {
      expect(rules.files([makeFile('notes.txt', 'text/plain')])).toBe(FILES_MESSAGE);
    });

    it('detects the type by extension when File.type is empty', () => {
      expect(rules.files([makeFile('IMG_1.HEIC', '')])).toBeNull();
      expect(rules.files([makeFile('notes.txt', '')])).toBe(FILES_MESSAGE);
    });

    it('AC-5: accepts a total of exactly 10 485 760 bytes and rejects one byte more', () => {
      expect(rules.files([image('a.jpg', 5_242_880), image('b.jpg', 5_242_880)])).toBeNull();
      expect(rules.files([image('a.jpg', 5_242_880), image('b.jpg', 5_242_881)])).toBe(FILES_MESSAGE);
    });
  });
});

import { describe, it, expect } from 'vitest';
import { buildRecognitionInput, RECOGNITION_RESPONSE_FORMAT } from './recognition-request.js';

describe('buildRecognitionInput', () => {
  it('puts all images into one user_input: label "Зображення N" then the image part, in order', () => {
    const input = buildRecognitionInput([
      { mimeType: 'image/png', data: 'AAA' },
      { mimeType: 'image/jpeg', data: 'BBB' },
    ]);

    expect(input).toEqual([
      {
        type: 'user_input',
        content: [
          { type: 'text', text: 'Зображення 1' },
          { type: 'image', data: 'AAA', mime_type: 'image/png' },
          { type: 'text', text: 'Зображення 2' },
          { type: 'image', data: 'BBB', mime_type: 'image/jpeg' },
        ],
      },
    ]);
  });

  it('sends one PDF as a single document part', () => {
    const input = buildRecognitionInput([{ mimeType: 'application/pdf', data: 'PDFDATA' }]);

    expect(input).toEqual([
      { type: 'user_input', content: [{ type: 'document', data: 'PDFDATA', mime_type: 'application/pdf' }] },
    ]);
  });
});

describe('RECOGNITION_RESPONSE_FORMAT', () => {
  const schema = RECOGNITION_RESPONSE_FORMAT.schema as any;

  it('asks for JSON text', () => {
    expect(RECOGNITION_RESPONSE_FORMAT.type).toBe('text');
    expect(RECOGNITION_RESPONSE_FORMAT.mime_type).toBe('application/json');
  });

  it('describes the header fields', () => {
    expect(Object.keys(schema.properties.header.properties).sort()).toEqual([
      'brand',
      'orderDiscount',
      'orderNumber',
      'subtotal',
      'tax',
    ]);
  });

  it('describes the line fields and nothing about recipient or address', () => {
    const lineProps = schema.properties.lines.items.properties;
    expect(Object.keys(lineProps).sort()).toEqual(['image', 'itemNo', 'quantity', 'scent', 'sum', 'type', 'typeUk']);
    expect(JSON.stringify(schema)).not.toMatch(/shipTo|billTo|address/i);
  });

  it('lets every field be null', () => {
    const lineProps = schema.properties.lines.items.properties;
    const headerProps = schema.properties.header.properties;
    for (const prop of [...Object.values(lineProps), ...Object.values(headerProps)]) {
      expect(JSON.stringify(prop)).toContain('null');
    }
  });
});

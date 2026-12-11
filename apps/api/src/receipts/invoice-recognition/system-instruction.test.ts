import { describe, it, expect } from 'vitest';
import { INVOICE_SYSTEM_INSTRUCTION } from './system-instruction.js';

describe('INVOICE_SYSTEM_INSTRUCTION', () => {
  it('asks for line items only', () => {
    expect(INVOICE_SYSTEM_INSTRUCTION).toMatch(/товарні рядки/i);
  });

  it('AC-33: tells the model not to return recipient, address or payment data', () => {
    const text = INVOICE_SYSTEM_INSTRUCTION.toLowerCase();
    expect(text).toContain('отримувач');
    expect(text).toContain('адрес');
    expect(text).toContain('оплат');
  });

  it('describes money as strings with a dot, the line sum as printed, and a short Ukrainian typeUk', () => {
    expect(INVOICE_SYSTEM_INSTRUCTION).toContain('крапк');
    expect(INVOICE_SYSTEM_INSTRUCTION).toContain('sum');
    expect(INVOICE_SYSTEM_INSTRUCTION).toContain('typeUk');
    expect(INVOICE_SYSTEM_INSTRUCTION).toContain('Антисептик');
  });
});

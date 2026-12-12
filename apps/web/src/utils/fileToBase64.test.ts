import { describe, expect, it } from 'vitest';
import { fileToBase64 } from './fileToBase64';

describe('fileToBase64', () => {
  it('AC-4: returns the file bytes as base64 without the data: prefix', async () => {
    const file = new File(['hello'], 'invoice.png', { type: 'image/png' });

    expect(await fileToBase64(file)).toBe('aGVsbG8=');
  });

  it('encodes binary bytes', async () => {
    const file = new File([new Uint8Array([0, 255, 128])], 'a.bin');

    expect(await fileToBase64(file)).toBe('AP+A');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './clipboard';

const setClipboard = (value: unknown) => {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
};

afterEach(() => {
  setClipboard(undefined);
});

describe('copyText', () => {
  it('AC-13: writes the text to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard({ writeText });

    await copyText('Мус для волосся (KL-101) — 10 шт');

    expect(writeText).toHaveBeenCalledWith('Мус для волосся (KL-101) — 10 шт');
  });

  it('AC-13: rejects with "Не вдалося скопіювати список" when the browser refuses', async () => {
    setClipboard({ writeText: vi.fn().mockRejectedValue(new Error('denied')) });

    await expect(copyText('x')).rejects.toThrow('Не вдалося скопіювати список');
  });

  it('AC-13: rejects with the same error when navigator.clipboard is missing', async () => {
    setClipboard(undefined);

    await expect(copyText('x')).rejects.toThrow('Не вдалося скопіювати список');
  });
});

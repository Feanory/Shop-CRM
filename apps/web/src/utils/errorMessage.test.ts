import { describe, expect, it } from 'vitest';
import { errorMessage } from './errorMessage';

describe('errorMessage', () => {
  it('returns the message of an Error', () => {
    expect(errorMessage(new Error('Not found'))).toBe('Not found');
  });

  it('converts anything else to a string', () => {
    expect(errorMessage('timeout')).toBe('timeout');
    expect(errorMessage(404)).toBe('404');
  });
});

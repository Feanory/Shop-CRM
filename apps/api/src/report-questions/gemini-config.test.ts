import { describe, it, expect, vi } from 'vitest';
import { readGeminiConfig } from './gemini-config.js';

// Assumed signature:
//   readGeminiConfig(env, logger: { error(message: string): void })
//     => { apiKey: string; model: string; keyStatus: 'ok' | 'missing' | 'malformed' }
const makeLogger = () => ({ error: vi.fn(), warn: vi.fn() });

describe('readGeminiConfig', () => {
  it('uses the key and model from the environment', () => {
    const logger = makeLogger();
    const config = readGeminiConfig({ GEMINI_API_KEY: 'abc123', GEMINI_MODEL: 'gemini-4.0-pro' }, logger);
    expect(config).toEqual({ apiKey: 'abc123', model: 'gemini-4.0-pro', keyStatus: 'ok' });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('AC-23: an unset key is reported as missing, without a log line', () => {
    const logger = makeLogger();
    const config = readGeminiConfig({}, logger);
    expect(config.keyStatus).toBe('missing');
    expect(config.model).toBe('gemini-3.8-flash');
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('AC-23: an empty key is reported as missing', () => {
    const config = readGeminiConfig({ GEMINI_API_KEY: '', GEMINI_MODEL: '' }, makeLogger());
    expect(config.keyStatus).toBe('missing');
    expect(config.model).toBe('gemini-3.8-flash');
  });

  it.each(['abc 123', 'abc\n123', 'abc123\n', ' abc123'])(
    'AC-24: key %j with spaces or line breaks is malformed and logged without the key',
    (key) => {
      const logger = makeLogger();
      const config = readGeminiConfig({ GEMINI_API_KEY: key }, logger);
      expect(config.keyStatus).toBe('malformed');
      expect(logger.error).toHaveBeenCalledWith(
        'GEMINI_API_KEY contains spaces or line breaks; AI questions will fail',
      );
      const logged = JSON.stringify([...logger.error.mock.calls, ...logger.warn.mock.calls]);
      expect(logged).not.toContain('abc123');
    },
  );

  it.each(['Gemini Pro', 'gemini_3', 'gemini/3', 'модель', 'GEMINI-3'])(
    'falls back to the default model for invalid id %j and logs it',
    (model) => {
      const logger = makeLogger();
      const config = readGeminiConfig({ GEMINI_API_KEY: 'k', GEMINI_MODEL: model }, logger);
      expect(config.model).toBe('gemini-3.8-flash');
      expect(config.keyStatus).toBe('ok');
      expect(logger.error).toHaveBeenCalledWith('GEMINI_MODEL is not a valid model id; using gemini-3.8-flash');
    },
  );

  it('does not throw on wrong values (the API must still start)', () => {
    expect(() => readGeminiConfig({ GEMINI_API_KEY: 'a b', GEMINI_MODEL: 'Bad Model' }, makeLogger())).not.toThrow();
  });
});

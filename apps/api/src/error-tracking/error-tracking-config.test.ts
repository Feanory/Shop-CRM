import { describe, it, expect, vi } from 'vitest';
import { readErrorTrackingConfig } from './error-tracking-config.js';

const VALID_DSN = 'https://abc123key@errors.example.com/7';
const VALID_URL = 'http://glitchtip:8000';

const read = (env: Record<string, string | undefined>) => {
  const log = vi.fn();
  const config = readErrorTrackingConfig(env, log);
  return { config, log };
};

describe('readErrorTrackingConfig', () => {
  it('AC-24: with no variables tracking is off and exactly one line "Error tracking is off" is logged', () => {
    const { config, log } = read({});
    expect(config.enabled).toBe(false);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith('Error tracking is off');
  });

  it('AC-24: empty strings count as empty', () => {
    const { config, log } = read({ ERROR_TRACKING_DSN: '', ERROR_TRACKING_URL: '' });
    expect(config.enabled).toBe(false);
    expect(log.mock.calls).toEqual([['Error tracking is off']]);
  });

  it('AC-24: an empty ERROR_TRACKING_URL with a valid DSN turns tracking off with the same line', () => {
    const { config, log } = read({ ERROR_TRACKING_DSN: VALID_DSN });
    expect(config.enabled).toBe(false);
    expect(log.mock.calls).toEqual([['Error tracking is off']]);
  });

  it('AC-24: an empty ERROR_TRACKING_DSN with a valid URL turns tracking off with the same line', () => {
    const { config, log } = read({ ERROR_TRACKING_URL: VALID_URL });
    expect(config.enabled).toBe(false);
    expect(log.mock.calls).toEqual([['Error tracking is off']]);
  });

  it('builds the internal DSN from the key and project id of ERROR_TRACKING_DSN and the host of ERROR_TRACKING_URL', () => {
    const { config } = read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL });
    expect(config.enabled).toBe(true);
    expect(config.key).toBe('abc123key');
    expect(config.projectId).toBe('7');
    expect(config.internalDsn).toBe('http://abc123key@glitchtip:8000/7');
    expect(config.envelopeUrl).toBe('http://glitchtip:8000/api/7/envelope/');
  });

  it('does not double the slash when ERROR_TRACKING_URL ends with one', () => {
    const { config } = read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: 'http://glitchtip:8000/' });
    expect(config.envelopeUrl).toBe('http://glitchtip:8000/api/7/envelope/');
  });

  it('a valid configuration logs nothing', () => {
    const { log } = read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL });
    expect(log).not.toHaveBeenCalled();
  });

  it.each(['garbage', 'https://errors.example.com/7', 'https://abc123key@errors.example.com', 'https://abc123key@errors.example.com/'])(
    'AC-24: invalid DSN %j turns tracking off with the DSN line',
    (dsn) => {
      const { config, log } = read({ ERROR_TRACKING_DSN: dsn, ERROR_TRACKING_URL: VALID_URL });
      expect(config.enabled).toBe(false);
      expect(log.mock.calls).toEqual([['ERROR_TRACKING_DSN is not a valid DSN; error tracking is off']]);
    },
  );

  it.each(['glitchtip', 'not a url'])('AC-24: invalid URL %j turns tracking off with the URL line', (url) => {
    const { config, log } = read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: url });
    expect(config.enabled).toBe(false);
    expect(log.mock.calls).toEqual([['ERROR_TRACKING_URL is not a valid URL; error tracking is off']]);
  });

  it('never logs the values of the variables', () => {
    const cases: Array<Record<string, string>> = [
      { ERROR_TRACKING_DSN: 'https://topsecretkey@hidden.example.com', ERROR_TRACKING_URL: VALID_URL },
      { ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: 'hidden-host-value' },
      { ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL, SOURCE_COMMIT: 'deadbeefcommit' },
    ];
    for (const env of cases) {
      const { log } = read(env);
      const logged = JSON.stringify(log.mock.calls);
      for (const value of Object.values(env)) {
        expect(logged).not.toContain(value);
      }
      expect(logged).not.toContain('topsecretkey');
      expect(logged).not.toContain('abc123key');
    }
  });

  it('a wrong value never throws', () => {
    const wrong = ['', ' ', 'garbage', 'https://@/', '%%%', 'http://', 'a'.repeat(5000)];
    for (const dsn of wrong) {
      for (const url of wrong) {
        expect(() => read({ ERROR_TRACKING_DSN: dsn, ERROR_TRACKING_URL: url })).not.toThrow();
      }
    }
  });

  it('passes SOURCE_COMMIT as release', () => {
    const { config } = read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL, SOURCE_COMMIT: 'abc1234' });
    expect(config.release).toBe('abc1234');
  });

  it('has no release without SOURCE_COMMIT and an empty SOURCE_COMMIT is no release', () => {
    expect(read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL }).config.release).toBeUndefined();
    expect(
      read({ ERROR_TRACKING_DSN: VALID_DSN, ERROR_TRACKING_URL: VALID_URL, SOURCE_COMMIT: '' }).config.release,
    ).toBeUndefined();
  });

  it('SOURCE_COMMIT alone logs nothing extra', () => {
    const { log } = read({ SOURCE_COMMIT: 'abc1234' });
    expect(log.mock.calls).toEqual([['Error tracking is off']]);
  });
});

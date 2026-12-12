import { describe, it, expect, vi } from 'vitest';
import { readAlertsConfig } from './alerts-config.js';

// Assumed: readAlertsConfig(env, log) -> { secret: string; telegram?: { token: string; chatId: string } }.
// An off part is secret '' / telegram undefined.

const SECRET = 'a'.repeat(16) + 'B'.repeat(8) + '_-'.repeat(4) + '9';
const TOKEN = '123456789:' + 'Ab_-'.repeat(8) + 'xyz';
const CHAT_ID = '-1001234567890';

const read = (env: Record<string, string | undefined>) => {
  const log = vi.fn();
  const config = readAlertsConfig(env, log);
  return { config, log };
};

describe('readAlertsConfig', () => {
  it('accepts a 32+ character secret, a bot token and a chat id without logging anything', () => {
    expect(SECRET.length).toBeGreaterThanOrEqual(32);
    const { config, log } = read({ ERROR_ALERT_SECRET: SECRET, TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: CHAT_ID });
    expect(config.secret).toBe(SECRET);
    expect(config.telegram?.token).toBe(TOKEN);
    expect(String(config.telegram?.chatId)).toBe(CHAT_ID);
    expect(log).not.toHaveBeenCalled();
  });

  it('accepts a positive chat id', () => {
    const { config, log } = read({ ERROR_ALERT_SECRET: SECRET, TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: '42' });
    expect(String(config.telegram?.chatId)).toBe('42');
    expect(log).not.toHaveBeenCalled();
  });

  it('AC-23: with no variables the secret is off and exactly "Telegram alerts are off" is logged', () => {
    const { config, log } = read({});
    expect(config.secret).toBe('');
    expect(config.telegram).toBeUndefined();
    expect(log.mock.calls).toEqual([['Telegram alerts are off']]);
  });

  it('AC-23: empty strings count as empty', () => {
    const { config, log } = read({ ERROR_ALERT_SECRET: '', TELEGRAM_BOT_TOKEN: '', TELEGRAM_CHAT_ID: '' });
    expect(config.secret).toBe('');
    expect(config.telegram).toBeUndefined();
    expect(log.mock.calls).toEqual([['Telegram alerts are off']]);
  });

  it('AC-23: a valid token with an empty chat id turns Telegram off with the same line', () => {
    const { config, log } = read({ ERROR_ALERT_SECRET: SECRET, TELEGRAM_BOT_TOKEN: TOKEN });
    expect(config.telegram).toBeUndefined();
    expect(log.mock.calls).toEqual([['Telegram alerts are off']]);
  });

  it('AC-23: a valid chat id with an empty token turns Telegram off with the same line', () => {
    const { config, log } = read({ ERROR_ALERT_SECRET: SECRET, TELEGRAM_CHAT_ID: CHAT_ID });
    expect(config.telegram).toBeUndefined();
    expect(log.mock.calls).toEqual([['Telegram alerts are off']]);
  });

  it('keeps the secret when only Telegram is off', () => {
    const { config } = read({ ERROR_ALERT_SECRET: SECRET });
    expect(config.secret).toBe(SECRET);
  });

  it('a secret shorter than 32 characters is rejected with its line', () => {
    const { config, log } = read({
      ERROR_ALERT_SECRET: 'a'.repeat(31),
      TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_CHAT_ID: CHAT_ID,
    });
    expect(config.secret).toBe('');
    expect(log.mock.calls).toEqual([
      ['ERROR_ALERT_SECRET must be 32+ characters of A-Za-z0-9_-; alerts webhook is off'],
    ]);
  });

  it('a secret of exactly 32 characters is accepted', () => {
    const { config } = read({
      ERROR_ALERT_SECRET: 'a'.repeat(32),
      TELEGRAM_BOT_TOKEN: TOKEN,
      TELEGRAM_CHAT_ID: CHAT_ID,
    });
    expect(config.secret).toBe('a'.repeat(32));
  });

  it.each(['a'.repeat(31) + '/', 'a'.repeat(31) + ' ', 'a'.repeat(31) + 'ї', 'a'.repeat(31) + '.'])(
    'a secret with a character outside A-Za-z0-9_- is rejected (%s)',
    (secret) => {
      const { config, log } = read({
        ERROR_ALERT_SECRET: secret,
        TELEGRAM_BOT_TOKEN: TOKEN,
        TELEGRAM_CHAT_ID: CHAT_ID,
      });
      expect(config.secret).toBe('');
      expect(log.mock.calls).toEqual([
        ['ERROR_ALERT_SECRET must be 32+ characters of A-Za-z0-9_-; alerts webhook is off'],
      ]);
    },
  );

  it.each(['no-colon-token', 'abc:' + 'a'.repeat(30), '123:' + 'a'.repeat(29), '123:' + 'a'.repeat(29) + '!'])(
    'a bot token with a wrong format is rejected with its line (%s)',
    (token) => {
      const { config, log } = read({
        ERROR_ALERT_SECRET: SECRET,
        TELEGRAM_BOT_TOKEN: token,
        TELEGRAM_CHAT_ID: CHAT_ID,
      });
      expect(config.telegram).toBeUndefined();
      expect(log.mock.calls).toEqual([['TELEGRAM_BOT_TOKEN has a wrong format; Telegram alerts are off']]);
    },
  );

  it.each(['abc', '12.5', '--5', '12 3', '@channel'])(
    'a chat id that is not an integer is rejected with its line (%s)',
    (chatId) => {
      const { config, log } = read({ ERROR_ALERT_SECRET: SECRET, TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: chatId });
      expect(config.telegram).toBeUndefined();
      expect(log.mock.calls).toEqual([['TELEGRAM_CHAT_ID must be a number; Telegram alerts are off']]);
    },
  );

  it('a wrong secret does not turn Telegram off', () => {
    const { config } = read({ ERROR_ALERT_SECRET: 'short', TELEGRAM_BOT_TOKEN: TOKEN, TELEGRAM_CHAT_ID: CHAT_ID });
    expect(config.telegram?.token).toBe(TOKEN);
  });

  it('never logs a value', () => {
    const { log } = read({
      ERROR_ALERT_SECRET: 'bad secret!',
      TELEGRAM_BOT_TOKEN: '999:bad token',
      TELEGRAM_CHAT_ID: 'bad chat',
    });
    const logged = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(logged).not.toContain('bad secret');
    expect(logged).not.toContain('bad token');
    expect(logged).not.toContain('bad chat');
  });

  it('never throws', () => {
    expect(() =>
      readAlertsConfig(
        { ERROR_ALERT_SECRET: undefined, TELEGRAM_BOT_TOKEN: '\u0000', TELEGRAM_CHAT_ID: '💥' },
        () => {},
      ),
    ).not.toThrow();
  });
});

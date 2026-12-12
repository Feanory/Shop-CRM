export interface AlertsConfig {
  /** Empty when the webhook is off. */
  secret: string;
  telegram?: { token: string; chatId: string };
}

const SECRET_FORMAT = /^[A-Za-z0-9_-]{32,}$/;
const TOKEN_FORMAT = /^\d+:[A-Za-z0-9_-]{30,}$/;
const CHAT_ID_FORMAT = /^-?\d+$/;

/** Reads the alert variables. Never throws and never logs a value. */
export const readAlertsConfig = (
  env: Record<string, string | undefined>,
  log: (message: string) => void,
): AlertsConfig => {
  const rawSecret = env.ERROR_ALERT_SECRET ?? '';
  const rawToken = env.TELEGRAM_BOT_TOKEN ?? '';
  const rawChatId = env.TELEGRAM_CHAT_ID ?? '';

  let secret = '';
  if (rawSecret !== '') {
    if (SECRET_FORMAT.test(rawSecret)) {
      secret = rawSecret;
    } else {
      log('ERROR_ALERT_SECRET must be 32+ characters of A-Za-z0-9_-; alerts webhook is off');
    }
  }

  if (rawToken === '' || rawChatId === '') {
    log('Telegram alerts are off');
    return { secret };
  }
  if (!TOKEN_FORMAT.test(rawToken)) {
    log('TELEGRAM_BOT_TOKEN has a wrong format; Telegram alerts are off');
    return { secret };
  }
  if (!CHAT_ID_FORMAT.test(rawChatId)) {
    log('TELEGRAM_CHAT_ID must be a number; Telegram alerts are off');
    return { secret };
  }
  return { secret, telegram: { token: rawToken, chatId: rawChatId } };
};

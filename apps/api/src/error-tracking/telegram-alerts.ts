const HEADER = 'Нова помилка в CRM';
const MAX_PROBLEMS = 5;

const asRecord = (value: unknown): Record<string, unknown> | undefined => {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
};

/** Plain text for Telegram from a GlitchTip webhook body: title, text and link of the first 5 problems. */
export const formatAlertMessage = (payload: unknown): string => {
  const lines = [HEADER];
  const attachments = asRecord(payload)?.attachments;
  if (!Array.isArray(attachments)) {
    return lines.join('\n');
  }
  for (const item of attachments.slice(0, MAX_PROBLEMS)) {
    const attachment = asRecord(item);
    if (attachment === undefined) {
      continue;
    }
    for (const key of ['title', 'text', 'title_link']) {
      const value = attachment[key];
      if (typeof value === 'string' && value !== '') {
        lines.push(value);
      }
    }
  }
  if (attachments.length > MAX_PROBLEMS) {
    lines.push(`…і ще ${attachments.length - MAX_PROBLEMS}`);
  }
  return lines.join('\n');
};

/** Sends the text to Telegram. Never rejects; the log line has no token and no URL. */
export const sendTelegramAlert = async (
  telegram: { token: string; chatId: string },
  text: string,
  fetchFn: typeof fetch,
  log: (message: string) => void,
): Promise<void> => {
  try {
    const response = await fetchFn(`https://api.telegram.org/bot${telegram.token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: telegram.chatId, text, disable_web_page_preview: true }),
    });
    if (response.ok) {
      log('Telegram alert delivered');
    } else {
      log(`Telegram alert was not delivered: HTTP ${response.status}`);
    }
  } catch {
    log('Telegram alert was not delivered: request failed');
  }
};

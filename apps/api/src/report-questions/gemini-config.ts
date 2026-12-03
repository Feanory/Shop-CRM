export type GeminiKeyStatus = 'ok' | 'missing' | 'malformed';

export interface GeminiConfig {
  apiKey: string;
  model: string;
  keyStatus: GeminiKeyStatus;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

const MODEL_ID = /^[a-z0-9.-]+$/;

export const readGeminiConfig = (
  env: Record<string, string | undefined>,
  logger: { error(message: string): void },
): GeminiConfig => {
  const apiKey = env.GEMINI_API_KEY ?? '';
  let keyStatus: GeminiKeyStatus = 'ok';
  if (apiKey === '') {
    keyStatus = 'missing';
  } else if (/\s/.test(apiKey)) {
    keyStatus = 'malformed';
    logger.error('GEMINI_API_KEY contains spaces or line breaks; AI questions will fail');
  }

  let model = DEFAULT_GEMINI_MODEL;
  const rawModel = env.GEMINI_MODEL ?? '';
  if (rawModel !== '' && MODEL_ID.test(rawModel)) {
    model = rawModel;
  }
  if (rawModel !== '' && !MODEL_ID.test(rawModel)) {
    logger.error(`GEMINI_MODEL is not a valid model id; using ${DEFAULT_GEMINI_MODEL}`);
  }

  return { apiKey, model, keyStatus };
};

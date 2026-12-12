import type { GeminiConfig } from './gemini-config.js';
import {
  GeminiError,
  GEMINI_MESSAGES,
  errorCodeFromBody,
  kindForHttpError,
  messageForHttpError,
} from './gemini-errors.js';

const INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';

const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

type Logger = { error(message: string): void; warn(message: string): void };

export interface GeminiClientOptions {
  config: GeminiConfig;
  fetch: typeof fetch;
  logger: Logger;
}

export interface CreateInteractionParams {
  model: string;
  input: unknown[];
  tools: unknown[];
  systemInstruction: string;
  signal: AbortSignal;
  /** Sent unchanged as `response_format` (structured output). */
  responseFormat?: unknown;
}

/** Injection token: GeminiClient is an interface, so Nest needs a value to find it by. */
export const GEMINI_CLIENT = Symbol('GEMINI_CLIENT');

export interface GeminiClient {
  /** Models to try in order: the configured one, then the fallback. */
  models: string[];
  createInteraction(params: CreateInteractionParams): Promise<{ steps: unknown[] }>;
}

const assertKeyUsable = (config: GeminiConfig): void => {
  if (config.keyStatus === 'missing') {
    throw new GeminiError(GEMINI_MESSAGES.notConfigured, { kind: 'notConfigured' });
  }
  if (config.keyStatus === 'malformed') {
    throw new GeminiError(GEMINI_MESSAGES.keyRejected, { kind: 'keyRejected' });
  }
};

const buildRequestBody = ({ model, input, tools, systemInstruction, responseFormat }: CreateInteractionParams) => {
  const body: Record<string, unknown> = {
    model,
    store: false,
    system_instruction: systemInstruction,
    input,
    generation_config: { thinking_level: 'low' },
  };
  if (tools.length > 0) {
    body.tools = tools;
  }
  if (responseFormat !== undefined) {
    body.response_format = responseFormat;
  }
  return body;
};

const readJsonOrUndefined = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

export const createGeminiClient = ({ config, fetch: fetchFn, logger }: GeminiClientOptions): GeminiClient => {
  const sendRequest = async (body: Record<string, unknown>, signal: AbortSignal): Promise<Response> => {
    try {
      return await fetchFn(INTERACTIONS_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': config.apiKey },
        body: JSON.stringify(body),
        signal,
      });
    } catch {
      // The exception message may contain the key or URL, so it is not logged.
      logger.warn('Gemini request failed: network error or timeout');
      throw new GeminiError(GEMINI_MESSAGES.unavailable, { kind: 'overloaded' });
    }
  };

  const throwHttpError = async (response: Response): Promise<never> => {
    const errorBody = await readJsonOrUndefined(response);
    const code = errorCodeFromBody(errorBody) ?? 'unknown';
    logger.error(`Gemini request failed: HTTP ${response.status}, code ${code}`);
    const fallbackMayHelp = response.status === 429 || response.status >= 500;
    throw new GeminiError(messageForHttpError(response.status, errorBody), {
      kind: kindForHttpError(response.status, errorBody),
      fallbackMayHelp,
    });
  };

  const readSteps = async (response: Response): Promise<unknown[]> => {
    let data: unknown;
    try {
      data = await response.json();
    } catch {
      logger.warn('Gemini response was not valid JSON');
      throw new GeminiError(GEMINI_MESSAGES.unavailable, { kind: 'badResponse' });
    }
    const steps = (data as { steps?: unknown } | null)?.steps;
    if (Array.isArray(steps)) {
      return steps;
    }
    return [];
  };

  const createInteraction = async (params: CreateInteractionParams) => {
    assertKeyUsable(config);
    const response = await sendRequest(buildRequestBody(params), params.signal);
    if (!response.ok) {
      return throwHttpError(response);
    }
    return { steps: await readSteps(response) };
  };

  const models = [config.model];
  if (config.model !== FALLBACK_MODEL) {
    models.push(FALLBACK_MODEL);
  }

  return { models, createInteraction };
};

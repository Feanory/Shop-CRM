export interface ErrorTrackingConfig {
  enabled: boolean;
  key: string;
  projectId: string;
  internalDsn: string;
  envelopeUrl: string;
  release?: string;
}

type Env = Record<string, string | undefined>;

const OFF_LINE = 'Error tracking is off';
const BAD_DSN_LINE = 'ERROR_TRACKING_DSN is not a valid DSN; error tracking is off';
const BAD_URL_LINE = 'ERROR_TRACKING_URL is not a valid URL; error tracking is off';

const disabledConfig = (): ErrorTrackingConfig => {
  return { enabled: false, key: '', projectId: '', internalDsn: '', envelopeUrl: '' };
};

const parseUrl = (value: string): URL | undefined => {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return undefined;
    }
    if (url.host === '') {
      return undefined;
    }
    return url;
  } catch {
    return undefined;
  }
};

const trimmed = (value: string | undefined): string => {
  if (value === undefined) {
    return '';
  }
  return value.trim();
};

// Reads ERROR_TRACKING_* variables. Logs exactly one line, never a value, and never throws.
export const readErrorTrackingConfig = (env: Env, log: (message: string) => void): ErrorTrackingConfig => {
  const dsnText = trimmed(env.ERROR_TRACKING_DSN);
  const urlText = trimmed(env.ERROR_TRACKING_URL);

  if (dsnText === '' || urlText === '') {
    log(OFF_LINE);
    return disabledConfig();
  }

  const dsn = parseUrl(dsnText);
  if (dsn === undefined) {
    log(BAD_DSN_LINE);
    return disabledConfig();
  }

  const key = decodeURIComponent(dsn.username);
  const projectId = dsn.pathname.replace(/^\/+/, '');
  if (key === '' || projectId === '' || projectId.includes('/')) {
    log(BAD_DSN_LINE);
    return disabledConfig();
  }

  const url = parseUrl(urlText);
  if (url === undefined) {
    log(BAD_URL_LINE);
    return disabledConfig();
  }

  const base = `${url.protocol}//${url.host}`;
  const config: ErrorTrackingConfig = {
    enabled: true,
    key,
    projectId,
    internalDsn: `${url.protocol}//${key}@${url.host}/${projectId}`,
    envelopeUrl: `${base}/api/${projectId}/envelope/`,
  };
  const release = trimmed(env.SOURCE_COMMIT);
  if (release !== '') {
    config.release = release;
  }
  return config;
};

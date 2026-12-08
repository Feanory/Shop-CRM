export interface ErrorLike {
  name: string;
  message: string;
  code?: unknown;
  errorCode?: unknown;
}

export const shortenPrismaMessage = (error: ErrorLike): string => {
  if (!error.name.startsWith('PrismaClient')) {
    return error.message;
  }

  const lines = error.message
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');

  const kept: string[] = [];
  if (lines.length > 0) {
    kept.push(lines[0]);
  }
  if (lines.length > 1) {
    kept.push(lines[lines.length - 1]);
  }

  const code = error.code ?? error.errorCode;
  if (typeof code === 'string' && code !== '') {
    kept.push(`(${code})`);
  }

  return kept.join('\n');
};

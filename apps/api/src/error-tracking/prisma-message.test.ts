import { describe, it, expect } from 'vitest';
import { shortenPrismaMessage } from './prisma-message.js';

const fullMessage = [
  '',
  'Invalid `prisma.sale.create()` invocation:',
  '',
  '{',
  '  data: {',
  '    customerPhone: "0671234567",',
  '    note: "secret argument value"',
  '  }',
  '}',
  '',
  'Unique constraint failed on the fields: (`number`)',
  '',
].join('\n');

describe('shortenPrismaMessage', () => {
  it('keeps the first line, the last line and the code of a PrismaClient error with `code`', () => {
    const error = { name: 'PrismaClientKnownRequestError', message: fullMessage, code: 'P2002' };

    const result = shortenPrismaMessage(error);

    expect(result).toContain('Invalid `prisma.sale.create()` invocation:');
    expect(result).toContain('Unique constraint failed on the fields: (`number`)');
    expect(result).toContain('P2002');
    expect(result).not.toContain('0671234567');
    expect(result).not.toContain('secret argument value');
  });

  it('uses `errorCode` when there is no `code`', () => {
    const error = {
      name: 'PrismaClientInitializationError',
      message: "Invalid `prisma.sale.create()` invocation:\n\nCan't reach database server at `db:5432`",
      errorCode: 'P1001',
    };

    const result = shortenPrismaMessage(error);

    expect(result).toContain('Invalid `prisma.sale.create()` invocation:');
    expect(result).toContain("Can't reach database server at `db:5432`");
    expect(result).toContain('P1001');
  });

  it('works without any code', () => {
    const error = {
      name: 'PrismaClientValidationError',
      message:
        'Invalid `prisma.sale.create()` invocation:\n\n{ data: { note: "hidden" } }\n\nArgument `total` is missing.',
    };

    const result = shortenPrismaMessage(error);

    expect(result).toContain('Invalid `prisma.sale.create()` invocation:');
    expect(result).toContain('Argument `total` is missing.');
    expect(result).not.toContain('hidden');
    expect(result).not.toContain('undefined');
  });

  it('does not repeat a message that has a single non-empty line', () => {
    const error = { name: 'PrismaClientUnknownRequestError', message: '\n  Something broke  \n\n' };

    const result = shortenPrismaMessage(error);

    expect(result.split('Something broke')).toHaveLength(2);
  });

  it('returns the message of a non-Prisma error unchanged', () => {
    const message = 'line one\nline two\nline three';

    expect(shortenPrismaMessage({ name: 'Error', message })).toBe(message);
  });

  it('only treats names that start with PrismaClient as Prisma errors', () => {
    const message = 'first\nmiddle\nlast';

    expect(shortenPrismaMessage({ name: 'MyPrismaClientError', message })).toBe(message);
  });
});

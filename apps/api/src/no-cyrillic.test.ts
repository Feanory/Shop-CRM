import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const srcDir = dirname(fileURLToPath(import.meta.url));
const CYRILLIC = /[Ѐ-ӿ]/;

// Paths relative to src. A folder entry ends with "/".
const ALLOWED_FILES = [
  'receipts/invoice-recognition/system-instruction.ts', // Gemini prompt
  'receipts/invoice-recognition/recognition-request.ts', // Gemini prompt
  'report-questions/system-instruction.ts', // Gemini prompt
  'error-tracking/telegram-alerts.ts', // Telegram alert text
  'error-tracking/scrub.ts', // scrub replacement
  'torgsoft-import/torgsoft-sales.ts', // parsing patterns
  'auth/users.bootstrap.ts', // seeded owner name
  // Temporary: unused since T-10/T-11, waits for the owner's decision to delete it.
  'receipts/invoice-recognition/recognition-note.ts',
];

// Only these lines (matched by content) may contain Cyrillic in the file: the explain prompt.
const EXPLAIN_FILE = 'report-questions/report-questions.service.ts';
const EXPLAIN_LINES = ['CRM уже порахувала', 'Поля: stock'];

const EXCLUDED_DIRS = ['generated/', 'test/']; // test/ holds test helpers

const toPosix = (path: string): string => path.split(sep).join('/');

const isTestFile = (path: string): boolean => /\.test\.ts$/.test(path);

const isExcluded = (path: string): boolean => {
  return isTestFile(path) || EXCLUDED_DIRS.some((dir) => path.startsWith(dir));
};

const listSourceFiles = (dir: string): string[] => {
  const files: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      files.push(...listSourceFiles(full));
    } else if (name.endsWith('.ts')) {
      files.push(toPosix(relative(srcDir, full)));
    }
  }
  return files.sort();
};

const findCyrillicLines = (path: string, content: string, allowedLineParts: string[] = []): string[] => {
  const found: string[] = [];
  content.split('\n').forEach((line, index) => {
    if (!CYRILLIC.test(line)) {
      return;
    }
    if (allowedLineParts.some((part) => line.includes(part))) {
      return;
    }
    found.push(`${path}:${index + 1}: ${line.trim()}`);
  });
  return found;
};

describe('no Cyrillic in API source', () => {
  const files = listSourceFiles(srcDir).filter((path) => !isExcluded(path));

  it('the scanner reports a line with Cyrillic and skips a line without', () => {
    const sample = ['const a = 1;', "const b = 'Привіт';"].join('\n');

    expect(findCyrillicLines('x.ts', sample)).toEqual(["x.ts:2: const b = 'Привіт';"]);
    expect(findCyrillicLines('x.ts', 'const a = 1;')).toEqual([]);
  });

  it('the scanner skips a line that contains an allowed part', () => {
    const sample = "const b = 'Поля: stock';";

    expect(findCyrillicLines('x.ts', sample, ['Поля: stock'])).toEqual([]);
  });

  it('the scan reads more than 50 files', () => {
    expect(files.length).toBeGreaterThan(50);
  });

  it('AC-21: no file outside the allow-list contains Cyrillic', () => {
    const offenders: string[] = [];
    for (const path of files) {
      if (ALLOWED_FILES.includes(path)) {
        continue;
      }
      const allowedParts = path === EXPLAIN_FILE ? EXPLAIN_LINES : [];
      offenders.push(...findCyrillicLines(path, readFileSync(join(srcDir, path), 'utf8'), allowedParts));
    }

    expect(offenders).toEqual([]);
  });

  it('every allow-list entry exists and still contains Cyrillic', () => {
    for (const path of ALLOWED_FILES) {
      expect(CYRILLIC.test(readFileSync(join(srcDir, path), 'utf8')), path).toBe(true);
    }
  });

  it('the explain prompt lines still exist in the report questions service', () => {
    const content = readFileSync(join(srcDir, EXPLAIN_FILE), 'utf8');

    for (const part of EXPLAIN_LINES) {
      expect(content, part).toContain(part);
    }
  });
});

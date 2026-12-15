import { describe, expect, it } from 'vitest';

/** Source text of every file by its path relative to src. Vite reads the files, so web needs no Node types. */
const sources: Record<string, string> = {};
const modules = import.meta.glob<string>('./**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
for (const [path, content] of Object.entries(modules)) {
  sources[path.replace('./', '')] = content;
}

const CYRILLIC = /[Ѐ-ӿ]/;

// Paths relative to src. A folder entry ends with "/".
const ALLOWED = [
  'i18n/', // dictionaries and language names
  'test/', // test helpers
  'utils/scrub.ts', // the scrub replacement
];

const isTestFile = (path: string): boolean => /\.test\.tsx?$/.test(path);

const isAllowed = (path: string): boolean => {
  if (isTestFile(path)) {
    return true;
  }
  return ALLOWED.some((entry) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));
};

const findCyrillicLines = (path: string, content: string): string[] => {
  const found: string[] = [];
  content.split('\n').forEach((line, index) => {
    if (CYRILLIC.test(line)) {
      found.push(`${path}:${index + 1}: ${line.trim()}`);
    }
  });
  return found;
};

describe('no Cyrillic in web source', () => {
  const files = Object.keys(sources).sort();

  it('the scanner reports a line with Cyrillic and skips a line without', () => {
    const sample = ['const a = 1;', "const b = 'Привіт';"].join('\n');

    expect(findCyrillicLines('x.ts', sample)).toEqual(["x.ts:2: const b = 'Привіт';"]);
    expect(findCyrillicLines('x.ts', 'const a = 1;')).toEqual([]);
  });

  it('the scan reads more than 50 files', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.filter((path) => !isAllowed(path)).length).toBeGreaterThan(50);
  });

  it('AC-27: no file outside the allow-list contains Cyrillic', () => {
    const offenders: string[] = [];
    for (const path of files) {
      if (!isAllowed(path)) {
        offenders.push(...findCyrillicLines(path, sources[path]));
      }
    }

    expect(offenders).toEqual([]);
  });

  it('every allow-list entry exists and still contains Cyrillic', () => {
    for (const entry of ALLOWED) {
      const matching = files.filter((path) => (entry.endsWith('/') ? path.startsWith(entry) : path === entry));

      expect(
        matching.some((path) => CYRILLIC.test(sources[path])),
        entry,
      ).toBe(true);
    }
  });
});

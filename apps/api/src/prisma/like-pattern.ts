/** Escapes LIKE wildcards (%, _ and backslash) so the text is matched literally. */
export const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (char) => `\\${char}`);

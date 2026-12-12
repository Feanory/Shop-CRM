export interface InvoiceLineHint {
  type: string;
  scent: string;
}

export interface TypeTranslation {
  source: string;
  target: string;
}

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ');

/**
 * When the product name is "<translated type> <scent>", the text before the scent
 * is the translation of the invoice type. Returns null when it cannot be derived.
 */
export const deriveTypeTranslation = (name: string, line: InvoiceLineHint): TypeTranslation | null => {
  const cleanName = collapse(name);
  const scent = collapse(line.scent);
  const type = collapse(line.type);
  if (!scent || !type) {
    return null;
  }
  if (!cleanName.toLowerCase().endsWith(scent.toLowerCase())) {
    return null;
  }
  const target = cleanName.slice(0, cleanName.length - scent.length).trim();
  if (!target) {
    return null;
  }
  return { source: type.toLowerCase(), target };
};

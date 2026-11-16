/**
 * Torgsoft keeps everything in one "product name" cell:
 *   "<brand> <name> <5-digit article> <type>", e.g. "BBW A Thousand Wishes 07207 lotion".
 */
export interface ParsedTitle {
  sku: string;
  brand: string | null;
  name: string;
  category: string;
}

/** Brands longer than one word; every other brand is the first word of the title. */
const MULTI_WORD_BRANDS = ['Arm & Hammer', 'Beauty Shot', 'Feel Free', 'Laura Geller'];

/** Leading words that are a catch-all group, not a brand. */
const NOT_A_BRAND = ['Others'];

/** Greedy first group, so the article is the last 5-digit number; the type has no digits. */
const TITLE_PATTERN = /^(.+)\s+(\d{5})\s+(\D+)$/;

export function parseProductTitle(title: string): ParsedTitle {
  const cleanTitle = title.replace(/\s+/g, ' ').trim();
  const match = TITLE_PATTERN.exec(cleanTitle);
  if (!match) {
    throw new Error(`Cannot parse Torgsoft title: "${title}"`);
  }

  const [, brandAndName, sku, category] = match;
  const { brand, rest } = splitBrand(brandAndName);

  // Many products share a name ("A Thousand Wishes" lotion, gel, mists...),
  // so the type stays in the name to tell them apart in lists and at checkout.
  let name = category;
  if (rest) {
    name = `${rest} ${category}`;
  }

  return { sku, brand, name, category };
}

function splitBrand(text: string): { brand: string | null; rest: string } {
  let brand = MULTI_WORD_BRANDS.find((candidate) => text === candidate || text.startsWith(`${candidate} `));
  if (!brand) {
    brand = text.split(' ')[0];
  }

  const rest = text.slice(brand.length).trim();
  if (NOT_A_BRAND.includes(brand)) {
    return { brand: null, rest };
  }
  return { brand, rest };
}

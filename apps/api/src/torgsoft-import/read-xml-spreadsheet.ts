/**
 * Torgsoft saves some reports as ".xls" that are really Excel "XML Spreadsheet 2003" files.
 * ExcelJS cannot open them, but the format is simple: <Row> elements with <Cell><Data> inside.
 */

const TABLE_PATTERN = /<Table\b[\s\S]*?<\/Table>/;
const ROW_PATTERN = /<Row\b[^>]*?(?:\/>|>([\s\S]*?)<\/Row>)/g;
const CELL_PATTERN = /<Cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Cell>)/g;
const DATA_PATTERN = /<(?:ss:)?Data\b[^>]*>([\s\S]*?)<\/(?:ss:)?Data>/;
const TAG_PATTERN = /<[^>]+>/g;

const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };

/**
 * Reads the first worksheet. Each row is a list of cell texts where index 0 is column 1;
 * empty and skipped cells are ''.
 */
export function readXmlSpreadsheet(xml: string): string[][] {
  const table = TABLE_PATTERN.exec(xml);
  if (!table) {
    throw new Error('Not an XML spreadsheet: no <Table> found');
  }

  const rows: string[][] = [];
  for (const row of table[0].matchAll(ROW_PATTERN)) {
    rows.push(readCells(row[1] ?? ''));
  }
  return rows;
}

function readCells(rowXml: string): string[] {
  const cells: string[] = [];
  let column = 1;
  for (const cell of rowXml.matchAll(CELL_PATTERN)) {
    const attributes = cell[1];
    // ss:Index jumps to a column; ss:MergeAcross makes the cell cover the next N columns too.
    const index = readAttribute(attributes, 'Index');
    if (index) {
      column = Number(index);
    }
    cells[column - 1] = readData(cell[2] ?? '');
    column += 1 + Number(readAttribute(attributes, 'MergeAcross') ?? 0);
  }
  return Array.from(cells, (text) => text ?? '');
}

function readAttribute(attributes: string, name: string): string | null {
  const match = new RegExp(`ss:${name}="([^"]*)"`).exec(attributes);
  if (!match) {
    return null;
  }
  return match[1];
}

function readData(cellXml: string): string {
  const data = DATA_PATTERN.exec(cellXml);
  if (!data) {
    return '';
  }
  return decodeEntities(data[1].replace(TAG_PATTERN, '')).trim();
}

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) {
      return String.fromCodePoint(parseInt(code.slice(2), 16));
    }
    if (code.startsWith('#')) {
      return String.fromCodePoint(Number(code.slice(1)));
    }
    return ENTITIES[code.toLowerCase()] ?? entity;
  });
}

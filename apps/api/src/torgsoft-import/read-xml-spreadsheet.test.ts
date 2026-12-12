import { describe, expect, it } from 'vitest';
import { decodeEntities, readXmlSpreadsheet } from './read-xml-spreadsheet.js';

const xml = `<?xml version="1.0"?>
<Workbook xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Page 1">
<Table ss:ExpandedColumnCount="16">
<Row ss:Height="19.23"><Cell ss:Index="1" ss:MergeAcross="1" ss:StyleID="s1"><Data ss:Type="String">Title &amp; &quot;Shop&quot;</Data></Cell></Row>
<Row ss:Height="8.24"/>
<Row><Cell ss:Index="1"><Data ss:Type="String">01.09.2026</Data></Cell><Cell ss:Index="3" ss:MergeAcross="2"><Data ss:Type="String"> Soap </Data></Cell><Cell><Data ss:Type="Number">310.00</Data></Cell><Cell ss:Index="9" /></Row>
<Row><Cell><ss:Data ss:Type="String"><B>bold</B> text</ss:Data></Cell></Row>
</Table>
</Worksheet>
</Workbook>`;

describe('readXmlSpreadsheet', () => {
  it('reads rows with cells placed by ss:Index and ss:MergeAcross', () => {
    const rows = readXmlSpreadsheet(xml);

    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual(['Title & "Shop"']);
    expect(rows[1]).toEqual([]);
    // Soap starts at column 3 and covers 3-5, so the next cell is column 6.
    expect(rows[2]).toEqual(['01.09.2026', '', 'Soap', '', '', '310.00', '', '', '']);
    expect(rows[3]).toEqual(['bold text']);
  });

  it('fails on a file that is not an XML spreadsheet', () => {
    expect(() => readXmlSpreadsheet('<html></html>')).toThrow('no <Table>');
  });
});

describe('decodeEntities', () => {
  it('decodes named and numeric entities, keeping unknown ones', () => {
    expect(decodeEntities('a &lt;b&gt; &apos;c&apos; &#1058; &#x41; &nbsp; &amp;lt;')).toBe(
      "a <b> 'c' Т A &nbsp; &lt;",
    );
  });
});

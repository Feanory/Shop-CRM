import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { asText, createServer } from './server.js';

/** Connects a real MCP client to the server in memory, like Claude would over stdio. */
async function connect(get: (path: string) => Promise<unknown>) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await createServer(get).connect(serverSide);
  const client = new Client({ name: 'test', version: '1.0.0' });
  await client.connect(clientSide);
  return client;
}

describe('MCP server', () => {
  const get = vi.fn();

  beforeEach(() => {
    get.mockReset().mockResolvedValue([{ id: 1, name: 'Мило' }]);
  });

  it('exposes the read-only store tools', async () => {
    const client = await connect(get);

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name)).toEqual(['search_products', 'low_stock', 'sales_summary']);
  });

  it('search_products searches the API and returns JSON text', async () => {
    const client = await connect(get);

    const result = await client.callTool({ name: 'search_products', arguments: { query: 'ваніль' } });

    expect(get).toHaveBeenCalledWith(`/products?q=${encodeURIComponent('ваніль')}`);
    expect(result.content).toEqual(asText([{ id: 1, name: 'Мило' }]).content);
  });

  it('low_stock calls the low-stock report', async () => {
    const client = await connect(get);

    await client.callTool({ name: 'low_stock', arguments: {} });

    expect(get).toHaveBeenCalledWith('/reports/low-stock');
  });

  it('sales_summary passes the period', async () => {
    const client = await connect(get);

    await client.callTool({ name: 'sales_summary', arguments: { from: '2026-11-01', to: '2026-11-30' } });

    expect(get).toHaveBeenCalledWith('/reports/summary?from=2026-11-01&to=2026-11-30');
  });

  it('AC-24: sales_summary describes net revenue after returns and the returns total', async () => {
    const client = await connect(get);

    const { tools } = await client.listTools();
    const description = tools.find((tool) => tool.name === 'sales_summary')?.description;

    expect(description).toBe(
      'Net revenue (after returns), returns total, receipt count and top products for a period. Dates are ISO strings.',
    );
  });

  it('returns an error result when the API fails', async () => {
    get.mockRejectedValue(new Error('CRM API 503: down'));
    const client = await connect(get);

    const result = await client.callTool({ name: 'low_stock', arguments: {} });

    expect(result.isError).toBe(true);
  });
});

describe('asText', () => {
  it('wraps data as pretty JSON text content', () => {
    expect(asText({ a: 1 })).toEqual({ content: [{ type: 'text', text: '{\n  "a": 1\n}' }] });
  });
});

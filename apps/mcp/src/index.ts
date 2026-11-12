/**
 * MCP server for the store. Talks to the CRM REST API, never to the DB directly,
 * so all business rules stay in one place.
 *
 * Tools are READ-ONLY on purpose: the AI suggests, a human confirms writes in the UI.
 *
 * Add it to Claude Code (API must be running):
 *   claude mcp add store -- npx tsx /path/to/store-crm/apps/mcp/src/index.ts
 * Don't launch it through `pnpm run`: pnpm prints to stdout and breaks the stdio protocol.
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const API = process.env.CRM_API_URL ?? 'http://localhost:3000/api';

async function get(path: string) {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`CRM API ${res.status}: ${await res.text()}`);
  return res.json();
}

const text = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
});

const server = new McpServer({ name: 'store-crm', version: '0.1.0' });

server.registerTool(
  'search_products',
  {
    description:
      'Search store products by name, brand, SKU, barcode or scent note (e.g. "ваніль"). Returns price and stock.',
    inputSchema: { query: z.string().describe('Search text') },
  },
  async ({ query }) => text(await get(`/products?q=${encodeURIComponent(query)}`)),
);

server.registerTool(
  'low_stock',
  {
    description: 'List products whose stock is at or below the minimum — candidates for reordering.',
    inputSchema: {},
  },
  async () => text(await get('/reports/low-stock')),
);

server.registerTool(
  'sales_summary',
  {
    description: 'Revenue, receipt count and top products for a period. Dates are ISO strings.',
    inputSchema: {
      from: z.string().optional().describe('Start, e.g. 2026-11-01'),
      to: z.string().optional().describe('End, e.g. 2026-11-30'),
    },
  },
  async ({ from, to }) => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    return text(await get(`/reports/summary?${params}`));
  },
);

await server.connect(new StdioServerTransport());

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { summaryPath, type CrmGet } from './crm-api.js';

/**
 * MCP server with the store tools. All tools are READ-ONLY on purpose:
 * the AI suggests, a human confirms any change in the UI.
 */
export function createServer(get: CrmGet): McpServer {
  const server = new McpServer({ name: 'store-crm', version: '0.1.0' });

  server.registerTool(
    'search_products',
    {
      description:
        'Search store products by name, brand, SKU, barcode or scent note (e.g. "ваніль"). Returns price and stock.',
      inputSchema: { query: z.string().describe('Search text') },
    },
    async ({ query }) => asText(await get(`/products?q=${encodeURIComponent(query)}`)),
  );

  server.registerTool(
    'low_stock',
    {
      description: 'List products whose stock is at or below the minimum — candidates for reordering.',
      inputSchema: {},
    },
    async () => asText(await get('/reports/low-stock')),
  );

  server.registerTool(
    'sales_summary',
    {
      description:
        'Net revenue (after returns), returns total, receipt count and top products for a period. Dates are ISO strings.',
      inputSchema: {
        from: z.string().optional().describe('Start, e.g. 2026-11-01'),
        to: z.string().optional().describe('End, e.g. 2026-11-30'),
      },
    },
    async ({ from, to }) => asText(await get(summaryPath(from, to))),
  );

  return server;
}

/** Tool result with the data as pretty-printed JSON text. */
export function asText(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

/**
 * Entry point of the store MCP server. Talks to the CRM REST API, never to the DB directly,
 * so all business rules stay in one place.
 *
 * Add it to Claude Code (API must be running):
 *   claude mcp add store -- npx tsx /path/to/store-crm/apps/mcp/src/index.ts
 * Set MCP_API_TOKEN to the API token sent as the X-Api-Token header (empty means no token).
 * Set CRM_BASIC_AUTH to "user:password" when nginx basic auth sits in front of the API (production).
 * Don't launch it through `npm run`: npm prints to stdout and breaks the stdio protocol.
 */
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createCrmGet } from './crm-api.js';
import { createServer } from './server.js';

const apiUrl = process.env.CRM_API_URL ?? 'http://localhost:3000/api';
const token = process.env.MCP_API_TOKEN || undefined;
const basicAuth = process.env.CRM_BASIC_AUTH || undefined;
const server = createServer(createCrmGet(apiUrl, { token, basicAuth }));

await server.connect(new StdioServerTransport());

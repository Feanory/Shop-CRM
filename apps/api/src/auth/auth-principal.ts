import type { CurrentUser, Role } from '@crm/shared';

export type Principal = { kind: 'user'; user: CurrentUser; token: string } | { kind: 'mcp'; role: Role };

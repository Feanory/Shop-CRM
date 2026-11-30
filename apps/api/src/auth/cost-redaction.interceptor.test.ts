import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import type { Principal } from './auth-principal.js';
import { CostRedactionInterceptor } from './cost-redaction.interceptor.js';

const userPrincipal = (role: 'OWNER' | 'SELLER'): Principal => ({
  kind: 'user',
  user: { id: 1, name: 'U', login: 'u', role },
  token: 't',
});

const run = async (principal: Principal | undefined, body: unknown) => {
  const context = {
    switchToHttp: () => ({ getRequest: () => ({ principal }) }),
  } as unknown as ExecutionContext;
  const next: CallHandler = { handle: () => of(body) };
  return firstValueFrom(new CostRedactionInterceptor().intercept(context, next));
};

const payload = () => ({ id: 1, purchasePrice: '3.00', items: [{ unitCost: '1', qty: 2 }] });

describe('CostRedactionInterceptor', () => {
  it('AC-9: strips cost keys from the response of a SELLER', async () => {
    expect(await run(userPrincipal('SELLER'), payload())).toEqual({ id: 1, items: [{ qty: 2 }] });
  });

  it('AC-9: strips cost keys from an array response of a SELLER', async () => {
    expect(await run(userPrincipal('SELLER'), [payload()])).toEqual([{ id: 1, items: [{ qty: 2 }] }]);
  });

  it('passes an empty (undefined) response through for a SELLER', async () => {
    expect(await run(userPrincipal('SELLER'), undefined)).toBeUndefined();
  });

  it('leaves the response of an OWNER unchanged', async () => {
    expect(await run(userPrincipal('OWNER'), payload())).toEqual(payload());
  });

  it('leaves the response of the MCP principal unchanged', async () => {
    expect(await run({ kind: 'mcp', role: 'OWNER' }, payload())).toEqual(payload());
  });

  it('leaves the response unchanged when there is no principal', async () => {
    expect(await run(undefined, payload())).toEqual(payload());
  });
});

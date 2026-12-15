import { describe, expect, it } from 'vitest';
import { CodedException } from '../common/coded-exception.js';
import { Reflector } from '@nestjs/core';
import { NoMcp, Roles, SellerForbids } from './auth.decorators.js';
import { RolesGuard } from './roles.guard.js';
import { expectCoded } from '../test/expect-coded.js';

class Routes {
  plain() {}

  @Roles('OWNER')
  ownerOnly() {}

  @SellerForbids({ body: ['purchasePrice'], query: { sort: 'purchasePrice' } })
  products() {}
}

@NoMcp()
class NoMcpController {
  anything() {}
}

class HandlerNoMcp {
  @NoMcp()
  blocked() {}

  open() {}
}

@Roles('OWNER')
class OwnerController {
  anything() {}
}

const owner = { id: 1, name: 'Власник', login: 'owner', role: 'OWNER' };
const seller = { id: 2, name: 'Олена', login: 'olena', role: 'SELLER' };
const userPrincipal = (user: typeof owner | typeof seller) => ({ kind: 'user', user, token: 't' });
const mcp = { kind: 'mcp', role: 'OWNER' };

interface Req {
  method?: string;
  path?: string;
  principal?: unknown;
  body?: unknown;
  query?: Record<string, unknown>;
}

const contextFor = (req: Req, handler: () => void = Routes.prototype.plain, cls: unknown = Routes) => {
  const path = req.path ?? '/api/products';
  return {
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => ({
      getRequest: () => ({
        method: req.method ?? 'GET',
        path,
        url: path,
        headers: {},
        body: req.body,
        query: req.query ?? {},
        principal: req.principal,
      }),
    }),
  } as never;
};

// Same message as the catalog text; the explicit test below checks the code and status.
const FORBIDDEN = new CodedException('FORBIDDEN');

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());

  describe('MCP principal', () => {
    it('AC-33: allows GET on a regular route', () => {
      expect(guard.canActivate(contextFor({ principal: mcp }))).toBe(true);
    });

    it('AC-19: a refusal is 403 with code FORBIDDEN and the English catalog message', async () => {
      await expectCoded(() => guard.canActivate(contextFor({ principal: mcp, method: 'POST' })), 'FORBIDDEN');
    });

    it('AC-33: rejects POST with 403', () => {
      expect(() => guard.canActivate(contextFor({ principal: mcp, method: 'POST' }))).toThrow(FORBIDDEN);
    });

    it.each(['PUT', 'PATCH', 'DELETE'])('rejects %s', async (method) => {
      await expectCoded(() => guard.canActivate(contextFor({ principal: mcp, method })), 'FORBIDDEN');
    });

    it.each(['/api/users', '/api/USERS', '/api/Users/', '/api/users/3', '/api/auth/me', '/api/AUTH/me'])(
      'AC-34: rejects GET %s on a @NoMcp() controller regardless of path casing',
      (path) => {
        expect(() =>
          guard.canActivate(contextFor({ principal: mcp, path }, NoMcpController.prototype.anything, NoMcpController)),
        ).toThrow(FORBIDDEN);
      },
    );

    it('AC-34: rejects GET on a handler marked @NoMcp()', () => {
      expect(() =>
        guard.canActivate(
          contextFor({ principal: mcp, path: '/api/whatever' }, HandlerNoMcp.prototype.blocked, HandlerNoMcp),
        ),
      ).toThrow(FORBIDDEN);
    });

    it('AC-34: rejects POST /api/auth/logout on a @NoMcp() controller', () => {
      expect(() =>
        guard.canActivate(
          contextFor(
            { principal: mcp, method: 'POST', path: '/api/auth/logout' },
            NoMcpController.prototype.anything,
            NoMcpController,
          ),
        ),
      ).toThrow(FORBIDDEN);
    });

    it('allows GET on a handler without @NoMcp(), even under a /api/users path', () => {
      expect(
        guard.canActivate(
          contextFor({ principal: mcp, path: '/api/users' }, HandlerNoMcp.prototype.open, HandlerNoMcp),
        ),
      ).toBe(true);
    });

    it('does not block by path alone: GET /api/auth/me on a plain controller is allowed', () => {
      expect(guard.canActivate(contextFor({ principal: mcp, path: '/api/auth/me' }))).toBe(true);
    });

    it('lets a cookie owner through a @NoMcp() controller', () => {
      expect(
        guard.canActivate(
          contextFor({ principal: userPrincipal(owner) }, NoMcpController.prototype.anything, NoMcpController),
        ),
      ).toBe(true);
    });

    it('has owner rights: passes @Roles(OWNER) routes on GET', () => {
      expect(guard.canActivate(contextFor({ principal: mcp }, Routes.prototype.ownerOnly))).toBe(true);
    });

    it('passes @SellerForbids routes', () => {
      expect(
        guard.canActivate(contextFor({ principal: mcp, query: { sort: 'purchasePrice' } }, Routes.prototype.products)),
      ).toBe(true);
    });
  });

  describe('@Roles', () => {
    it('AC-8: rejects a seller on a @Roles(OWNER) handler with 403', () => {
      expect(() =>
        guard.canActivate(contextFor({ principal: userPrincipal(seller) }, Routes.prototype.ownerOnly)),
      ).toThrow(FORBIDDEN);
    });

    it('AC-8: rejects a seller on a @Roles(OWNER) controller', () => {
      expect(() =>
        guard.canActivate(
          contextFor({ principal: userPrincipal(seller) }, OwnerController.prototype.anything, OwnerController),
        ),
      ).toThrow(FORBIDDEN);
    });

    it('lets the owner through a @Roles(OWNER) handler', () => {
      expect(guard.canActivate(contextFor({ principal: userPrincipal(owner) }, Routes.prototype.ownerOnly))).toBe(true);
    });

    it('lets a seller through a route without @Roles', () => {
      expect(guard.canActivate(contextFor({ principal: userPrincipal(seller) }))).toBe(true);
    });
  });

  describe('@SellerForbids', () => {
    const sellerOn = (req: Req) =>
      contextFor({ principal: userPrincipal(seller), method: 'POST', ...req }, Routes.prototype.products);

    it.each([
      ['0', 0],
      ['null', null],
      ['a string', 'abc'],
      ['-1', -1],
      ['undefined', undefined],
    ])('AC-13: rejects a seller with purchasePrice: %s in the body', (_label, value) => {
      expect(() => guard.canActivate(sellerOn({ body: { name: 'Крем', purchasePrice: value } }))).toThrow(FORBIDDEN);
    });

    it('AC-9a: rejects a seller with sort=purchasePrice in the query', () => {
      expect(() => guard.canActivate(sellerOn({ method: 'GET', query: { sort: 'purchasePrice' } }))).toThrow(FORBIDDEN);
    });

    it('lets a seller send a body without the forbidden key', () => {
      expect(guard.canActivate(sellerOn({ body: { name: 'Крем', salePrice: '100.00' } }))).toBe(true);
    });

    it('lets a seller use another sort', () => {
      expect(guard.canActivate(sellerOn({ method: 'GET', query: { sort: 'name' } }))).toBe(true);
    });

    it('lets a seller through when the body is missing', () => {
      expect(guard.canActivate(sellerOn({ body: undefined }))).toBe(true);
    });

    it('lets the owner send purchasePrice and sort by it', () => {
      const ctx = contextFor(
        {
          principal: userPrincipal(owner),
          method: 'POST',
          body: { purchasePrice: 0 },
          query: { sort: 'purchasePrice' },
        },
        Routes.prototype.products,
      );
      expect(guard.canActivate(ctx)).toBe(true);
    });
  });

  it('passes a request without a principal (public route)', () => {
    expect(guard.canActivate(contextFor({ principal: undefined, method: 'POST', path: '/api/auth/login' }))).toBe(true);
  });
});

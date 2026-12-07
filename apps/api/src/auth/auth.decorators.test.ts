import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';
import {
  CurrentPrincipal,
  CurrentUser,
  IS_PUBLIC_KEY,
  NO_MCP_KEY,
  NoMcp,
  Public,
  ROLES_KEY,
  Roles,
  SELLER_FORBIDS_KEY,
  SKIP_CSRF_KEY,
  SellerForbids,
  SkipCsrf,
} from './auth.decorators.js';

const reflector = new Reflector();

class Sample {
  @Public()
  open() {}

  @Roles('OWNER')
  ownerOnly() {}

  @SellerForbids({ body: ['purchasePrice'], query: { sort: 'purchasePrice' } })
  guarded() {}

  plain() {}

  withUser(@CurrentUser() _user: unknown) {}

  withPrincipal(@CurrentPrincipal() _principal: unknown) {}
}

describe('@Public', () => {
  it('marks the handler as public', () => {
    expect(reflector.get(IS_PUBLIC_KEY, Sample.prototype.open)).toBe(true);
  });

  it('leaves other handlers unmarked', () => {
    expect(reflector.get(IS_PUBLIC_KEY, Sample.prototype.plain)).toBeUndefined();
  });

  it('can be put on a class', () => {
    @Public()
    class Open {}
    expect(reflector.get(IS_PUBLIC_KEY, Open)).toBe(true);
  });
});

describe('@Roles', () => {
  it('stores the allowed roles on the handler', () => {
    expect(reflector.get(ROLES_KEY, Sample.prototype.ownerOnly)).toEqual(['OWNER']);
  });

  it('can be put on a class', () => {
    @Roles('OWNER')
    class OwnerOnly {}
    expect(reflector.get(ROLES_KEY, OwnerOnly)).toEqual(['OWNER']);
  });
});

describe('@SellerForbids', () => {
  it('stores the body keys and query values on the handler', () => {
    expect(reflector.get(SELLER_FORBIDS_KEY, Sample.prototype.guarded)).toEqual({
      body: ['purchasePrice'],
      query: { sort: 'purchasePrice' },
    });
  });

  it('leaves other handlers unmarked', () => {
    expect(reflector.get(SELLER_FORBIDS_KEY, Sample.prototype.plain)).toBeUndefined();
  });
});

describe('@CurrentUser', () => {
  const getFactory = () => {
    const args = Reflect.getMetadata('__routeArguments__', Sample, 'withUser') as Record<
      string,
      { factory: (data: unknown, ctx: unknown) => unknown }
    >;
    return Object.values(args)[0].factory;
  };
  const contextWith = (principal: unknown) => ({
    switchToHttp: () => ({ getRequest: () => ({ principal }) }),
  });

  it('returns the user of a cookie principal', () => {
    const user = { id: 2, name: 'Олена', login: 'olena', role: 'SELLER' };
    expect(getFactory()(undefined, contextWith({ kind: 'user', user, token: 't' }))).toBe(user);
  });

  it('returns undefined for an MCP principal', () => {
    expect(getFactory()(undefined, contextWith({ kind: 'mcp', role: 'OWNER' }))).toBeUndefined();
  });

  it('returns undefined when there is no principal', () => {
    expect(getFactory()(undefined, contextWith(undefined))).toBeUndefined();
  });
});

describe('@CurrentPrincipal', () => {
  const getFactory = () => {
    const args = Reflect.getMetadata('__routeArguments__', Sample, 'withPrincipal') as Record<
      string,
      { factory: (data: unknown, ctx: unknown) => unknown }
    >;
    return Object.values(args)[0].factory;
  };
  const contextWith = (principal: unknown) => ({
    switchToHttp: () => ({ getRequest: () => ({ principal }) }),
  });

  it('returns the cookie principal as is, with its token', () => {
    const principal = { kind: 'user', user: { id: 2 }, token: 't' };
    expect(getFactory()(undefined, contextWith(principal))).toBe(principal);
  });

  it('returns the MCP principal as is', () => {
    const principal = { kind: 'mcp', role: 'OWNER' };
    expect(getFactory()(undefined, contextWith(principal))).toBe(principal);
  });

  it('returns undefined when there is no principal', () => {
    expect(getFactory()(undefined, contextWith(undefined))).toBeUndefined();
  });
});

describe('@NoMcp', () => {
  it('marks a class', () => {
    @NoMcp()
    class Blocked {}
    expect(reflector.get(NO_MCP_KEY, Blocked)).toBe(true);
  });

  it('marks a handler and leaves others unmarked', () => {
    class Mixed {
      @NoMcp()
      blocked() {}

      open() {}
    }
    expect(reflector.get(NO_MCP_KEY, Mixed.prototype.blocked)).toBe(true);
    expect(reflector.get(NO_MCP_KEY, Mixed.prototype.open)).toBeUndefined();
  });
});

describe('@SkipCsrf', () => {
  it('marks a handler and leaves others unmarked', () => {
    class Mixed {
      @SkipCsrf()
      hook() {}

      other() {}
    }
    expect(reflector.get(SKIP_CSRF_KEY, Mixed.prototype.hook)).toBe(true);
    expect(reflector.get(SKIP_CSRF_KEY, Mixed.prototype.other)).toBeUndefined();
  });

  it('marks a class', () => {
    @SkipCsrf()
    class Hooks {}
    expect(reflector.get(SKIP_CSRF_KEY, Hooks)).toBe(true);
  });

  it('is independent of @Public', () => {
    class Mixed {
      @Public()
      open() {}
    }
    expect(reflector.get(SKIP_CSRF_KEY, Mixed.prototype.open)).toBeUndefined();
  });
});

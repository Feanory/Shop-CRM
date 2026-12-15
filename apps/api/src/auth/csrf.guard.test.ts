import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';
import { Public, SkipCsrf } from './auth.decorators.js';
import { CsrfGuard } from './csrf.guard.js';
import { expectCoded } from '../test/expect-coded.js';

class Routes {
  normal() {}

  @Public()
  login() {}

  @SkipCsrf()
  hook() {}
}

@SkipCsrf()
class SkippedClass {
  inherited() {}
}

const contextFor = (method: string, headers: Record<string, string>, handler: () => void = Routes.prototype.normal) =>
  ({
    getHandler: () => handler,
    getClass: () => Routes,
    switchToHttp: () => ({
      getRequest: () => ({ method, url: '/api/products', path: '/api/products', headers }),
    }),
  }) as never;

describe('CsrfGuard', () => {
  const guard = new CsrfGuard(new Reflector());

  it('lets GET through without the header', () => {
    expect(guard.canActivate(contextFor('GET', {}))).toBe(true);
  });

  it('AC-8: rejects POST without X-Requested-With with 403 FORBIDDEN', async () => {
    await expectCoded(() => guard.canActivate(contextFor('POST', {})), 'FORBIDDEN');
  });

  it.each(['PUT', 'PATCH', 'DELETE'])('rejects %s without the header', async (method) => {
    await expectCoded(() => guard.canActivate(contextFor(method, {})), 'FORBIDDEN');
  });

  it('rejects a header with a wrong value', async () => {
    await expectCoded(
      () => guard.canActivate(contextFor('POST', { 'x-requested-with': 'XMLHttpRequest' })),
      'FORBIDDEN',
    );
  });

  it('lets POST with X-Requested-With: crm through', () => {
    expect(guard.canActivate(contextFor('POST', { 'x-requested-with': 'crm' }))).toBe(true);
  });

  it('also rejects POST on a @Public route (login CSRF)', async () => {
    await expectCoded(() => guard.canActivate(contextFor('POST', {}, Routes.prototype.login)), 'FORBIDDEN');
  });

  it('exempts requests that carry X-Api-Token (MCP)', () => {
    expect(guard.canActivate(contextFor('POST', { 'x-api-token': 'a'.repeat(32) }))).toBe(true);
  });

  it('@SkipCsrf: lets POST without the header through on the marked handler', () => {
    expect(guard.canActivate(contextFor('POST', {}, Routes.prototype.hook))).toBe(true);
  });

  it('@SkipCsrf: still rejects POST without the header on the other handlers of the same class', async () => {
    await expectCoded(() => guard.canActivate(contextFor('POST', {}, Routes.prototype.normal)), 'FORBIDDEN');
    await expectCoded(() => guard.canActivate(contextFor('POST', {}, Routes.prototype.login)), 'FORBIDDEN');
  });

  it('@SkipCsrf: a class-level mark exempts its handlers only', async () => {
    const context = {
      getHandler: () => SkippedClass.prototype.inherited,
      getClass: () => SkippedClass,
      switchToHttp: () => ({ getRequest: () => ({ method: 'POST', url: '/x', path: '/x', headers: {} }) }),
    } as never;
    expect(guard.canActivate(context)).toBe(true);
    await expectCoded(() => guard.canActivate(contextFor('POST', {})), 'FORBIDDEN');
  });
});

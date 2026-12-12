import { BadRequestException, HttpException, Logger, NotFoundException } from '@nestjs/common';
import type { ArgumentsHost } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { ReportExceptionsFilter } from './report-exceptions.filter.js';

interface FakeRequest {
  method: string;
  url: string;
  route?: { path: string };
  principal?: unknown;
}

const RESPONSE = { fake: 'response' };

const hostFor = (request: FakeRequest): ArgumentsHost => {
  return {
    getType: () => 'http',
    getArgs: () => [request, RESPONSE],
    getArgByIndex: (index: number) => [request, RESPONSE][index],
    switchToHttp: () => ({ getRequest: () => request, getResponse: () => RESPONSE, getNext: () => undefined }),
    switchToRpc: () => {
      throw new Error('not rpc');
    },
    switchToWs: () => {
      throw new Error('not ws');
    },
  } as unknown as ArgumentsHost;
};

const salesRequest = (): FakeRequest => ({
  method: 'POST',
  url: '/api/sales/42/returns?x=1',
  route: { path: '/api/sales/:id/returns' },
});

describe('ReportExceptionsFilter', () => {
  let reporter: FakeReporter;
  let reply: ReturnType<typeof vi.fn>;
  let filter: ReportExceptionsFilter;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    reporter = createFakeReporter();
    reply = vi.fn();
    filter = new ReportExceptionsFilter(asReporter(reporter));
    // Nest gives BaseExceptionFilter the HTTP adapter through DI; here it is a stub that records the reply.
    (filter as unknown as { applicationRef: unknown }).applicationRef = {
      reply,
      end: vi.fn(),
      isHeadersSent: () => false,
    };
  });

  describe('what is reported', () => {
    it('AC-1: reports an unexpected error with the route template', () => {
      const failure = new TypeError('x is undefined');

      filter.catch(failure, hostFor(salesRequest()));

      expect(reporter.report).toHaveBeenCalledTimes(1);
      expect(reporter.report).toHaveBeenCalledWith(
        failure,
        expect.objectContaining({ route: 'POST /api/sales/:id/returns' }),
      );
    });

    it('AC-1: the route tag is the template, never the real id or the query string', () => {
      filter.catch(new Error('boom'), hostFor(salesRequest()));

      const context = reporter.report.mock.calls[0][1] as { route: string };
      expect(context.route).not.toContain('42');
      expect(context.route).not.toContain('?');
    });

    it('AC-1: reports an HttpException with status 500', () => {
      const failure = new HttpException('broken', 500);

      filter.catch(failure, hostFor(salesRequest()));

      expect(reporter.report).toHaveBeenCalledWith(failure, expect.anything());
    });

    it('AC-2: reports an HttpException 503 (status 500 or more)', () => {
      const failure = new HttpException('unavailable', 503);

      filter.catch(failure, hostFor(salesRequest()));

      expect(reporter.report).toHaveBeenCalledTimes(1);
    });

    it('reports a thrown non-Error value', () => {
      filter.catch('just a string', hostFor(salesRequest()));

      expect(reporter.report).toHaveBeenCalledWith('just a string', expect.anything());
    });
  });

  describe('what is not reported', () => {
    it.each([400, 401, 403, 404, 413, 429])('AC-2: status %i sends no event', (status) => {
      filter.catch(new HttpException('Товар «Мус Old» в архіві', status), hostFor(salesRequest()));

      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-2: the named Nest exceptions BadRequest and NotFound send no event', () => {
      filter.catch(new BadRequestException('Товар «Мус Old» в архіві'), hostFor(salesRequest()));
      filter.catch(new NotFoundException(), hostFor(salesRequest()));

      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-7a: an error in the envelope route is not reported', () => {
      const request: FakeRequest = {
        method: 'POST',
        url: '/api/errors/envelope',
        route: { path: '/api/errors/envelope' },
      };

      filter.catch(new Error('intake broke'), hostFor(request));
      filter.catch(new HttpException('GlitchTip down', 502), hostFor(request));

      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-7a: an error in the alerts webhook is not reported, and the secret is not needed to match', () => {
      const request: FakeRequest = {
        method: 'POST',
        url: '/api/errors/alerts/some-real-secret-value',
        route: { path: '/api/errors/alerts/:secret' },
      };

      filter.catch(new Error('telegram broke'), hostFor(request));

      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-7a: the exclusion also holds when the route is unknown and only the url is known', () => {
      const request: FakeRequest = { method: 'POST', url: '/api/errors/alerts/x?y=1' };

      filter.catch(new Error('telegram broke'), hostFor(request));

      expect(reporter.report).not.toHaveBeenCalled();
    });

    it('AC-7a: a route that only starts similarly (/api/errors-log) is still reported', () => {
      const request: FakeRequest = { method: 'GET', url: '/api/errors-log', route: { path: '/api/errors-log' } };

      filter.catch(new Error('boom'), hostFor(request));

      expect(reporter.report).toHaveBeenCalledTimes(1);
    });
  });

  describe('user', () => {
    it('AC-18: a logged-in user is sent as { id, role } and nothing else', () => {
      const request: FakeRequest = {
        ...salesRequest(),
        principal: {
          kind: 'user',
          token: 'secret-session-token',
          user: { id: 4, name: 'Олена Петренко', login: 'olena', role: 'SELLER' },
        },
      };

      filter.catch(new Error('boom'), hostFor(request));

      const context = reporter.report.mock.calls[0][1] as { user: unknown };
      expect(context.user).toEqual({ id: '4', role: 'SELLER' });
      expect(JSON.stringify(reporter.report.mock.calls)).not.toContain('secret-session-token');
      expect(JSON.stringify(reporter.report.mock.calls)).not.toContain('Олена');
      expect(JSON.stringify(reporter.report.mock.calls)).not.toContain('olena');
    });

    it('AC-18: an MCP principal is sent as { id: "mcp" }', () => {
      const request: FakeRequest = { ...salesRequest(), principal: { kind: 'mcp', role: 'OWNER' } };

      filter.catch(new Error('boom'), hostFor(request));

      const context = reporter.report.mock.calls[0][1] as { user: unknown };
      expect(context.user).toEqual({ id: 'mcp' });
    });

    it('AC-18: no principal means no user', () => {
      filter.catch(new Error('boom'), hostFor(salesRequest()));

      const context = reporter.report.mock.calls[0][1] as { user?: unknown };
      expect(context.user).toBeUndefined();
    });
  });

  describe('the client response stays as Nest makes it', () => {
    it('answers an unexpected error with 500 and the default body', () => {
      filter.catch(new Error('secret internals'), hostFor(salesRequest()));

      expect(reply).toHaveBeenCalledTimes(1);
      expect(reply).toHaveBeenCalledWith(RESPONSE, { statusCode: 500, message: 'Internal server error' }, 500);
    });

    it('answers an HttpException with its own body and status, reported or not', () => {
      filter.catch(new BadRequestException('Товар «Мус Old» в архіві'), hostFor(salesRequest()));
      filter.catch(new HttpException('unavailable', 503), hostFor(salesRequest()));

      expect(reply).toHaveBeenNthCalledWith(
        1,
        RESPONSE,
        expect.objectContaining({ statusCode: 400, message: 'Товар «Мус Old» в архіві' }),
        400,
      );
      expect(reply).toHaveBeenNthCalledWith(2, RESPONSE, expect.anything(), 503);
    });

    it('still answers for the excluded routes', () => {
      const request: FakeRequest = {
        method: 'POST',
        url: '/api/errors/envelope',
        route: { path: '/api/errors/envelope' },
      };

      filter.catch(new Error('intake broke'), hostFor(request));

      expect(reply).toHaveBeenCalledWith(RESPONSE, { statusCode: 500, message: 'Internal server error' }, 500);
    });
  });
});

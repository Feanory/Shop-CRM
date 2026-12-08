import { ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { ErrorReporter, type ErrorContext } from './error-reporter.js';

interface FilterRequest {
  method?: string;
  url?: string;
  route?: { path?: string };
  principal?: {
    kind?: string;
    role?: string;
    user?: { id: number | string; role?: string };
  };
}

/** Routes for the error tracking itself: reporting their failures could loop. */
const isTrackingRoute = (request: FilterRequest): boolean => {
  const path = request.route?.path ?? (request.url ?? '').split('?')[0];
  return path.startsWith('/api/errors/');
};

const readUser = (request: FilterRequest): ErrorContext['user'] => {
  const principal = request.principal;
  if (principal === undefined) {
    return undefined;
  }
  if (principal.kind === 'mcp') {
    return { id: 'mcp' };
  }
  if (principal.user !== undefined) {
    return { id: String(principal.user.id), role: principal.user.role };
  }
  return undefined;
};

const shouldReport = (exception: unknown): boolean => {
  if (!(exception instanceof HttpException)) {
    return true;
  }
  return exception.getStatus() >= 500;
};

/** Reports unexpected errors, then answers exactly as Nest would. */
@Catch()
export class ReportExceptionsFilter extends BaseExceptionFilter {
  constructor(private readonly reporter: ErrorReporter) {
    super();
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    try {
      this.reportIfNeeded(exception, host);
    } catch {
      // Reporting must never change the answer to the client.
    }
    super.catch(exception, host);
  }

  private reportIfNeeded(exception: unknown, host: ArgumentsHost): void {
    if (!shouldReport(exception)) {
      return;
    }
    const request = host.switchToHttp().getRequest<FilterRequest>();
    if (isTrackingRoute(request)) {
      return;
    }
    const context: ErrorContext = {};
    if (request.route?.path !== undefined) {
      context.route = `${request.method} ${request.route.path}`;
    }
    const user = readUser(request);
    if (user !== undefined) {
      context.user = user;
    }
    this.reporter.report(exception, context);
  }
}

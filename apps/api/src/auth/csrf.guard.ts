import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class CsrfGuard implements CanActivate {
  // Applies to @Public routes too (login CSRF), so the reflector is not consulted.
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ method: string; headers: Record<string, unknown> }>();
    if (SAFE_METHODS.includes(request.method)) {
      return true;
    }
    if (request.headers['x-api-token'] !== undefined) {
      return true;
    }
    if (request.headers['x-requested-with'] === 'crm') {
      return true;
    }
    throw new ForbiddenException('Недостатньо прав');
  }
}

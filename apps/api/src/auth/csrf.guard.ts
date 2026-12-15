import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CodedException } from '../common/coded-exception.js';
import { SKIP_CSRF_KEY } from './auth.decorators.js';

const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class CsrfGuard implements CanActivate {
  // Applies to @Public routes too (login CSRF); only an explicit @SkipCsrf() opts out.
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ method: string; headers: Record<string, unknown> }>();
    if (SAFE_METHODS.includes(request.method)) {
      return true;
    }
    if (
      this.reflector.getAllAndOverride<boolean | undefined>(SKIP_CSRF_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    ) {
      return true;
    }
    if (request.headers['x-api-token'] !== undefined) {
      return true;
    }
    if (request.headers['x-requested-with'] === 'crm') {
      return true;
    }
    throw new CodedException('FORBIDDEN');
  }
}

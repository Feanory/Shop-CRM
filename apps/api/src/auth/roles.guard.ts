import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@crm/shared';
import { ROLES_KEY, SELLER_FORBIDS_KEY, type SellerForbidsOptions } from './auth.decorators.js';
import type { Principal } from './auth-principal.js';

interface RolesRequest {
  method: string;
  path: string;
  body?: unknown;
  query?: Record<string, unknown>;
  principal?: Principal;
}

const MCP_BLOCKED_PREFIXES = ['/api/users', '/api/auth'];

const isUnderPrefix = (path: string, prefix: string): boolean => path === prefix || path.startsWith(`${prefix}/`);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RolesRequest>();
    const principal = request.principal;
    if (!principal) {
      return true;
    }

    if (principal.kind === 'mcp') {
      if (request.method !== 'GET') {
        throw this.forbidden();
      }
      for (const prefix of MCP_BLOCKED_PREFIXES) {
        if (isUnderPrefix(request.path, prefix)) {
          throw this.forbidden();
        }
      }
      return true;
    }

    const role = principal.user.role;
    const targets = [context.getHandler(), context.getClass()];
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, targets);
    if (roles && !roles.includes(role)) {
      throw this.forbidden();
    }

    if (role === 'SELLER') {
      const forbids = this.reflector.getAllAndOverride<SellerForbidsOptions | undefined>(SELLER_FORBIDS_KEY, targets);
      if (forbids && this.violates(forbids, request)) {
        throw this.forbidden();
      }
    }
    return true;
  }

  private violates(forbids: SellerForbidsOptions, request: RolesRequest): boolean {
    const body = request.body;
    if (forbids.body && body !== null && typeof body === 'object') {
      for (const key of forbids.body) {
        if (Object.prototype.hasOwnProperty.call(body, key)) {
          return true;
        }
      }
    }
    if (forbids.query && request.query) {
      for (const [key, value] of Object.entries(forbids.query)) {
        if (String(request.query[key]) === value) {
          return true;
        }
      }
    }
    return false;
  }

  private forbidden() {
    return new ForbiddenException('Недостатньо прав');
  }
}

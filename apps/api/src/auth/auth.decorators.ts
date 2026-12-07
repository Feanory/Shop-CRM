import { SetMetadata, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@crm/shared';
import type { Principal } from './auth-principal.js';

export const IS_PUBLIC_KEY = 'auth:isPublic';
export const ROLES_KEY = 'auth:roles';
export const SELLER_FORBIDS_KEY = 'auth:sellerForbids';
export const NO_MCP_KEY = 'auth:noMcp';
export const SKIP_CSRF_KEY = 'auth:skipCsrf';

export interface SellerForbidsOptions {
  /** Body keys a seller must not send (presence is enough, even `undefined`). */
  body?: string[];
  /** Query params a seller must not send with the given value. */
  query?: Record<string, string>;
}

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

/** Blocks MCP principals from this handler or controller. */
export const NoMcp = () => SetMetadata(NO_MCP_KEY, true);

/** Skips the CSRF header check on this handler or controller (for webhooks that cannot add headers). */
export const SkipCsrf = () => SetMetadata(SKIP_CSRF_KEY, true);

export const SellerForbids = (options: SellerForbidsOptions) => SetMetadata(SELLER_FORBIDS_KEY, options);

export const CurrentPrincipal = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<{ principal?: Principal }>();
  return request.principal;
});

export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<{ principal?: Principal }>();
  if (request.principal?.kind === 'user') {
    return request.principal.user;
  }
  return undefined;
});

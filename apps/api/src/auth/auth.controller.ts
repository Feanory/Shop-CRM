import { Body, Controller, ForbiddenException, Get, HttpCode, Inject, Post, Res, UseGuards } from '@nestjs/common';
import { AUTH_CONFIG, AuthGuard, type AuthConfig } from './auth.guard.js';
import { CurrentPrincipal, Public } from './auth.decorators.js';
import type { Principal } from './auth-principal.js';
import { AuthService } from './auth.service.js';
import { CsrfGuard } from './csrf.guard.js';
import { RolesGuard } from './roles.guard.js';
import { clearedSessionCookie, sessionCookie } from './session-cookie.js';
import { SessionsService } from './sessions.service.js';
import { UsersService } from './users.service.js';

interface HeaderResponse {
  setHeader(name: string, value: string): unknown;
}

const FORBIDDEN_MESSAGE = 'Недостатньо прав';

type UserPrincipal = Extract<Principal, { kind: 'user' }>;

const requireUserPrincipal = (principal: Principal): UserPrincipal => {
  if (principal.kind === 'mcp') {
    throw new ForbiddenException(FORBIDDEN_MESSAGE);
  }
  return principal;
};

@Controller('auth')
@UseGuards(AuthGuard, CsrfGuard, RolesGuard)
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly users: UsersService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Res({ passthrough: true }) res: HeaderResponse) {
    const { user, token } = await this.auth.login(body);
    res.setHeader('Set-Cookie', sessionCookie(token, { secure: this.config.cookieSecure }));
    return user;
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@CurrentPrincipal() principal: Principal, @Res({ passthrough: true }) res: HeaderResponse) {
    if (principal.kind === 'user') {
      await this.sessions.revoke(principal.token);
    }
    res.setHeader('Set-Cookie', clearedSessionCookie());
    return { ok: true };
  }

  @Get('me')
  me(@CurrentPrincipal() principal: Principal) {
    return requireUserPrincipal(principal).user;
  }

  @Post('password')
  @HttpCode(200)
  async changePassword(@CurrentPrincipal() principal: Principal, @Body() body: unknown) {
    const userPrincipal = requireUserPrincipal(principal);
    return this.users.changeOwnPassword(userPrincipal.user.id, userPrincipal.token, body);
  }
}

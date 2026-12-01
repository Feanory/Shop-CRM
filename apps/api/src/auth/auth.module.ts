import { Module } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { CostRedactionInterceptor } from './cost-redaction.interceptor.js';
import { AUTH_CONFIG, AuthGuard } from './auth.guard.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CsrfGuard } from './csrf.guard.js';
import { RolesGuard } from './roles.guard.js';
import { readAuthEnv } from './startup-config.js';
import { SessionsService } from './sessions.service.js';
import { UsersBootstrap } from './users.bootstrap.js';
import { UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  controllers: [AuthController, UsersController],
  providers: [
    SessionsService,
    UsersService,
    AuthService,
    UsersBootstrap,
    AuthGuard,
    CsrfGuard,
    RolesGuard,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: CostRedactionInterceptor },
    { provide: AUTH_CONFIG, useFactory: () => readAuthEnv(process.env) },
  ],
  exports: [SessionsService, AUTH_CONFIG],
})
export class AuthModule {}

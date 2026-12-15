import 'reflect-metadata';
import { Body, Controller, Get, HttpCode, Post, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, Matches, MinLength } from 'class-validator';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from './app.module.js';
import { configureApp } from './app-setup.js';
import { Public } from './auth/auth.decorators.js';
import { CodedException } from './common/coded-exception.js';
import { PrismaService } from './prisma/prisma.service.js';
import { createTestPrisma } from './test/test-database.js';

class ProbeDto {
  @Matches(/^[a-z0-9._-]{3,32}$/, {
    message: 'Login: 3–32 characters, Latin letters, digits, . _ -',
    context: { code: 'LOGIN_INVALID' },
  })
  login!: string;

  @MinLength(8, { message: 'Password must be at least 8 characters', context: { code: 'PASSWORD_TOO_SHORT' } })
  password!: string;

  @IsString()
  note!: string;
}

// Test-only routes: no real route throws CodedException yet (T-07..T-11 move the throws).
@Public()
@Controller('i18n-probe')
class ProbeController {
  @Get('coded')
  coded() {
    throw new CodedException('SALE_NOT_FOUND', { id: 999 });
  }

  @Post('validate')
  @HttpCode(200)
  validate(@Body() body: ProbeDto) {
    return body;
  }
}

describe('configureApp (real AppModule, PostgreSQL)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  beforeAll(async () => {
    // The app reads these at start; CI has no .env.
    process.env.MCP_API_TOKEN = 'm'.repeat(40);
    process.env.OWNER_LOGIN = 'int-owner';
    process.env.OWNER_PASSWORD = 'int-owner-password';
    prisma = createTestPrisma();
    await prisma.$connect();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers: [ProbeController] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', 'localhost');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('AC-15: a CodedException answers with status, error, code, params and the English message', async () => {
    const response = await fetch(`${baseUrl}/api/i18n-probe/coded`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'SALE_NOT_FOUND',
      params: { id: 999 },
      message: 'Sale #999 not found',
    });
  });

  it('AC-15: one coded validation failure gives errors[] and the top-level code', async () => {
    const response = await fetch(`${baseUrl}/api/i18n-probe/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'crm' },
      body: JSON.stringify({ login: 'a', password: 'long-enough-password', note: 'x' }),
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: ['Login: 3–32 characters, Latin letters, digits, . _ -'],
      errors: [{ code: 'LOGIN_INVALID', message: 'Login: 3–32 characters, Latin letters, digits, . _ -' }],
      code: 'LOGIN_INVALID',
    });
  });

  it('AC-15: two failures give one item each and no top-level code; an uncoded built-in item has no code (AC-16)', async () => {
    const response = await fetch(`${baseUrl}/api/i18n-probe/validate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-requested-with': 'crm' },
      body: JSON.stringify({ login: 'a', password: '123', note: 5 }),
    });

    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      message: string[];
      errors: { code?: string; message: string }[];
      code?: string;
    };
    expect(body.errors.map((item) => item.code)).toEqual(['LOGIN_INVALID', 'PASSWORD_TOO_SHORT', undefined]);
    expect(body.errors[2].message).toBe('note must be a string');
    expect(body.message).toEqual(body.errors.map((item) => item.message));
    expect(body.code).toBeUndefined();
  });

  it('AC-16: framework errors keep Nest shape without code (unknown route)', async () => {
    const response = await fetch(`${baseUrl}/api/no-such-route`);
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(404);
    expect(body.message).toBe('Cannot GET /api/no-such-route');
    expect(body).not.toHaveProperty('code');
  });
});

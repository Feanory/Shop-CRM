import 'reflect-metadata';
import { Controller, NotFoundException, Post } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { ErrorReporter } from './error-reporter.js';
import { ReportExceptionsFilter } from './report-exceptions.filter.js';

@Controller('sales')
class TestSalesController {
  @Post(':id/returns')
  fail(): never {
    throw new Error('secret internals');
  }

  @Post(':id/missing')
  missing(): never {
    throw new NotFoundException('Продаж не знайдено');
  }
}

describe('ReportExceptionsFilter (HTTP)', () => {
  let app: INestApplication;
  let baseUrl: string;
  let reporter: FakeReporter;

  beforeEach(async () => {
    reporter = createFakeReporter();
    const moduleRef = await Test.createTestingModule({
      controllers: [TestSalesController],
      providers: [
        { provide: ErrorReporter, useValue: reporter },
        { provide: APP_FILTER, useClass: ReportExceptionsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.setGlobalPrefix('api');
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', 'localhost');
  });

  afterEach(async () => {
    await app.close();
  });

  it('AC-1: a thrown Error gives Nest\'s default 500 body and one event tagged with the route template', async () => {
    const response = await fetch(`${baseUrl}/api/sales/42/returns?x=1`, { method: 'POST' });

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ statusCode: 500, message: 'Internal server error' });
    expect(reporter.report).toHaveBeenCalledTimes(1);
    expect(reporter.report).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'secret internals' }),
      expect.objectContaining({ route: 'POST /api/sales/:id/returns' }),
    );
  });

  it('AC-2: a NotFoundException gives 404 with its own body and no event', async () => {
    const response = await fetch(`${baseUrl}/api/sales/42/missing`, { method: 'POST' });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ statusCode: 404, message: 'Продаж не знайдено' });
    expect(reporter.report).not.toHaveBeenCalled();
  });
});

import { describe, it, expect } from 'vitest';
import { parseNodeStackLine } from './node-stack-parser.js';

describe('parseNodeStackLine', () => {
  it('parses `at fn (file:line:col)` with a file:// URL (Node 22 ESM)', () => {
    const frame = parseNodeStackLine('    at SalesService.create (file:///app/dist/sales/sales.service.js:45:20)');

    expect(frame).toEqual({
      filename: '/app/dist/sales/sales.service.js',
      function: 'SalesService.create',
      lineno: 45,
      colno: 20,
      in_app: true,
    });
  });

  it('parses `at file:line:col` without a function name', () => {
    const frame = parseNodeStackLine('    at file:///app/dist/main.js:30:3');

    expect(frame).toMatchObject({
      filename: '/app/dist/main.js',
      lineno: 30,
      colno: 3,
      in_app: true,
    });
  });

  it('parses `at async fn (...)` and drops the async prefix from the function name', () => {
    const frame = parseNodeStackLine(
      '    at async SalesController.create (file:///app/dist/sales/sales.controller.js:22:16)',
    );

    expect(frame).toMatchObject({
      filename: '/app/dist/sales/sales.controller.js',
      function: 'SalesController.create',
      lineno: 22,
      colno: 16,
      in_app: true,
    });
  });

  it('parses a CJS frame with a plain absolute path', () => {
    const frame = parseNodeStackLine('    at Object.<anonymous> (/app/dist/main.js:10:1)');

    expect(frame).toMatchObject({
      filename: '/app/dist/main.js',
      function: 'Object.<anonymous>',
      lineno: 10,
      colno: 1,
      in_app: true,
    });
  });

  it('parses a CJS frame without a function name', () => {
    const frame = parseNodeStackLine('    at /app/dist/main.js:10:1');

    expect(frame).toMatchObject({ filename: '/app/dist/main.js', lineno: 10, colno: 1, in_app: true });
  });

  it('parses `at new Class (...)`', () => {
    const frame = parseNodeStackLine('    at new PrismaService (file:///app/dist/prisma/prisma.service.js:8:9)');

    expect(frame).toMatchObject({
      filename: '/app/dist/prisma/prisma.service.js',
      lineno: 8,
      colno: 9,
      in_app: true,
    });
    expect(frame?.function).toContain('PrismaService');
  });

  it('marks frames from node_modules as not in_app', () => {
    const frame = parseNodeStackLine(
      '    at Layer.handle [as handle_request] (/app/node_modules/express/lib/router/layer.js:95:5)',
    );

    expect(frame).toMatchObject({
      filename: '/app/node_modules/express/lib/router/layer.js',
      lineno: 95,
      colno: 5,
      in_app: false,
    });
    expect(frame?.function).toContain('Layer.handle');
  });

  it('marks file:// frames from node_modules as not in_app', () => {
    const frame = parseNodeStackLine(
      '    at async Promise.all (file:///app/node_modules/@nestjs/core/router/router-execution-context.js:46:28)',
    );

    expect(frame).toMatchObject({ lineno: 46, colno: 28, in_app: false });
    expect(frame?.filename).toBe('/app/node_modules/@nestjs/core/router/router-execution-context.js');
  });

  it('marks node: internals as not in_app', () => {
    const frame = parseNodeStackLine('    at ModuleJob.run (node:internal/modules/esm/module_job:234:25)');

    expect(frame).toMatchObject({
      filename: 'node:internal/modules/esm/module_job',
      function: 'ModuleJob.run',
      lineno: 234,
      colno: 25,
      in_app: false,
    });
  });

  it('marks CJS node: internals as not in_app', () => {
    const frame = parseNodeStackLine('    at Module._compile (node:internal/modules/cjs/loader:1554:14)');

    expect(frame).toMatchObject({ lineno: 1554, colno: 14, in_app: false });
  });

  it('parses a node: frame without a function name', () => {
    const frame = parseNodeStackLine('    at node:internal/process/task_queues:105:5');

    expect(frame).toMatchObject({
      filename: 'node:internal/process/task_queues',
      lineno: 105,
      colno: 5,
      in_app: false,
    });
  });

  it('returns undefined for the error message line', () => {
    expect(parseNodeStackLine('Error: Cannot read properties of undefined (reading "id")')).toBeUndefined();
  });

  it('returns undefined for a frame without a position', () => {
    expect(parseNodeStackLine('    at new Promise (<anonymous>)')).toBeUndefined();
  });

  it('returns undefined for an empty line', () => {
    expect(parseNodeStackLine('')).toBeUndefined();
  });
});

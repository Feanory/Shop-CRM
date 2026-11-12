import { describe, expect, it } from 'vitest';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  it('reports ok with the current time', () => {
    const result = new HealthController().check();

    expect(result.ok).toBe(true);
    expect(new Date(result.time).toString()).not.toBe('Invalid Date');
  });
});

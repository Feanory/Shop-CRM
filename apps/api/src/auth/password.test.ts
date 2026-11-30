import { describe, it, expect } from 'vitest';
import { randomBytes, scryptSync } from 'node:crypto';
import { DUMMY_HASH, hashPassword, verifyPassword } from './password.js';

describe('hashPassword / verifyPassword', () => {
  it('AC-1: a hash verifies against the same password', async () => {
    const stored = await hashPassword('sklad2026');
    expect(await verifyPassword('sklad2026', stored)).toBe(true);
  });

  it('AC-2: a different password does not verify', async () => {
    const stored = await hashPassword('sklad2026');
    expect(await verifyPassword('sklad2027', stored)).toBe(false);
    expect(await verifyPassword('', stored)).toBe(false);
  });

  it('uses the format scrypt$32768$8$1$<salt b64>$<hash b64> with 16-byte salt and 64-byte key', async () => {
    const stored = await hashPassword('sklad2026');
    const parts = stored.split('$');
    expect(parts).toHaveLength(6);
    expect(parts.slice(0, 4)).toEqual(['scrypt', '32768', '8', '1']);
    expect(Buffer.from(parts[4], 'base64')).toHaveLength(16);
    expect(Buffer.from(parts[5], 'base64')).toHaveLength(64);
  });

  it('two hashes of the same password differ (random salt)', async () => {
    const a = await hashPassword('sklad2026');
    const b = await hashPassword('sklad2026');
    expect(a).not.toBe(b);
  });

  it('does not contain the plain password', async () => {
    expect(await hashPassword('sklad2026')).not.toContain('sklad2026');
  });

  it('verifies a hash stored with a different N (old format)', async () => {
    const salt = randomBytes(16);
    const key = scryptSync('old-pass-1', salt, 64, { N: 16384, r: 8, p: 1 });
    const stored = `scrypt$16384$8$1$${salt.toString('base64')}$${key.toString('base64')}`;
    expect(await verifyPassword('old-pass-1', stored)).toBe(true);
    expect(await verifyPassword('old-pass-2', stored)).toBe(false);
  });

  it('returns false for malformed stored values instead of throwing', async () => {
    expect(await verifyPassword('x', '')).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
    expect(await verifyPassword('x', 'bcrypt$1$2$3$4$5')).toBe(false);
  });
});

describe('DUMMY_HASH', () => {
  it('is a well-formed hash that never verifies', async () => {
    expect(DUMMY_HASH.startsWith('scrypt$32768$8$1$')).toBe(true);
    expect(await verifyPassword('anything', DUMMY_HASH)).toBe(false);
    expect(await verifyPassword('', DUMMY_HASH)).toBe(false);
  });
});

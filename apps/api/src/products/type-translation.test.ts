import { describe, expect, it } from 'vitest';
import { deriveTypeTranslation } from './type-translation.js';

describe('deriveTypeTranslation', () => {
  it('AC-26: name ending with the scent gives type -> text before the scent', () => {
    const result = deriveTypeTranslation('Санітайзер Mahogany Teakwood', {
      type: 'PocketBac Hand Sanitizer',
      scent: 'Mahogany Teakwood',
    });

    expect(result).toEqual({ source: 'pocketbac hand sanitizer', target: 'Санітайзер' });
  });

  it('AC-26: matches the scent ignoring case', () => {
    const result = deriveTypeTranslation('Санітайзер MAHOGANY teakwood', {
      type: 'Hand Sanitizer',
      scent: 'Mahogany Teakwood',
    });

    expect(result).toEqual({ source: 'hand sanitizer', target: 'Санітайзер' });
  });

  it('AC-26: trims and collapses spaces in type and target, keeps the target case', () => {
    const result = deriveTypeTranslation('  Антисептик   для  рук   Mahogany   Teakwood ', {
      type: '  Pocketbac   HAND  Sanitizer ',
      scent: ' Mahogany  Teakwood ',
    });

    expect(result).toEqual({ source: 'pocketbac hand sanitizer', target: 'Антисептик для рук' });
  });

  it('AC-26: returns null when the name does not end with the scent', () => {
    expect(
      deriveTypeTranslation('Mahogany Teakwood Санітайзер', { type: 'Hand Sanitizer', scent: 'Mahogany Teakwood' }),
    ).toBeNull();
    expect(deriveTypeTranslation('Санітайзер', { type: 'Hand Sanitizer', scent: 'Mahogany Teakwood' })).toBeNull();
  });

  it('AC-26: returns null when nothing stands before the scent', () => {
    expect(
      deriveTypeTranslation('Mahogany Teakwood', { type: 'Hand Sanitizer', scent: 'Mahogany Teakwood' }),
    ).toBeNull();
    expect(
      deriveTypeTranslation('   mahogany   teakwood ', { type: 'Hand Sanitizer', scent: 'Mahogany Teakwood' }),
    ).toBeNull();
  });

  it('AC-26: returns null when the scent or the type is blank', () => {
    expect(deriveTypeTranslation('Санітайзер Mahogany', { type: 'Hand Sanitizer', scent: '  ' })).toBeNull();
    expect(deriveTypeTranslation('Санітайзер Mahogany', { type: '  ', scent: 'Mahogany' })).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { parseProductTitle } from './parse-product-title.js';

describe('parseProductTitle', () => {
  it('splits brand, name, article and type', () => {
    expect(parseProductTitle('BBW A Thousand Wishes 07207 lotion')).toEqual({
      sku: '07207',
      brand: 'BBW',
      name: 'A Thousand Wishes lotion',
      category: 'lotion',
    });
  });

  it('keeps a multi-word type', () => {
    const parsed = parseProductTitle('BBW A Thousand Wishes mini 07414 body cream');

    expect(parsed.category).toBe('body cream');
    expect(parsed.name).toBe('A Thousand Wishes mini body cream');
  });

  it('knows multi-word brands', () => {
    const parsed = parseProductTitle('Arm & Hammer Magnesium Vanilla Sandalwood gel 07845 antiperspirant');

    expect(parsed.brand).toBe('Arm & Hammer');
    expect(parsed.name).toBe('Magnesium Vanilla Sandalwood gel antiperspirant');
  });

  it('keeps country groups like Korea as the brand', () => {
    expect(parseProductTitle('Korea Apieu Pure Block Daily Sun 00320 sun cream').brand).toBe('Korea');
  });

  it('leaves the brand empty for the "Others" group', () => {
    const parsed = parseProductTitle('Others sponges 00876 brush and acs');

    expect(parsed.brand).toBeNull();
    expect(parsed.name).toBe('sponges brush and acs');
  });

  it('takes the last 5-digit number as the article and keeps other numbers in the name', () => {
    const parsed = parseProductTitle('Yumi Malinowe Nawilzenie Szampon 300 ml 05839 Hair');

    expect(parsed.sku).toBe('05839');
    expect(parsed.name).toBe('Malinowe Nawilzenie Szampon 300 ml Hair');
  });

  it('collapses repeated spaces', () => {
    expect(parseProductTitle('DM Mivolis  Original Schweizer 125 g 03399 vitamin').name).toBe(
      'Mivolis Original Schweizer 125 g vitamin',
    );
  });

  it('uses the type as the name when only the brand precedes the article', () => {
    expect(parseProductTitle('Carmex 01113 lip balm').name).toBe('lip balm');
  });

  it('throws when there is no article', () => {
    expect(() => parseProductTitle('BBW lotion')).toThrow('Cannot parse Torgsoft title');
  });
});

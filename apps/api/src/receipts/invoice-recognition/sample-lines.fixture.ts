import type { ParsedHeader, ParsedLine } from './recognition-response.js';

// Ground truth from a live run on the four sample screenshots: 16 lines, S = 88.35.
const row = (
  image: number,
  itemNo: string,
  scent: string,
  type: string,
  quantity: number,
  sum: string,
): ParsedLine => ({ image, itemNo, scent, type, typeUk: null, quantity, sum });

export const SAMPLE_LINES: ParsedLine[] = [
  row(0, '028000627', 'Black Glitter', 'Car Fragrance Holder', 1, '4.71'),
  row(0, '028033713', 'Black Cherry Merlot', 'PocketBac Hand Sanitizer', 8, '6.43'),
  row(0, '028031110', 'Japanese Cherry Blossom', 'PocketBac', 5, '3.74'),
  row(0, '028031309', 'Sunshine & Lemons', 'PocketBac', 5, '4.18'),
  row(1, '028030525', 'Pink Peach Blossom', 'PocketBac', 5, '3.90'),
  row(1, '028004436', 'Into the Night', 'PocketBac', 6, '5.46'),
  row(1, '028004921', 'Mahogany Teakwood', 'PocketBac Hand Sanitizer', 5, '4.01'),
  row(1, '028000966', 'Leather Stitched', 'Car Fragrance Holder', 3, '15.73'),
  row(2, '026637387', 'Black Matte', 'Car Fragrance Holder', 3, '9.41'),
  row(2, '028038203', 'Cucumber Melon', 'PocketBac', 5, '4.17'),
  row(2, '028038205', 'Fresh Rainfall & Linen', 'PocketBac', 5, '4.19'),
  row(2, '028038204', 'Eucalyptus Tea', 'PocketBac', 5, '4.18'),
  row(3, '028033791', 'A Thousand Wishes', 'PocketBac', 6, '5.01'),
  row(3, '028033792', 'Platinum', 'PocketBac', 5, '4.17'),
  row(3, '028031306', 'Cozy Vanilla Almond', 'PocketBac', 5, '4.88'),
  row(3, '028013672', 'Lavender Vanilla', 'PocketBac', 5, '4.18'),
];

export const SAMPLE_HEADER: ParsedHeader = {
  orderNumber: null,
  brand: 'Bath & Body Works',
  subtotal: '88.35',
  tax: '0.00',
  orderDiscount: null,
};

// Exact Decimal math, delivery 20.00, rate 41.50, half-up at the end (same order as SAMPLE_LINES).
export const SAMPLE_COSTS_WITH_DELIVERY = [
  '239.71',
  '40.91',
  '38.07',
  '42.55',
  '39.70',
  '46.31',
  '40.82',
  '266.86',
  '159.64',
  '42.45',
  '42.65',
  '42.55',
  '42.50',
  '42.45',
  '49.67',
  '42.55',
];

// Same, delivery 0.
export const SAMPLE_COSTS_NO_DELIVERY = [
  '195.47',
  '33.36',
  '31.04',
  '34.69',
  '32.37',
  '37.77',
  '33.28',
  '217.60',
  '130.17',
  '34.61',
  '34.78',
  '34.69',
  '34.65',
  '34.61',
  '40.50',
  '34.69',
];

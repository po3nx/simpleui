import { describe, expect, it } from 'vitest';
import { escapeCsvCell } from '@simpleuijs/core';
import {
  encodePivotPath,
  MAX_PIVOT_PATH_DEPTH,
  PivotPathError,
  pivotCellKey,
  validatePivotPath,
} from './path.js';
import { PIVOT_FORMULA_PAYLOADS, PIVOT_XSS_PAYLOADS } from './corpus.js';

describe('validatePivotPath', () => {
  it('menerima path normal dan payload XSS sebagai teks', () => {
    expect(validatePivotPath(['Jakarta', '2026'])).toEqual(['Jakarta', '2026']);
    for (const payload of PIVOT_XSS_PAYLOADS) {
      expect(validatePivotPath([payload])).toEqual([payload]);
    }
    expect(validatePivotPath(['__proto__', '{"x":1}'])).toHaveLength(2);
  });

  it('menolak tipe salah, terlalu dalam, kontrol, dan terlalu panjang', () => {
    expect(() => validatePivotPath(['a', 1] as never)).toThrow(PivotPathError);
    expect(() =>
      validatePivotPath(Array(MAX_PIVOT_PATH_DEPTH + 1).fill('a')),
    ).toThrow(/melebihi/);
    expect(() => validatePivotPath(['A\u0000B'])).toThrow(/kontrol/);
    expect(() => validatePivotPath(['x'.repeat(2000)])).toThrow(/panjang/);
  });

  it('error membawa kode stabil SUI-PV-002', () => {
    try {
      validatePivotPath([1] as never);
    } catch (error) {
      expect((error as PivotPathError).code).toBe('SUI-PV-002');
    }
  });
});

describe('encodePivotPath / pivotCellKey', () => {
  it('encoding length-prefixed tidak dapat ditabrakkan delimiter', () => {
    const first = encodePivotPath(['a|b']);
    const second = encodePivotPath(['a', 'b']);
    expect(first).not.toBe(second);
    expect(first).toBe('1:3:a|b');
    expect(second).toBe('2:1:a1:b');
  });

  it('kunci sel berbeda untuk row/column yang tertukar', () => {
    expect(pivotCellKey(['r'], ['c'])).not.toBe(pivotCellKey(['c'], ['r']));
    expect(pivotCellKey(['a|b'], ['c'])).not.toBe(pivotCellKey(['a'], ['b|c']));
  });
});

describe('korpus formula CSV', () => {
  it('setiap payload formula diberi prefix kutip', () => {
    for (const payload of PIVOT_FORMULA_PAYLOADS) {
      expect(escapeCsvCell(payload)).toBe(`'${payload}`);
    }
  });
});

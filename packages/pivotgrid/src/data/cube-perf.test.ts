import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import { buildPivotCube } from './cube.js';

/**
 * Bukti gate G-PV1: cube 100.000 baris dibangun dalam budget README §12
 * (≤ 2 detik) dengan margin CI.
 */

const ROW_COUNT = 100_000;
const BUDGET_SCALE = process.env['CI'] ? 3 : 1;
const BUDGET_MS = 2_000 * BUDGET_SCALE;
const REGIONS = ['A', 'B', 'C', 'D', 'E'] as const;
const CITIES = ['X', 'Y', 'Z', 'W'] as const;
const YEARS = ['2024', '2025', '2026'] as const;

interface Row {
  region: string;
  city: string;
  year: string;
  amount: number;
}

const FIELDS: readonly PivotField<Row>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

function buildRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    region: REGIONS[index % REGIONS.length] as string,
    city: CITIES[index % CITIES.length] as string,
    year: YEARS[index % YEARS.length] as string,
    amount: index + 1,
  }));
}

describe.skipIf(process.env['RUN_PERF'] !== '1')('cube 100k baris', () => {
  it('membangun cube sparse dalam budget G-PV1', () => {
    const rows = buildRows(ROW_COUNT);
    const expectedSum = (ROW_COUNT * (ROW_COUNT + 1)) / 2;

    const startedAt = performance.now();
    const cube = buildPivotCube(rows, FIELDS);
    const elapsed = performance.now() - startedAt;

    expect(cube.grandTotal.count).toBe(ROW_COUNT);
    expect(cube.grandTotal.values['amount']).toBe(expectedSum);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { PivotField } from '../api/types.js';
import { createPivotFieldModel } from '../model/fields.js';
import {
  buildPivotCube,
  DEFAULT_MAX_PIVOT_CELLS,
  PivotCubeError,
} from './cube.js';

interface Sale {
  region?: string;
  city?: string;
  year?: string;
  amount?: unknown;
  qty?: number | null;
}

const ROWS: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', amount: 10, qty: 1 },
  { region: 'A', city: 'X', year: '2025', amount: 20, qty: 2 },
  { region: 'A', city: 'Y', year: '2024', amount: 5, qty: null },
  { region: 'B', city: 'Z', year: '2025', amount: 40, qty: 4 },
];

const FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  {
    id: 'amount',
    dataField: 'amount',
    caption: 'Total',
    area: 'data',
    summaryType: 'sum',
  },
  {
    id: 'rows',
    dataField: 'qty',
    caption: 'Jumlah baris',
    area: 'data',
    summaryType: 'count',
  },
];

const amountOf = (
  values: Readonly<Record<string, number | null>>,
): number | null => values['amount'] ?? null;

describe('buildPivotCube — sparse + total', () => {
  it('mengisi sel data, subtotal, dan grand total dari satu lintasan', () => {
    const cube = buildPivotCube(ROWS, FIELDS);

    expect(amountOf(cube.getCell(['A', 'X'], ['2024'])?.values ?? {})).toBe(10);
    expect(cube.getCell(['A', 'X'], ['2024'])?.count).toBe(1);

    // Subtotal baris: dua tahun.
    expect(amountOf(cube.getCell(['A', 'X'], [])?.values ?? {})).toBe(30);
    expect(cube.getCell(['A', 'X'], [])?.count).toBe(2);

    // Subtotal level teratas dan level kolom.
    expect(amountOf(cube.getCell(['A'], [])?.values ?? {})).toBe(35);
    expect(amountOf(cube.getCell([], ['2024'])?.values ?? {})).toBe(15);
    expect(cube.getCell(['A'], ['2024'])?.count).toBe(2);

    expect(cube.grandTotal.count).toBe(4);
    expect(amountOf(cube.grandTotal.values)).toBe(75);
    expect(cube.grandTotal.rowPath).toEqual([]);
    expect(cube.grandTotal.columnPath).toEqual([]);
  });

  it('menyimpan hanya kombinasi prefix yang ada (sparse)', () => {
    const cube = buildPivotCube(ROWS, FIELDS);

    // 6 prefix baris × 3 prefix kolom = 18 bila padat; data ini hanya 15.
    expect(cube.cells.size).toBe(15);
    expect(cube.cells.size).toBeLessThan(18);
    // Kombinasi tanpa baris sumber tidak dibuat.
    expect(cube.getCell(['A', 'Y'], ['2025'])).toBeUndefined();
  });

  it('mengabaikan null pada sum dan menghitung valid pada count', () => {
    const cube = buildPivotCube(ROWS, FIELDS);

    // Baris A/Y/2024 tanpa qty: sum null, count jumlah baris tetap 1.
    const cell = cube.getCell(['A', 'Y'], ['2024']);
    expect(amountOf(cell?.values ?? {})).toBe(5);
    expect(cell?.values['rows']).toBe(0);
    expect(cell?.count).toBe(1);

    // count hanya menghitung nilai valid (row dengan qty null dilewati).
    expect(cube.grandTotal.values['rows']).toBe(3);
  });

  it('mendukung sum/count/min/max/avg dalam satu build', () => {
    const cube = buildPivotCube(ROWS, [
      ...FIELDS.filter((field) => field.area !== 'data'),
      { id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' },
      {
        id: 'avg',
        dataField: 'amount',
        caption: 'Avg',
        area: 'data',
        summaryType: 'avg',
      },
      {
        id: 'min',
        dataField: 'amount',
        caption: 'Min',
        area: 'data',
        summaryType: 'min',
      },
      {
        id: 'max',
        dataField: 'amount',
        caption: 'Max',
        area: 'data',
        summaryType: 'max',
      },
      {
        id: 'cnt',
        dataField: 'amount',
        caption: 'Cnt',
        area: 'data',
        summaryType: 'count',
      },
    ]);

    expect(cube.grandTotal.values).toEqual({
      sum: 75,
      avg: 18.75,
      min: 5,
      max: 40,
      cnt: 4,
    });
    // Sel tanpa nilai valid: min/max/avg null, count 0.
    const empty = buildPivotCube(
      [{ amount: null }],
      [
        { id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' },
        {
          id: 'avg',
          dataField: 'amount',
          caption: 'Avg',
          area: 'data',
          summaryType: 'avg',
        },
        {
          id: 'min',
          dataField: 'amount',
          caption: 'Min',
          area: 'data',
          summaryType: 'min',
        },
        {
          id: 'cnt',
          dataField: 'amount',
          caption: 'Cnt',
          area: 'data',
          summaryType: 'count',
        },
      ],
    );
    expect(empty.grandTotal.values).toEqual({
      sum: null,
      avg: null,
      min: null,
      cnt: 0,
    });
  });

  it('memakai path kosong untuk member blank', () => {
    const cube = buildPivotCube(
      [{ amount: 1 }, { region: '', amount: 2 }] as readonly Sale[],
      [
        { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
        { id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' },
      ],
    );

    expect(cube.rowMembers.get('region')).toEqual(['']);
    expect(cube.getCell([''], [])?.values['sum']).toBe(3);
    expect(cube.grandTotal.count).toBe(2);
  });

  it('menormalkan member Date ke ISO agar stabil', () => {
    const cube = buildPivotCube(
      [
        { when: new Date('2024-01-02T00:00:00Z'), amount: 3 },
        { when: new Date('2024-01-02T00:00:00Z'), amount: 4 },
        { when: new Date('invalid'), amount: 5 },
      ],
      [
        { id: 'when', dataField: 'when', caption: 'Waktu', area: 'row' },
        { id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' },
      ],
    );

    expect(cube.rowMembers.get('when')).toEqual([
      '2024-01-02T00:00:00.000Z',
      '',
    ]);
    expect(cube.getCell(['2024-01-02T00:00:00.000Z'], [])?.values['sum']).toBe(
      7,
    );
  });
});

describe('buildPivotCube — keamanan dan batas', () => {
  it('tidak menabrakkan nilai yang mengandung delimiter kunci', () => {
    const cube = buildPivotCube(
      [
        { region: 'a|b', city: 'c', amount: 1 },
        { region: 'a', city: 'b|c', amount: 2 },
      ],
      [
        { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
        { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
        { id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' },
      ],
    );

    expect(cube.cells.size).toBe(5);
    expect(cube.getCell(['a|b', 'c'], [])?.values['sum']).toBe(1);
    expect(cube.getCell(['a', 'b|c'], [])?.values['sum']).toBe(2);
  });

  it('melempar SUI-PV-004 saat batas sel terlampaui', () => {
    expect(() => buildPivotCube(ROWS, FIELDS, { maxCells: 4 })).toThrowError(
      PivotCubeError,
    );
    try {
      buildPivotCube(ROWS, FIELDS, { maxCells: 4 });
    } catch (error) {
      expect((error as PivotCubeError).code).toBe('SUI-PV-004');
    }
  });

  it('menolak maxCells tidak valid', () => {
    for (const maxCells of [0, -1, 1.5]) {
      expect(() => buildPivotCube(ROWS, FIELDS, { maxCells })).toThrowError(
        PivotCubeError,
      );
    }
  });

  it('mengekspos default batas sel', () => {
    expect(DEFAULT_MAX_PIVOT_CELLS).toBe(1_000_000);
  });

  it('menormalisasi nilai non-finite ke null dan memperingatkan sekali', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const cube = buildPivotCube(
      [
        { amount: Number.NaN },
        { amount: Number.POSITIVE_INFINITY },
        { amount: '10' },
      ],
      [{ id: 'sum', dataField: 'amount', caption: 'Sum', area: 'data' }],
    );

    expect(cube.grandTotal.values['sum']).toBeNull();
    expect(cube.grandTotal.count).toBe(3);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('mengisolasi error fungsi custom', () => {
    const cube = buildPivotCube(
      [{ amount: 1 }, { amount: 2 }],
      [
        {
          id: 'custom',
          dataField: 'amount',
          caption: 'Custom',
          area: 'data',
          summaryType: 'custom',
          calculateSummary: (values) => {
            if (values.length > 1) throw new Error('boom');
            return Number.POSITIVE_INFINITY;
          },
        },
      ],
    );

    // Semua sel menerima nilai tidak valid → null, build tidak melempar.
    expect(cube.grandTotal.values['custom']).toBeNull();
  });

  it('menerima field model maupun array field', () => {
    const model = createPivotFieldModel(FIELDS);
    const fromModel = buildPivotCube(ROWS, model);
    const fromArray = buildPivotCube(ROWS, FIELDS);

    expect(fromModel.cells.size).toBe(fromArray.cells.size);
    expect(amountOf(fromModel.grandTotal.values)).toBe(
      amountOf(fromArray.grandTotal.values),
    );
  });

  it('cube kosong tetap punya grand total', () => {
    const cube = buildPivotCube([], FIELDS);

    expect(cube.cells.size).toBe(1);
    expect(cube.grandTotal.count).toBe(0);
    expect(amountOf(cube.grandTotal.values)).toBeNull();
    expect(cube.rowMembers.get('region')).toEqual([]);
  });
});

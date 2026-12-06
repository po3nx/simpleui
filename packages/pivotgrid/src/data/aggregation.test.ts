import { describe, expect, it, vi } from 'vitest';
import type { PivotField, PivotSummaryType } from '../api/types.js';
import {
  accumulateMeasure,
  createMeasureAccumulator,
  finalizeMeasure,
  summaryTypeOf,
} from './aggregation.js';
import { buildPivotCube } from './cube.js';

function measureField(
  summaryType?: PivotSummaryType,
  extra: Partial<PivotField<unknown>> = {},
): PivotField<unknown> {
  return {
    id: 'measure',
    caption: 'Measure',
    area: 'data',
    ...(summaryType === undefined ? {} : { summaryType }),
    ...extra,
  };
}

describe('mesin agregasi — akumulator dan finalizer bawaan', () => {
  it('menyiapkan akumulator kosong dengan koleksi nilai opsional', () => {
    expect(createMeasureAccumulator()).toEqual({
      sum: 0,
      count: 0,
      min: Number.POSITIVE_INFINITY,
      max: Number.NEGATIVE_INFINITY,
      values: null,
    });
    expect(createMeasureAccumulator({}).values).toBeNull();
    expect(createMeasureAccumulator({ collectValues: true }).values).toEqual(
      [],
    );
  });

  it('max tanpa nilai valid menghasilkan null', () => {
    const accumulator = createMeasureAccumulator();

    expect(finalizeMeasure(measureField('max'), accumulator)).toBeNull();
  });

  it('min, sum, dan avg tanpa nilai valid menghasilkan null', () => {
    const accumulator = createMeasureAccumulator();

    expect(finalizeMeasure(measureField('min'), accumulator)).toBeNull();
    expect(finalizeMeasure(measureField('sum'), accumulator)).toBeNull();
    expect(finalizeMeasure(measureField('avg'), accumulator)).toBeNull();
  });

  it('hanya number finite yang menambah akumulator', () => {
    const accumulator = createMeasureAccumulator();
    const ignored: readonly unknown[] = [
      undefined,
      null,
      '',
      '   ',
      '10',
      true,
      false,
      {},
      [],
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];

    for (const raw of ignored) {
      expect(accumulateMeasure(accumulator, raw)).toBe(false);
    }
    expect(accumulator).toEqual({
      sum: 0,
      count: 0,
      min: Number.POSITIVE_INFINITY,
      max: Number.NEGATIVE_INFINITY,
      values: null,
    });
    expect(finalizeMeasure(measureField('count'), accumulator)).toBe(0);
  });

  it('menghitung angka negatif dan nol eksplisit pada sum/min/max/avg', () => {
    const accumulator = createMeasureAccumulator();
    accumulateMeasure(accumulator, -5);
    accumulateMeasure(accumulator, 0);

    expect(finalizeMeasure(measureField('sum'), accumulator)).toBe(-5);
    expect(finalizeMeasure(measureField('avg'), accumulator)).toBe(-2.5);
    expect(finalizeMeasure(measureField('min'), accumulator)).toBe(-5);
    expect(finalizeMeasure(measureField('max'), accumulator)).toBe(0);
    expect(finalizeMeasure(measureField('count'), accumulator)).toBe(2);

    // `-0` tetap dihitung satu nilai; sum/avg menjadi +0, min/max mempertahankan -0.
    const negativeZero = createMeasureAccumulator();
    expect(accumulateMeasure(negativeZero, -0)).toBe(true);
    expect(
      Object.is(finalizeMeasure(measureField('sum'), negativeZero), 0),
    ).toBe(true);
    expect(
      Object.is(finalizeMeasure(measureField('avg'), negativeZero), 0),
    ).toBe(true);
    expect(
      Object.is(finalizeMeasure(measureField('min'), negativeZero), -0),
    ).toBe(true);
    expect(
      Object.is(finalizeMeasure(measureField('max'), negativeZero), -0),
    ).toBe(true);
  });

  it('count menghitung nilai numerik valid, bukan jumlah baris', () => {
    const accumulator = createMeasureAccumulator();
    for (const raw of [5, null, Number.NaN, '6', undefined, 7, true]) {
      accumulateMeasure(accumulator, raw);
    }

    expect(finalizeMeasure(measureField('count'), accumulator)).toBe(2);
    expect(accumulator.count).toBe(2);
  });

  it('count tanpa nilai valid bernilai 0', () => {
    const accumulator = createMeasureAccumulator();
    accumulateMeasure(accumulator, null);
    accumulateMeasure(accumulator, 'bukan angka');

    expect(finalizeMeasure(measureField('count'), accumulator)).toBe(0);
  });

  it('sum yang overflow mengembalikan Infinity seperti perilaku lama', () => {
    const accumulator = createMeasureAccumulator();
    accumulateMeasure(accumulator, Number.MAX_VALUE);
    accumulateMeasure(accumulator, Number.MAX_VALUE);

    const result = finalizeMeasure(measureField('sum'), accumulator);
    expect(result).toBe(Number.POSITIVE_INFINITY);
    expect(Number.isFinite(result)).toBe(false);
  });

  it('field tanpa summaryType dianggap sum', () => {
    const accumulator = createMeasureAccumulator();
    accumulateMeasure(accumulator, 4);
    accumulateMeasure(accumulator, 6);
    const field = measureField();

    expect(summaryTypeOf(field)).toBe('sum');
    expect(finalizeMeasure(field, accumulator)).toBe(10);
  });
});

describe('mesin agregasi — summary custom', () => {
  it('custom menerima hanya nilai numerik valid sesuai urutan input', () => {
    const calculateSummary = vi.fn(
      (values: readonly unknown[]) => values.length,
    );
    const accumulator = createMeasureAccumulator({ collectValues: true });
    for (const raw of [3, 'abaikan', null, undefined, 1, Number.NaN, 2]) {
      accumulateMeasure(accumulator, raw);
    }

    expect(
      finalizeMeasure(
        measureField('custom', { calculateSummary }),
        accumulator,
      ),
    ).toBe(3);
    expect(calculateSummary).toHaveBeenCalledTimes(1);
    expect(calculateSummary).toHaveBeenCalledWith([3, 1, 2]);
  });

  it('custom tanpa calculateSummary menghasilkan null', () => {
    const accumulator = createMeasureAccumulator({ collectValues: true });
    accumulateMeasure(accumulator, 5);

    expect(finalizeMeasure(measureField('custom'), accumulator)).toBeNull();
  });

  it('custom dengan hasil non-finite menghasilkan null', () => {
    const accumulator = createMeasureAccumulator();
    for (const result of [
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      Number.NaN,
    ]) {
      expect(
        finalizeMeasure(
          measureField('custom', { calculateSummary: () => result }),
          accumulator,
        ),
      ).toBeNull();
    }
  });

  it('custom yang melempar error hanya menihilkan sel itu tanpa menjatuhkan build', () => {
    const calculateSummary = (values: readonly unknown[]): number => {
      if (values.length > 1) throw new Error('boom');
      return values.length;
    };
    const cube = buildPivotCube(
      [
        { region: 'A', amount: 1 },
        { region: 'A', amount: 2 },
        { region: 'B', amount: 4 },
      ],
      [
        { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
        {
          id: 'custom',
          dataField: 'amount',
          caption: 'Custom',
          area: 'data',
          summaryType: 'custom',
          calculateSummary,
        },
      ],
    );

    expect(cube.getCell(['A'], [])?.values['custom']).toBeNull();
    expect(cube.getCell(['B'], [])?.values['custom']).toBe(1);
    expect(cube.grandTotal.values['custom']).toBeNull();
  });
});

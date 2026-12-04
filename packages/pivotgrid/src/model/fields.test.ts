import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import {
  createPivotFieldModel,
  MAX_PIVOT_LEVELS,
  MAX_PIVOT_MEASURES,
  PivotFieldError,
  validatePivotFields,
} from './fields.js';

interface Sale {
  readonly region: string;
  readonly year: number;
  readonly amount: number;
}

const base: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
  {
    id: 'year',
    dataField: 'year',
    caption: 'Tahun',
    area: 'column',
    dataType: 'number',
  },
  {
    id: 'amount',
    dataField: 'amount',
    caption: 'Penjualan',
    area: 'data',
    summaryType: 'sum',
  },
];

describe('createPivotFieldModel — normalisasi', () => {
  it('mengisi default caption, dataType, summaryType, allow*', () => {
    const model = createPivotFieldModel([
      { id: 'region', dataField: 'region', area: 'row' } as PivotField<Sale>,
      { id: 'amount', dataField: 'amount', area: 'data' } as PivotField<Sale>,
    ]);
    expect(model.rows[0]?.caption).toBe('region');
    expect(model.rows[0]?.dataType).toBe('string');
    expect(model.rows[0]?.allowSorting).toBe(true);
    expect(model.measures[0]?.summaryType).toBe('sum');
    expect(model.measures[0]?.dataType).toBe('number');
    expect(model.levelCount).toBe(1);
  });

  it('mengelompokkan area dan menyimpan byId', () => {
    const model = createPivotFieldModel(base);
    expect(model.rows.map((f) => f.id)).toEqual(['region']);
    expect(model.columns.map((f) => f.id)).toEqual(['year']);
    expect(model.measures.map((f) => f.id)).toEqual(['amount']);
    expect(model.filters).toEqual([]);
    expect(model.byId.get('region')?.area).toBe('row');
    expect(model.levelCount).toBe(2);
  });

  it('id default diambil dari dataField lalu indeks', () => {
    const model = createPivotFieldModel([
      { dataField: 'region', caption: 'R', area: 'row' } as PivotField<Sale>,
      {
        caption: 'M',
        area: 'data',
        calculateSummary: () => 1,
      } as PivotField<Sale>,
    ]);
    expect(model.fields[0]?.id).toBe('region');
    expect(model.fields[1]?.id).toBe('field_1');
  });

  it('visible ikut area hidden', () => {
    const model = createPivotFieldModel([
      ...base,
      {
        id: 'hidden',
        dataField: 'year',
        caption: 'H',
        area: 'hidden',
      } as PivotField<Sale>,
    ]);
    expect(model.byId.get('hidden')?.visible).toBe(false);
  });
});

describe('validatePivotFields', () => {
  it('tanpa measure → SUI-PV-001', () => {
    const issues = validatePivotFields([
      { id: 'region', dataField: 'region', caption: 'R', area: 'row' },
    ]);
    expect(issues.map((i) => i.code)).toContain('SUI-PV-001');
    expect(() =>
      createPivotFieldModel([
        { id: 'region', dataField: 'region', caption: 'R', area: 'row' },
      ]),
    ).toThrow(PivotFieldError);
  });

  it('id duplikat → SUI-PV-003', () => {
    const issues = validatePivotFields([
      ...base,
      { id: 'region', dataField: 'year', caption: 'X', area: 'column' },
    ]);
    expect(issues.some((i) => i.message.includes('duplikat'))).toBe(true);
  });

  it('dataField ganda pada row/column → error', () => {
    const issues = validatePivotFields([
      ...base,
      { id: 'region2', dataField: 'region', caption: 'R2', area: 'row' },
    ]);
    expect(issues.some((i) => i.message.includes('lebih dari sekali'))).toBe(
      true,
    );
  });

  it('measure boleh memakai dataField yang sama dengan summary berbeda', () => {
    expect(() =>
      createPivotFieldModel([
        ...base,
        {
          id: 'amountAvg',
          dataField: 'amount',
          caption: 'Avg',
          area: 'data',
          summaryType: 'avg',
        },
      ]),
    ).not.toThrow();
  });

  it('melebihi batas level dan measure', () => {
    const manyLevels: PivotField<Record<string, number>>[] = Array.from(
      { length: MAX_PIVOT_LEVELS + 1 },
      (_, index) => ({
        id: `r${index}`,
        dataField: `f${index}`,
        caption: `R${index}`,
        area: 'row' as const,
      }),
    );
    const levels = validatePivotFields([...manyLevels, base[2] as never]);
    expect(levels.some((i) => i.message.includes('Level'))).toBe(true);

    const measures: PivotField<Sale>[] = [
      base[0] as PivotField<Sale>,
      ...Array.from({ length: MAX_PIVOT_MEASURES + 1 }, (_, index) => ({
        id: `m${index}`,
        dataField: `amount${index}`,
        caption: `M${index}`,
        area: 'data' as const,
      })),
    ];
    const tooMany = validatePivotFields(measures);
    expect(tooMany.some((i) => i.message.includes('Measure'))).toBe(true);
  });

  it('measure tanpa dataField & calculateSummary → error', () => {
    const issues = validatePivotFields([
      base[0] as PivotField<Sale>,
      { id: 'x', caption: 'X', area: 'data' },
    ]);
    expect(
      issues.some((i) => i.message.includes('dataField atau calculateSummary')),
    ).toBe(true);
  });

  it('summaryType custom wajib calculateSummary', () => {
    const issues = validatePivotFields([
      base[0] as PivotField<Sale>,
      {
        id: 'x',
        dataField: 'amount',
        caption: 'X',
        area: 'data',
        summaryType: 'custom',
      },
    ]);
    expect(issues.some((i) => i.message.includes('custom'))).toBe(true);
  });

  it('fields bukan array', () => {
    expect(validatePivotFields(undefined as never)[0]?.code).toBe('SUI-PV-003');
  });

  it('error pertama membawa kode stabil dan daftar issues', () => {
    try {
      createPivotFieldModel([
        { id: 'region', dataField: 'region', caption: 'R', area: 'row' },
      ]);
    } catch (error) {
      const typed = error as PivotFieldError;
      expect(typed.code).toBe('SUI-PV-001');
      expect(typed.issues.length).toBeGreaterThan(0);
    }
  });
});

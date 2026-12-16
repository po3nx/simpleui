import { describe, expect, it } from 'vitest';
import type { PivotField, PivotFieldArea } from '../api/types.js';
import {
  hidePivotField,
  movePivotField,
  reorderPivotField,
  showPivotField,
  type PivotFieldMoveResult,
} from './field-moves.js';

const base: readonly PivotField[] = [
  { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'channel', dataField: 'channel', caption: 'Kanal', area: 'filter' },
  { id: 'amount', dataField: 'amount', caption: 'Penjualan', area: 'data' },
  {
    id: 'store',
    dataField: 'store',
    caption: 'Toko',
    area: 'hidden',
    visible: false,
  },
];

const measure: PivotField = {
  id: 'amount',
  dataField: 'amount',
  caption: 'Penjualan',
  area: 'data',
};

function areaIds(
  fields: readonly PivotField[],
  area: PivotFieldArea,
): string[] {
  return fields.filter((field) => field.area === area).map((field) => field.id);
}

function ids(fields: readonly PivotField[]): string[] {
  return fields.map((field) => field.id);
}

function moved(
  fields: readonly PivotField[],
  fieldId: string,
  area: PivotFieldArea,
  targetIndex?: number,
): readonly PivotField[] {
  const result = movePivotField(fields, fieldId, area, targetIndex);
  if (!result.ok) throw new Error(result.error.message);
  return result.fields;
}

function reordered(
  fields: readonly PivotField[],
  fieldId: string,
  offset: number,
): readonly PivotField[] {
  const result = reorderPivotField(fields, fieldId, offset);
  if (!result.ok) throw new Error(result.error.message);
  return result.fields;
}

function expectFailure(result: PivotFieldMoveResult): {
  code: string;
  message: string;
  fieldId?: string;
} {
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error('seharusnya gagal');
  return result.error;
}

describe('movePivotField — pindah area', () => {
  it('memindah row ↔ column ↔ data ↔ filter ↔ hidden dan kembali ke aktif', () => {
    let fields = moved(base, 'region', 'column');
    expect(areaIds(fields, 'row')).toEqual(['city']);
    expect(areaIds(fields, 'column')).toEqual(['year', 'region']);

    fields = moved(fields, 'region', 'data');
    expect(areaIds(fields, 'column')).toEqual(['year']);
    expect(areaIds(fields, 'data')).toEqual(['amount', 'region']);

    fields = moved(fields, 'region', 'filter');
    expect(areaIds(fields, 'data')).toEqual(['amount']);
    expect(areaIds(fields, 'filter')).toEqual(['channel', 'region']);

    fields = moved(fields, 'region', 'hidden');
    expect(areaIds(fields, 'hidden')).toEqual(['store', 'region']);

    fields = moved(fields, 'region', 'row');
    expect(areaIds(fields, 'hidden')).toEqual(['store']);
    expect(areaIds(fields, 'row')).toEqual(['city', 'region']);
  });

  it('menyisipkan ke akhir area tujuan yang masih kosong', () => {
    const minimal: readonly PivotField[] = [
      { id: 'region', dataField: 'region', caption: 'R', area: 'row' },
      measure,
    ];
    const fields = moved(minimal, 'region', 'column');
    expect(areaIds(fields, 'column')).toEqual(['region']);
    expect(fields.map((field) => field.id)).toEqual(['amount', 'region']);
  });

  it('memakai targetIndex sebagai posisi akhir di area tujuan', () => {
    expect(areaIds(moved(base, 'region', 'column', 0), 'column')).toEqual([
      'region',
      'year',
    ]);
    expect(areaIds(moved(base, 'region', 'column', 1), 'column')).toEqual([
      'year',
      'region',
    ]);
    expect(areaIds(moved(base, 'region', 'column', 99), 'column')).toEqual([
      'year',
      'region',
    ]);
    expect(areaIds(moved(base, 'region', 'column', -5), 'column')).toEqual([
      'region',
      'year',
    ]);
    expect(
      areaIds(moved(base, 'region', 'column', Number.NaN), 'column'),
    ).toEqual(['year', 'region']);
  });

  it('area sama tanpa targetIndex mengembalikan salinan tanpa perubahan', () => {
    const result = movePivotField(base, 'region', 'row');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields).not.toBe(base);
    expect(ids(result.fields)).toEqual(ids(base));
    expect(result.fields[0]).toBe(base[0]);
  });

  it('area sama dengan targetIndex mengurutkan ulang di area itu', () => {
    const fields = moved(base, 'region', 'row', 1);
    expect(areaIds(fields, 'row')).toEqual(['city', 'region']);
    expect(areaIds(fields, 'column')).toEqual(['year']);
    expect(areaIds(fields, 'data')).toEqual(['amount']);
  });

  it('menolak field id yang tidak dikenal', () => {
    const error = expectFailure(movePivotField(base, 'tidak-ada', 'row'));
    expect(error.code).toBe('SUI-PV-003');
    expect(error.message).toContain('tidak ditemukan');
    expect(error.fieldId).toBe('tidak-ada');
  });

  it('menolak area tujuan yang tidak dikenal lewat validasi model', () => {
    const error = expectFailure(
      movePivotField(base, 'region', 'bogus' as PivotFieldArea),
    );
    expect(error.code).toBe('SUI-PV-003');
    expect(error.message).toContain('tidak dikenal');
    expect(error.fieldId).toBe('region');
  });

  it('immutable: input dan field lain tidak berubah, field pindah objek baru', () => {
    const before = ids(base);
    const result = movePivotField(base, 'region', 'column');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const movedField = result.fields.find((field) => field.id === 'region');
    expect(result.fields).not.toBe(base);
    expect(movedField).toBeDefined();
    expect(movedField?.area).toBe('column');
    expect(movedField).not.toBe(base[0]);
    expect(movedField?.caption).toBe('Wilayah');
    expect(ids(base)).toEqual(before);
    expect(base[0]?.area).toBe('row');
    expect(result.fields.find((field) => field.id === 'year')).toBe(base[2]);
  });
});

describe('reorderPivotField — urutan di dalam area', () => {
  it('menggeser naik dan turun hanya di dalam area yang sama', () => {
    const up = reordered(base, 'city', -1);
    expect(areaIds(up, 'row')).toEqual(['city', 'region']);
    expect(ids(up).filter((id) => id === 'year' || id === 'channel')).toEqual([
      'year',
      'channel',
    ]);
    expect(areaIds(up, 'column')).toEqual(['year']);
    expect(areaIds(up, 'filter')).toEqual(['channel']);

    const down = reordered(base, 'region', 1);
    expect(areaIds(down, 'row')).toEqual(['city', 'region']);
  });

  it('memotong offset pecahan ke bilangan bulat', () => {
    expect(areaIds(reordered(base, 'region', 1.9), 'row')).toEqual([
      'city',
      'region',
    ]);
  });

  it('batas area (pertama/terakhir) adalah no-op dengan salinan baru', () => {
    const first = reorderPivotField(base, 'region', -1);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.fields).not.toBe(base);
    expect(areaIds(first.fields, 'row')).toEqual(['region', 'city']);

    const last = reorderPivotField(base, 'city', 1);
    expect(last.ok).toBe(true);
    if (!last.ok) return;
    expect(last.fields).not.toBe(base);
    expect(areaIds(last.fields, 'row')).toEqual(['region', 'city']);
  });

  it('offset nol atau tidak hingga adalah no-op', () => {
    for (const offset of [0, Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = reorderPivotField(base, 'region', offset);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      expect(areaIds(result.fields, 'row')).toEqual(['region', 'city']);
    }
  });

  it('menolak field id yang tidak dikenal', () => {
    const error = expectFailure(reorderPivotField(base, 'tidak-ada', 1));
    expect(error.code).toBe('SUI-PV-003');
    expect(error.message).toContain('tidak ditemukan');
  });

  it('immutable: field yang digeser menjadi objek baru, input tetap', () => {
    const result = reorderPivotField(base, 'city', -1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const movedCity = result.fields.find((field) => field.id === 'city');
    expect(movedCity).not.toBe(base[1]);
    expect(movedCity?.area).toBe('row');
    expect(base.map((field) => field.id)).toEqual(ids(base));
    expect(areaIds(base, 'row')).toEqual(['region', 'city']);
  });
});

describe('validasi batas model', () => {
  it('menolak memindahkan measure terakhir keluar dari data', () => {
    const error = expectFailure(movePivotField(base, 'amount', 'filter'));
    expect(error.code).toBe('SUI-PV-001');
    expect(error.message).toContain('Minimal satu field area "data"');
  });

  it('menolak menyembunyikan measure terakhir', () => {
    const error = expectFailure(hidePivotField(base, 'amount'));
    expect(error.code).toBe('SUI-PV-001');
  });

  it('menolak bila level row+column melebihi 10', () => {
    const rows: readonly PivotField[] = Array.from({ length: 10 }, (_, i) => ({
      id: `r${i}`,
      dataField: `r${i}`,
      caption: `R${i}`,
      area: 'row' as const,
    }));
    const fields: readonly PivotField[] = [
      ...rows,
      { id: 'h', dataField: 'h', caption: 'H', area: 'hidden' },
      measure,
    ];
    const error = expectFailure(movePivotField(fields, 'h', 'row'));
    expect(error.code).toBe('SUI-PV-003');
    expect(error.message).toContain('Level baris+kolom melebihi batas 10');
  });

  it('menolak bila jumlah measure melebihi 20', () => {
    const measures: readonly PivotField[] = Array.from(
      { length: 20 },
      (_, i) => ({
        id: `m${i}`,
        dataField: 'amount',
        caption: `M${i}`,
        area: 'data' as const,
        summaryType: 'sum' as const,
      }),
    );
    const fields: readonly PivotField[] = [
      { id: 'region', dataField: 'region', caption: 'R', area: 'row' },
      ...measures,
    ];
    const error = expectFailure(movePivotField(fields, 'region', 'data'));
    expect(error.code).toBe('SUI-PV-003');
    expect(error.message).toContain('Measure melebihi batas 20');
  });

  it('kegagalan tidak mengubah input', () => {
    const before = ids(base);
    expectFailure(movePivotField(base, 'amount', 'filter'));
    expectFailure(movePivotField(base, 'region', 'bogus' as PivotFieldArea));
    expect(ids(base)).toEqual(before);
    expect(areaIds(base, 'data')).toEqual(['amount']);
  });
});

describe('hidePivotField / showPivotField', () => {
  it('hide memindahkan field ke hidden di akhir area', () => {
    const result = hidePivotField(base, 'region');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(areaIds(result.fields, 'row')).toEqual(['city']);
    expect(areaIds(result.fields, 'hidden')).toEqual(['store', 'region']);
  });

  it('hide field yang sudah tersembunyi adalah salinan no-op', () => {
    const result = hidePivotField(base, 'store');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields).not.toBe(base);
    expect(areaIds(result.fields, 'hidden')).toEqual(['store']);
  });

  it('show menampilkan field hidden di akhir area aktif', () => {
    const result = showPivotField(base, 'store', 'column');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(areaIds(result.fields, 'hidden')).toEqual([]);
    expect(areaIds(result.fields, 'column')).toEqual(['year', 'store']);
  });
});

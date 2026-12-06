import type { PivotField, PivotSummaryType } from '../api/types.js';

/**
 * Mesin agregasi measure PivotGrid (PV-006).
 *
 * Modul internal yang dipakai `cube.ts`; sengaja tidak diekspor dari
 * `src/index.ts` agar permukaan API publik tidak berubah. Perilaku identik
 * dengan agregasi yang sebelumnya menempel di `CubeBuilder` (PV-005):
 * hanya `number` finite yang dihitung, `count` menghitung nilai valid (bukan
 * jumlah baris), `min`/`max`/`sum`/`avg` tanpa nilai valid menjadi `null`,
 * `count` tanpa nilai valid menjadi `0`, dan kegagalan callback `custom`
 * diisolasi menjadi `null`.
 *
 * Peringatan dev untuk nilai non-nullish non-numerik tetap milik builder karena
 * bergantung pada mode dev dan siklus hidup satu build.
 */

/** Akumulator satu measure untuk satu sel cube. */
export interface MeasureAccumulator {
  sum: number;
  count: number;
  min: number;
  max: number;
  /** Nilai mentah untuk `summaryType: 'custom'`; hanya diisi bila perlu. */
  values: unknown[] | null;
}

/** Opsi pembuatan akumulator measure. */
export interface MeasureAccumulatorOptions {
  /** Simpan nilai mentah agar callback `summaryType: 'custom'` menerimanya. */
  readonly collectValues?: boolean;
}

/** Tipe ringkasan yang punya finalizer bawaan (selain `custom`). */
type BuiltinSummaryType = 'count' | 'sum' | 'avg' | 'min' | 'max';

/** Nilai numerik valid; selain `number` finite menjadi `null`. */
function numericValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Membuat akumulator kosong; `min`/`max` memakai batas awal. */
export function createMeasureAccumulator(
  options: MeasureAccumulatorOptions = {},
): MeasureAccumulator {
  const collectValues = options.collectValues ?? false;
  return {
    sum: 0,
    count: 0,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
    values: collectValues ? [] : null,
  };
}

/**
 * Menambah satu nilai mentah bila numerik; nilai lain diabaikan sepenuhnya.
 *
 * @returns `true` bila nilai dihitung, `false` bila diabaikan (`null`,
 * `undefined`, string, boolean, object, `NaN`, atau infinity).
 */
export function accumulateMeasure(
  accumulator: MeasureAccumulator,
  raw: unknown,
): boolean {
  const numeric = numericValue(raw);
  if (numeric === null) return false;
  accumulator.sum += numeric;
  accumulator.count += 1;
  if (numeric < accumulator.min) accumulator.min = numeric;
  if (numeric > accumulator.max) accumulator.max = numeric;
  accumulator.values?.push(raw);
  return true;
}

type Finalizer = (accumulator: MeasureAccumulator) => number | null;

const FINALIZERS: Readonly<Record<BuiltinSummaryType, Finalizer>> = {
  count: (accumulator) => accumulator.count,
  sum: (accumulator) => (accumulator.count === 0 ? null : accumulator.sum),
  avg: (accumulator) =>
    accumulator.count === 0 ? null : accumulator.sum / accumulator.count,
  min: (accumulator) => (accumulator.count === 0 ? null : accumulator.min),
  max: (accumulator) => (accumulator.count === 0 ? null : accumulator.max),
};

/** Tipe ringkasan efektif; field tanpa `summaryType` dianggap `sum`. */
export function summaryTypeOf(field: PivotField<unknown>): PivotSummaryType {
  return field.summaryType ?? 'sum';
}

/**
 * Isolasi error penuh: kegagalan fungsi pengguna tidak boleh menjatuhkan build
 * cube (pelaporan detail ada di PV-018).
 */
function finalizeCustom(
  field: PivotField<unknown>,
  accumulator: MeasureAccumulator,
): number | null {
  if (!field.calculateSummary) return null;
  try {
    const result = field.calculateSummary(accumulator.values ?? []);
    return typeof result === 'number' && Number.isFinite(result)
      ? result
      : null;
  } catch {
    return null;
  }
}

/** Nilai akhir satu measure untuk satu sel. */
export function finalizeMeasure(
  field: PivotField<unknown>,
  accumulator: MeasureAccumulator,
): number | null {
  const type = summaryTypeOf(field);
  if (type === 'custom') return finalizeCustom(field, accumulator);
  return FINALIZERS[type](accumulator);
}

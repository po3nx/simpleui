import type {
  PivotField,
  PivotFieldArea,
  PivotGridOptions,
  PivotState,
} from '../api/types.js';
import type { PivotCube } from '../data/cube.js';
import type { PivotLayoutOptions } from '../model/layout.js';
import {
  filterPivotMembers,
  inferPivotDataType,
  isPivotBlank,
  sortPivotMembers,
} from '../model/members.js';
import type { PivotGridViewOptions } from './pivot-grid-view.js';

/**
 * Helper API opsi/lifecycle/event renderer PivotGrid (langkah 2) — internal.
 *
 * Memisahkan pembacaan opsi publik, pemetaan opsi layout, pengambilan nilai
 * field/baris, dan pembanding state dari siklus hidup DOM di
 * `pivot-grid-view.ts`. Seluruh fungsi murni: tidak menyentuh DOM, storage,
 * maupun `src/api/types.ts`.
 */

/** Nilai efektif geometri dari render terakhir untuk getter opsi ukuran. */
export interface PivotOptionSnapshot<T = unknown> {
  readonly options: PivotGridViewOptions<T>;
  readonly effectiveRowHeaderWidth: number | undefined;
  readonly effectiveColumnHeaderHeight: number | undefined;
}

export type PivotPublicLayoutOption =
  'showGrandTotals' | 'grandTotalsPosition' | 'showSubtotals';

function readGrandTotals(
  value: PivotLayoutOptions['showGrandTotals'] | undefined,
): 'both' | 'rows' | 'columns' | 'none' {
  if (value === undefined || value === true) return 'both';
  if (value === false) return 'none';
  return value;
}

/**
 * Nilai getter `option(name)`. Opsi publik yang sudah dipetakan ke opsi
 * internal mengembalikan nilai efektif (default layout/renderer disertakan);
 * opsi yang belum didukung mengembalikan nilai tersimpan apa adanya.
 */
function readLayoutOption<T>(
  name: keyof PivotGridOptions<T>,
  options: PivotGridViewOptions<T>,
): PivotGridOptions<T>[keyof PivotGridOptions<T>] | undefined {
  switch (name) {
    case 'showGrandTotals':
      return readGrandTotals(
        options.layoutOptions?.showGrandTotals,
      ) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'grandTotalsPosition':
      return (options.layoutOptions?.grandTotalsPosition ??
        'end') as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'showSubtotals':
      return (options.layoutOptions?.showSubtotals ??
        true) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    default:
      return undefined;
  }
}

function readOtherOption<T>(
  name: keyof PivotGridOptions<T>,
  snapshot: PivotOptionSnapshot<T>,
): PivotGridOptions<T>[keyof PivotGridOptions<T>] {
  const { options } = snapshot;
  switch (name) {
    case 'dataSource':
      return (options.dataSource ??
        options.data) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'fields':
      return options.fields as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'expandAll':
      return (options.expandAll ??
        true) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'rowHeaderWidth':
      return (options.rowHeaderWidth ??
        snapshot.effectiveRowHeaderWidth) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    case 'columnHeaderHeight':
      return (options.columnHeaderHeight ??
        snapshot.effectiveColumnHeaderHeight) as PivotGridOptions<T>[keyof PivotGridOptions<T>];
    default:
      return options[name] as PivotGridOptions<T>[keyof PivotGridOptions<T>];
  }
}

export function readPivotOption<T>(
  name: keyof PivotGridOptions<T>,
  snapshot: PivotOptionSnapshot<T>,
): PivotGridOptions<T>[keyof PivotGridOptions<T>] {
  const layoutValue = readLayoutOption(name, snapshot.options);
  return layoutValue ?? readOtherOption(name, snapshot);
}

function setLayoutField(
  base: PivotLayoutOptions,
  name: PivotPublicLayoutOption,
  value: PivotGridOptions<unknown>[PivotPublicLayoutOption],
): PivotLayoutOptions {
  switch (name) {
    case 'showGrandTotals':
      if (value === undefined) {
        const { showGrandTotals: _drop, ...rest } = base;
        return rest;
      }
      return {
        ...base,
        showGrandTotals: value as NonNullable<
          PivotLayoutOptions['showGrandTotals']
        >,
      };
    case 'grandTotalsPosition':
      if (value === undefined) {
        const { grandTotalsPosition: _drop, ...rest } = base;
        return rest;
      }
      return {
        ...base,
        grandTotalsPosition: value as NonNullable<
          PivotLayoutOptions['grandTotalsPosition']
        >,
      };
    case 'showSubtotals':
      if (value === undefined) {
        const { showSubtotals: _drop, ...rest } = base;
        return rest;
      }
      return {
        ...base,
        showSubtotals: value as NonNullable<
          PivotLayoutOptions['showSubtotals']
        >,
      };
  }
}

/**
 * Terapkan opsi layout publik ke `layoutOptions` internal. Layout eksplisit
 * dibuang agar perubahan opsi benar-benar membangun layout baru dari cube.
 */
export function withLayoutOption<T>(
  options: PivotGridViewOptions<T>,
  name: PivotPublicLayoutOption,
  value: PivotGridOptions<T>[PivotPublicLayoutOption],
): PivotGridViewOptions<T> {
  const layoutOptions = setLayoutField(
    options.layoutOptions ?? {},
    name,
    value as PivotGridOptions<unknown>[PivotPublicLayoutOption],
  );
  return { ...options, layoutOptions, layout: undefined };
}

/** Key member deterministik, sama dengan aturan cube (`''`, ISO, String). */
function memberKey(value: unknown): string {
  if (isPivotBlank(value)) return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return String(value);
}

function readRowValue<T>(row: T, field: PivotField<T>): unknown {
  if (typeof row !== 'object' || row === null) return undefined;
  const key = field.dataField ?? field.id;
  return (row as Record<string, unknown>)[key];
}

function rowMatchesPath<T>(
  row: T,
  rowFields: readonly PivotField<T>[],
  rowPath: readonly string[],
): boolean {
  for (let index = 0; index < rowPath.length; index += 1) {
    const field = rowFields[index];
    if (field === undefined) return false;
    if (memberKey(readRowValue(row, field)) !== rowPath[index]) return false;
  }
  return true;
}

/**
 * Baris sumber yang membentuk sebuah baris layout (prefix path baris). Mode
 * array memakai `data` + definisi field; mode cube tanpa `data` tidak punya
 * baris mentah sehingga mengembalikan array kosong.
 */
export function collectRowData<T>(
  data: readonly T[] | undefined,
  fields: readonly PivotField<T>[] | undefined,
  rowPath: readonly string[],
): readonly T[] {
  if (data === undefined || fields === undefined) return [];
  const rowFields = fields.filter((field) => field.area === 'row');
  return data.filter((row) => rowMatchesPath(row, rowFields, rowPath));
}

function uniqueRawValues<T>(
  data: readonly T[],
  field: PivotField<T>,
): readonly unknown[] {
  const unique = new Map<string, unknown>();
  for (const row of data) {
    const raw = readRowValue(row, field);
    const key = memberKey(raw);
    if (!unique.has(key)) unique.set(key, raw);
  }
  return [...unique.values()];
}

/**
 * Nilai unik sebuah field. Mode array mengambil nilai mentah dari `data`
 * dengan aturan dedupe/sort/filter yang sama dengan member cube. Mode cube
 * hanya bisa memakai peta member poros baris/kolom (`rowMembers`/
 * `columnMembers`, berupa key string); field di luar poros atau mode tanpa
 * data mengembalikan array kosong.
 */
export function collectFieldValues<T>(
  options: Pick<PivotGridViewOptions<T>, 'data' | 'fields'>,
  cube: PivotCube<T>,
  fieldId: string,
): readonly unknown[] {
  if (options.data !== undefined) {
    const field =
      options.fields?.find((item) => item.id === fieldId) ??
      cube.rowFields.find((item) => item.id === fieldId) ??
      cube.columnFields.find((item) => item.id === fieldId) ??
      cube.measures.find((item) => item.id === fieldId);
    if (field === undefined) return [];
    const values = uniqueRawValues(options.data, field);
    const filtered = filterPivotMembers(values, field.filterValues);
    if (field.sortOrder === undefined) return filtered;
    return sortPivotMembers(filtered, {
      desc: field.sortOrder === 'desc',
      dataType: field.dataType ?? inferPivotDataType(values),
    });
  }
  const rowMembers = cube.rowMembers.get(fieldId);
  if (rowMembers !== undefined) return [...rowMembers];
  const columnMembers = cube.columnMembers.get(fieldId);
  if (columnMembers !== undefined) return [...columnMembers];
  return [];
}

/** Area field saat ini: definisi aktif lebih dulu, lalu poros cube. */
export function resolveFieldArea<T>(
  options: Pick<PivotGridViewOptions<T>, 'fields'>,
  cube: PivotCube<T>,
  fieldId: string,
): PivotFieldArea | undefined {
  const field = options.fields?.find((item) => item.id === fieldId);
  if (field !== undefined) return field.area;
  if (cube.rowFields.some((item) => item.id === fieldId)) return 'row';
  if (cube.columnFields.some((item) => item.id === fieldId)) return 'column';
  if (cube.measures.some((item) => item.id === fieldId)) return 'data';
  return undefined;
}

/** Bandingkan dua state publik; dipakai agar aksi no-op tidak memicu event. */
export function samePivotState(left: PivotState, right: PivotState): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

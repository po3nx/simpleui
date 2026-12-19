import type { PivotField } from '../api/types.js';
import { buildPivotCube, type PivotCube } from '../data/cube.js';
import type { PivotLayout, PivotLayoutOptions } from '../model/layout.js';

import {
  applyPivotStateFields,
  type StoredPivotState,
} from './pivot-grid-state-format.js';
import type {
  PivotGridViewOptions,
  PivotGridViewUpdateOptions,
} from './pivot-grid-view.js';

/**
 * Resolusi opsi renderer PivotGrid (PV-013 bagian 3) — internal.
 *
 * Memisahkan penggabungan opsi `update()`, penentuan cube efektif (mode data
 * `data` + `fields` vs mode lama `cube`), dan deteksi update yang membuang
 * layout/state ekspansi dari lifecycle DOM di `pivot-grid-view.ts`.
 */

/**
 * Bangun cube dari baris + field. `PivotGridViewOptions<T>` tidak membatasi T
 * ke object (kompatibilitas mode cube lama), sedangkan `buildPivotCube`
 * membatasinya; baris data PivotGrid memang selalu objek sehingga cast ini
 * hanya soal tipe.
 */
export function buildCubeFromData<T>(
  data: readonly T[],
  fields: readonly PivotField<T>[],
): PivotCube<T> {
  return buildPivotCube(
    data as readonly object[],
    fields as unknown as readonly PivotField<object>[],
  ) as unknown as PivotCube<T>;
}

export function resolveCube<T>(
  options: PivotGridViewOptions<T>,
): PivotCube<T> | undefined {
  if (
    options.data !== undefined &&
    options.fields !== undefined &&
    options.fields.length > 0
  ) {
    return buildCubeFromData(options.data, options.fields);
  }
  return options.cube;
}

function mergeField<T>(
  next: T | undefined,
  current: T | undefined,
): T | undefined {
  return next === undefined ? current : next;
}

function mergeLayout<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T>,
): PivotLayout | undefined {
  if (next.layout !== undefined) return next.layout;
  // Cube/data/field/opsi layout publik baru tanpa layout baru membuang layout
  // lama supaya tidak ada layout basi yang dipasangkan dengan cube baru.
  if (
    next.cube !== undefined ||
    next.data !== undefined ||
    next.dataSource !== undefined ||
    next.fields !== undefined ||
    next.showGrandTotals !== undefined ||
    next.grandTotalsPosition !== undefined ||
    next.showSubtotals !== undefined
  )
    return undefined;
  return current.layout;
}

function mergeLayoutOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T>,
): PivotLayoutOptions | undefined {
  const base = next.layoutOptions ?? current.layoutOptions;
  const showGrandTotals = next.showGrandTotals;
  const grandTotalsPosition = next.grandTotalsPosition;
  const showSubtotals = next.showSubtotals;
  if (
    showGrandTotals === undefined &&
    grandTotalsPosition === undefined &&
    showSubtotals === undefined
  ) {
    return base;
  }
  return {
    ...base,
    ...(showGrandTotals !== undefined ? { showGrandTotals } : {}),
    ...(grandTotalsPosition !== undefined ? { grandTotalsPosition } : {}),
    ...(showSubtotals !== undefined ? { showSubtotals } : {}),
  };
}

type LayoutDataUpdate<T> = {
  readonly cube?: PivotCube<T> | undefined;
  readonly data?: readonly T[] | undefined;
  readonly fields?: readonly PivotField<T>[] | undefined;
  readonly layoutOptions?: unknown;
  readonly expandAll?: boolean | undefined;
};

/** Apakah update menyentuh sumber data/layout sehingga state ekspansi direset. */
export function changesLayoutData<T>(options: LayoutDataUpdate<T>): boolean {
  return (
    options.cube !== undefined ||
    options.data !== undefined ||
    options.fields !== undefined ||
    options.layoutOptions !== undefined ||
    options.expandAll !== undefined
  );
}

/**
 * Gabungkan opsi `update()`. Mengganti `cube` tanpa `layout` baru membuang
 * layout lama supaya tidak ada layout basi yang dipasangkan dengan cube baru.
 * Metrik lebar juga diganti sebagai satu kelompok agar `columnWidth` dan
 * `columnWidths` lama tidak bercampur dengan yang baru.
 */
function mergeExtendedOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T>,
  dataSource: PivotGridViewOptions<T>['dataSource'],
): Pick<
  PivotGridViewOptions<T>,
  | 'dataSource'
  | 'export'
  | 'rtlEnabled'
  | 'locale'
  | 'cellTemplate'
  | 'onCellClick'
  | 'onCellPrepared'
  | 'onExported'
  | 'onStateChanged'
  | 'onDisposing'
> {
  return {
    dataSource,
    export: mergeField(next.export, current.export),
    rtlEnabled: mergeField(next.rtlEnabled, current.rtlEnabled),
    locale: mergeField(next.locale, current.locale),
    cellTemplate:
      'cellTemplate' in next ? next.cellTemplate : current.cellTemplate,
    onCellClick: mergeField(next.onCellClick, current.onCellClick),
    onCellPrepared: mergeField(next.onCellPrepared, current.onCellPrepared),
    onExported: mergeField(next.onExported, current.onExported),
    onStateChanged: mergeField(next.onStateChanged, current.onStateChanged),
    onDisposing: mergeField(next.onDisposing, current.onDisposing),
  };
}

export function mergeOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T> | undefined,
): PivotGridViewOptions<T> {
  if (next === undefined) return current;
  const widthSource =
    next.columnWidth !== undefined || next.columnWidths !== undefined;
  const dataSource = mergeField(next.dataSource, current.dataSource);
  const arraySource =
    next.dataSource !== undefined && Array.isArray(next.dataSource)
      ? (next.dataSource as readonly T[])
      : undefined;
  return {
    container: current.container,
    cube: next.cube ?? current.cube,
    data: next.data !== undefined ? next.data : (arraySource ?? current.data),
    fields: mergeField(next.fields, current.fields),
    fieldChooser: mergeField(next.fieldChooser, current.fieldChooser),
    onFieldsChange: mergeField(next.onFieldsChange, current.onFieldsChange),
    layout: mergeLayout(current, next),
    layoutOptions: mergeLayoutOptions(current, next),
    expandAll: mergeField(next.expandAll, current.expandAll),
    stateStoring: mergeField(next.stateStoring, current.stateStoring),
    ...mergeExtendedOptions(current, next, dataSource),
    onFieldValueExpanded: mergeField(
      next.onFieldValueExpanded,
      current.onFieldValueExpanded,
    ),
    onFieldValueCollapsed: mergeField(
      next.onFieldValueCollapsed,
      current.onFieldValueCollapsed,
    ),
    measure: mergeField(next.measure, current.measure),
    label: mergeField(next.label, current.label),
    grandTotalLabel: mergeField(next.grandTotalLabel, current.grandTotalLabel),
    rowHeaderWidth: mergeField(next.rowHeaderWidth, current.rowHeaderWidth),
    columnHeaderHeight: mergeField(
      next.columnHeaderHeight,
      current.columnHeaderHeight,
    ),
    rowHeight: mergeField(next.rowHeight, current.rowHeight),
    // Satu kelompok metrik: sumber baru menggantikan keduanya, termasuk saat
    // salah satu bernilai `undefined`.
    columnWidth: widthSource ? next.columnWidth : current.columnWidth,
    columnWidths: widthSource ? next.columnWidths : current.columnWidths,
    viewportHeight: mergeField(next.viewportHeight, current.viewportHeight),
    viewportWidth: mergeField(next.viewportWidth, current.viewportWidth),
    height: mergeField(next.height, current.height),
    width: mergeField(next.width, current.width),
    managedScroll: mergeField(next.managedScroll, current.managedScroll),
    overscanRows: mergeField(next.overscanRows, current.overscanRows),
    overscanColumns: mergeField(next.overscanColumns, current.overscanColumns),
    scrollTop: mergeField(next.scrollTop, current.scrollTop),
    scrollLeft: mergeField(next.scrollLeft, current.scrollLeft),
    headerRowHeight: mergeField(next.headerRowHeight, current.headerRowHeight),
    headerColumnWidth: mergeField(
      next.headerColumnWidth,
      current.headerColumnWidth,
    ),
  };
}

/**
 * Pasang fields aktif baru lalu kembalikan opsi + cube efektif. Mode data
 * (`data` + fields tidak kosong) membangun ulang cube dan membuang layout
 * lama; mode cube tanpa `data` tidak menyentuh cube pemanggil (PV-016).
 */
export function rebuildForFields<T>(
  options: PivotGridViewOptions<T>,
  cube: PivotCube<T>,
  fields: readonly PivotField<T>[] | undefined,
): { readonly options: PivotGridViewOptions<T>; readonly cube: PivotCube<T> } {
  const next = { ...options, fields };
  const { data } = next;
  if (data === undefined || fields === undefined || fields.length === 0) {
    return { options: next, cube };
  }
  return {
    options: { ...next, layout: undefined },
    cube: buildCubeFromData(data, fields),
  };
}

/**
 * Cube efektif untuk `update()`: mode data membangun ulang cube saat
 * `data`/`fields` berubah, mode lama mengganti cube hanya lewat opsi `cube`.
 */
export function syncCubeForUpdate<T>(
  options: PivotGridViewOptions<T>,
  cube: PivotCube<T>,
  update: PivotGridViewUpdateOptions<T> | undefined,
): PivotCube<T> {
  if (update === undefined) return cube;
  const { data, fields } = options;
  if (data !== undefined && fields !== undefined && fields.length > 0) {
    if (update.data !== undefined || update.fields !== undefined) {
      return buildCubeFromData(data, fields);
    }
    return cube;
  }
  return update.cube ?? cube;
}

/**
 * Overlay field tersimpan ke definisi opsi `fields` di konstruktor. Tanpa
 * definisi `fields` (mode cube) atau payload lama tanpa `fields`, opsi
 * dikembalikan apa adanya.
 */
export function restoreFieldsOptions<T>(
  options: PivotGridViewOptions<T>,
  restored: StoredPivotState | null,
): PivotGridViewOptions<T> {
  if (options.fields === undefined || restored?.fields === undefined) {
    return options;
  }
  return {
    ...options,
    fields: applyPivotStateFields(
      options.fields,
      options.fields,
      restored.fields,
    ),
  };
}

/**
 * Normalisasi opsi publik pada konstruktor: `dataSource` array menjadi `data`
 * (bila `data` internal tidak diberikan) dan opsi layout publik dilipat ke
 * `layoutOptions` yang menjadi sumber efektif render.
 */
export function normalizePublicOptions<T>(
  options: PivotGridViewOptions<T>,
): PivotGridViewOptions<T> {
  let next = options;
  if (next.data === undefined && Array.isArray(next.dataSource)) {
    next = { ...next, data: next.dataSource as readonly T[] };
  }
  const showGrandTotals = next.showGrandTotals;
  const grandTotalsPosition = next.grandTotalsPosition;
  const showSubtotals = next.showSubtotals;
  if (
    showGrandTotals === undefined &&
    grandTotalsPosition === undefined &&
    showSubtotals === undefined
  ) {
    return next;
  }
  return {
    ...next,
    layoutOptions: {
      ...next.layoutOptions,
      ...(showGrandTotals !== undefined ? { showGrandTotals } : {}),
      ...(grandTotalsPosition !== undefined ? { grandTotalsPosition } : {}),
      ...(showSubtotals !== undefined ? { showSubtotals } : {}),
    },
  };
}

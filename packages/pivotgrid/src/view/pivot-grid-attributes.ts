import { resolveLocale, setAttributes } from '@simpleuijs/core';

import type { PivotLayout } from '../model/layout.js';
import type { PivotWindow } from '../model/viewport.js';

import { pivotCellDomId, type PivotActiveCell } from './pivot-grid-keyboard.js';
import type { ResolvedPivotGridViewOptions } from './pivot-grid-view.js';

/**
 * Atribut root, ukuran CSS variable, dan lebar kolom renderer PivotGrid
 * (PV-010 bagian 1–3b) — modul internal.
 *
 * Modul ini memisahkan tiga hal yang selalu dihitung dari window/opsi yang
 * sama, supaya `pivot-grid-render.ts` tetap fokus pada pembangunan band:
 * - atribut ARIA root (`role=grid`, hitungan absolut, `tabindex`,
 *   `aria-describedby`, `aria-activedescendant`, `lang` locale),
 * - CSS variable geometri yang dibaca `src/styles/pivot-grid.css`,
 * - lebar kolom per sel untuk `columnWidths`.
 *
 * Semua nilai tetap berasal dari opsi renderer + window hasil resolusi; tidak
 * ada state yang disimpan di sini dan tidak ada DOM yang dibaca.
 */

const ROW_HEADER_WIDTH_VAR = '--sui-pivot-row-header-width';
const COLUMN_HEADER_HEIGHT_VAR = '--sui-pivot-column-header-height';
const ROW_HEIGHT_VAR = '--sui-pivot-row-height';
const COLUMN_WIDTH_VAR = '--sui-pivot-column-width';
const ROW_OFFSET_VAR = '--sui-pivot-row-offset';
const COLUMN_OFFSET_VAR = '--sui-pivot-column-offset';
const TOTAL_HEIGHT_VAR = '--sui-pivot-total-height';
const TOTAL_WIDTH_VAR = '--sui-pivot-total-width';
const HEADER_ROW_HEIGHT_VAR = '--sui-pivot-header-row-height';
const HEADER_COLUMN_WIDTH_VAR = '--sui-pivot-header-column-width';

/**
 * Teruskan lebar kolom per indeks absolut ke CSS variable sel. `columnWidth`
 * seragam sudah diisi di root; `columnWidths` perlu nilai per sel supaya
 * styling tidak kehilangan lebar kolom.
 */
export function applyColumnWidth(
  element: HTMLElement,
  widths: readonly number[] | undefined,
  index: number,
): void {
  const width = widths?.[index];
  if (width !== undefined) {
    element.style.setProperty(COLUMN_WIDTH_VAR, `${width}px`);
  }
}

/** Tulis/lepas satu ukuran px sebagai CSS variable inline. */
export function applySizeProperty(
  element: HTMLElement,
  name: string,
  value: number | undefined,
): void {
  if (value === undefined) element.style.removeProperty(name);
  else element.style.setProperty(name, `${value}px`);
}

interface GridSizeContext<T> {
  readonly options: ResolvedPivotGridViewOptions<T>;
  readonly window: PivotWindow;
  readonly hasColumnMetrics: boolean;
  /** Jumlah level header baris; dipakai lebar band header baris default. */
  readonly rowLevels: number;
  readonly rowHeight: number;
  readonly headerRowHeight: number;
  readonly headerColumnWidth: number;
}

/** Teruskan geometri window ke CSS variable untuk styling/PR berikutnya. */
export function applyGridSizes<T>(
  element: HTMLElement,
  context: GridSizeContext<T>,
): void {
  const {
    options,
    window,
    hasColumnMetrics,
    rowLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
  } = context;
  // Lebar band header baris selalu tersedia untuk styling (corner, padding
  // level header kolom): opsi eksplisit, atau jumlah level x lebar kolom
  // header. Tanpa header baris nilainya 0 sehingga tidak ada ruang kosong.
  applySizeProperty(
    element,
    ROW_HEADER_WIDTH_VAR,
    options.rowHeaderWidth ?? rowLevels * headerColumnWidth,
  );
  applySizeProperty(
    element,
    COLUMN_HEADER_HEIGHT_VAR,
    options.columnHeaderHeight,
  );
  applySizeProperty(element, ROW_HEIGHT_VAR, rowHeight);
  applySizeProperty(element, COLUMN_WIDTH_VAR, options.columnWidth);
  applySizeProperty(element, HEADER_ROW_HEIGHT_VAR, headerRowHeight);
  applySizeProperty(element, HEADER_COLUMN_WIDTH_VAR, headerColumnWidth);
  applySizeProperty(element, ROW_OFFSET_VAR, window.rowOffset);
  applySizeProperty(element, COLUMN_OFFSET_VAR, window.columnOffset);
  applySizeProperty(element, TOTAL_HEIGHT_VAR, window.totalHeight);
  applySizeProperty(
    element,
    TOTAL_WIDTH_VAR,
    hasColumnMetrics ? window.totalWidth : undefined,
  );
}

/** Angka + geometri yang dibutuhkan atribut ARIA root. */
export interface GridAriaState {
  readonly layout: PivotLayout;
  readonly window: PivotWindow;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly instanceId: number;
  readonly activeCell: PivotActiveCell | null;
  readonly describedBy: string;
}

const DEFAULT_LABEL = 'Pivot grid';

/**
 * Id sel aktif untuk `aria-activedescendant`, atau `undefined` bila sel itu
 * tidak dirender window ini. Melepas atribut lebih baik daripada menunjuk id
 * yang tidak ada (pelanggaran `aria-valid-attr-value`): nilai aktif tetap
 * disimpan renderer dan kembali terlihat pada gerakan keyboard berikutnya.
 */
export function activeCellId(state: GridAriaState): string | undefined {
  const active = state.activeCell;
  if (active === null) return undefined;
  const { window } = state;
  if (active.row < window.rowStart || active.row >= window.rowEnd) {
    return undefined;
  }
  if (active.column < window.columnStart || active.column >= window.columnEnd) {
    return undefined;
  }
  return pivotCellDomId(
    state.instanceId,
    state.columnLevels + active.row + 1,
    state.rowLevels + active.column + 1,
  );
}

/**
 * Atribut ARIA root. Hitungan tetap absolut dan tidak mengecil mengikuti
 * window. `tabindex=0` adalah satu-satunya tab stop grid; `aria-activedescendant`
 * hanya dipasang bila sel aktif benar-benar dirender (lihat `activeCellId`).
 */
export function applyGridAttributes<T>(
  element: HTMLElement,
  options: ResolvedPivotGridViewOptions<T>,
  state: GridAriaState,
): void {
  // `lang` hanya dipasang bila opsi `locale` diberikan; tanpa opsi, perilaku
  // default deterministik tetap `en` (formatter) tanpa atribut `lang`. Nilai
  // dinormalkan lewat resolver core agar locale invalid tidak menghasilkan
  // `lang` yang tidak sah (tetap `en`, sama dengan formatter).
  const lang =
    options.locale === undefined || options.locale === ''
      ? undefined
      : resolveLocale([options.locale]);
  setAttributes(element, {
    role: 'grid',
    // Model fokus bagian 3b: satu tab stop di root + aria-activedescendant.
    tabindex: 0,
    lang,
    'aria-label': options.label ?? DEFAULT_LABEL,
    'aria-describedby': state.describedBy,
    'aria-activedescendant': activeCellId(state),
    'aria-rowcount': state.columnLevels + state.layout.rows.length,
    'aria-colcount': state.rowLevels + state.layout.columns.length,
    // Metadata window untuk styling/debug; bukan bagian dari kontrak ARIA.
    'data-pivot-row-start': state.window.rowStart,
    'data-pivot-row-end': state.window.rowEnd,
    'data-pivot-column-start': state.window.columnStart,
    'data-pivot-column-end': state.window.columnEnd,
  });
}

import { createElement, setAttributes } from '@simpleuijs/core';

import type { PivotCube } from '../data/cube.js';
import {
  computePivotHeaderWindow,
  type PivotHeaderWindow,
  type PivotHeaderWindowCell,
  type PivotHeaderWindowLevel,
} from '../model/header-window.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotLayout,
  type PivotLayoutNode,
  type PivotLayoutOptions,
} from '../model/layout.js';
import type { PivotWindow } from '../model/viewport.js';

import {
  DEFAULT_ROW_HEIGHT,
  resolvePivotWindow,
  type ResolvedPivotWindow,
} from './pivot-window.js';

/**
 * Renderer PivotGrid (PV-010 bagian 2a) — modul internal.
 *
 * Membangun DOM dari `PivotLayout` + `PivotCube` dengan windowing baris/kolom:
 * - root `role="grid"` dengan `aria-rowcount`/`aria-colcount` yang selalu
 *   menghitung SELURUH baris/kolom (termasuk header),
 * - corner, header kolom bertingkat, header baris bertingkat, dan sel data
 *   hanya untuk entri di dalam window,
 * - semua teks lewat `textContent` (tidak pernah `innerHTML`).
 *
 * Sumber kebenaran window:
 * - Body memakai `computePivotWindow` (PV-009 bagian 1); header memakai
 *   `computePivotHeaderWindow` (PV-009 bagian 2) sehingga span yang
 *   menyeberang tepi window diklip, bukan dipotong asal.
 * - Window digeser HANYA oleh opsi `scrollTop`/`scrollLeft`. PR ini belum
 *   memasang listener scroll; itu bagian 2b. Tidak ada sticky/z-index,
 *   styling tema, keyboard/focus, maupun adapter di sini.
 *
 * Aturan degradasi WAJIB (kompatibilitas bagian 1):
 * - Ukuran viewport diambil dari opsi `viewportHeight`/`viewportWidth`; bila
 *   tidak diberikan, dari `container.clientHeight`/`clientWidth` saat render.
 * - Bila ukuran itu 0 (container belum terukur, mis. belum masuk DOM), poros
 *   tersebut TIDAK di-window dan renderer merender SEMUA baris/kolom persis
 *   seperti bagian 1. Window kosong bukan perilaku yang diinginkan di sini.
 * - Windowing kolom juga butuh metrik lebar (`columnWidth` atau
 *   `columnWidths`). Tanpa metrik itu, seluruh kolom dirender dan hanya poros
 *   baris yang mungkin di-window. Dengan begitu pemakaian tanpa lebar kolom
 *   tetap menampilkan grid lengkap, bukan kolom kosong.
 * - `update()` mengukur ulang container. Container yang awalnya belum terukur
 *   dapat mulai memakai window setelah container punya ukuran; container yang
 *   tingginya mengikuti isi akan menampilkan hampir semua baris karena
 *   ukurannya sendiri mendekati tinggi konten.
 *
 * Konvensi ARIA ABSOLUT:
 * - `aria-rowcount`/`aria-colcount` tidak pernah mengecil mengikuti window.
 * - `aria-rowindex`/`aria-colindex` memakai indeks absolut terhadap grid penuh
 *   (header ikut dihitung), bukan indeks relatif window.
 * - `aria-colspan`/`aria-rowspan` pada header memakai span hasil klip pada
 *   sumbu entri window; sumbu level header tidak diubah.
 *
 * Posisi visual:
 * - `rowOffset - scrollTop` dan `columnOffset - scrollLeft` adalah posisi
 *   layar entri pertama window. Renderer menggeser konten dengan `transform`
 *   (translate) tanpa menyentuh indeks ARIA, lalu mengekspos offset/total
 *   sebagai CSS variable (`--sui-pivot-row-offset`, dan seterusnya) untuk
 *   styling di PR berikutnya. Row header ikut bergeser vertikal bersama baris;
 *   kolom header dan sel data bergeser horizontal tanpa menggeser row header.
 *
 * Kontrak lain:
 * - `layout` opsional; bila tidak diberikan, layout dihitung dari `cube` +
 *   `layoutOptions`. Layout dan cube tidak dimutasi.
 * - Posisi `null` pada matriks header berarti "ditutupi span sel lain" dan
 *   tidak dirender sebagai sel kosong.
 * - Sel data tanpa sel cube (sparse) atau bernilai `null` dirender sebagai
 *   teks kosong, bukan `0` dan bukan teks "null".
 * - `update()` membangun ulang isi root secara idempoten pada elemen yang
 *   sama; tidak ada listener yang dipasang sehingga tidak ada yang bocor.
 * - `destroy()` aman dipanggil berulang dan membuat `update()` berikutnya
 *   tidak berefek.
 *
 * Modul ini belum diekspor dari `src/index.ts` sampai renderer lengkap.
 */

export interface PivotGridViewOptions<T = unknown> {
  /** Elemen tempat root grid dipasang; sumber ukuran viewport bila opsi kosong. */
  readonly container: HTMLElement;
  /** Cube yang dibaca lewat `getCell`; tidak dimutasi. */
  readonly cube: PivotCube<T>;
  /** Layout siap pakai; default dihitung dari `cube` + `layoutOptions`. */
  readonly layout?: PivotLayout | undefined;
  /** Opsi layout saat `layout` tidak diberikan. */
  readonly layoutOptions?: PivotLayoutOptions | undefined;
  /** Id measure yang ditampilkan; default measure pertama cube. */
  readonly measure?: string | undefined;
  /** Label aksesibel root grid; default `'Pivot grid'`. */
  readonly label?: string | undefined;
  /** Teks sel header grand total; default `'Grand total'`. */
  readonly grandTotalLabel?: string | undefined;
  /** Lebar total band header baris (px), diteruskan sebagai CSS variable. */
  readonly rowHeaderWidth?: number | undefined;
  /** Tinggi total band header kolom (px), diteruskan sebagai CSS variable. */
  readonly columnHeaderHeight?: number | undefined;
  /** Tinggi konstan setiap baris data (px); default 32. */
  readonly rowHeight?: number | undefined;
  /** Lebar konstan setiap kolom data (px); alternatif `columnWidths`. */
  readonly columnWidth?: number | undefined;
  /**
   * Lebar per kolom data (px), panjangnya wajib `layout.columns.length`.
   * Alternatif `columnWidth`; tidak boleh diberikan bersamaan.
   */
  readonly columnWidths?: readonly number[] | undefined;
  /** Tinggi viewport baris (px); default ukuran container, 0 = render semua. */
  readonly viewportHeight?: number | undefined;
  /** Lebar viewport kolom (px); default ukuran container, 0 = render semua. */
  readonly viewportWidth?: number | undefined;
  /** Baris overscan di luar viewport; default 2. */
  readonly overscanRows?: number | undefined;
  /** Kolom overscan di luar viewport; default 2. */
  readonly overscanColumns?: number | undefined;
  /** Posisi scroll vertikal yang dipakai menghitung window; default 0. */
  readonly scrollTop?: number | undefined;
  /** Posisi scroll horizontal yang dipakai menghitung window; default 0. */
  readonly scrollLeft?: number | undefined;
  /** Tinggi satu baris header kolom (px); default 24. */
  readonly headerRowHeight?: number | undefined;
  /** Lebar satu kolom header baris (px); default 120. */
  readonly headerColumnWidth?: number | undefined;
}

/** Opsi `update()`: seluruh opsi awal kecuali `container`. */
export type PivotGridViewUpdateOptions<T = unknown> = Partial<
  Omit<PivotGridViewOptions<T>, 'container'>
>;

export interface PivotGridView<T = unknown> {
  /** Root `role="grid"`; elemen yang sama dipakai ulang oleh `update()`. */
  readonly element: HTMLElement;
  update(options?: PivotGridViewUpdateOptions<T>): void;
  destroy(): void;
}

const DEFAULT_LABEL = 'Pivot grid';
const DEFAULT_GRAND_TOTAL_LABEL = 'Grand total';
const DEFAULT_HEADER_ROW_HEIGHT = 24;
const DEFAULT_HEADER_COLUMN_WIDTH = 120;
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

/** Teks header: key member, atau label grand total untuk node sintetis. */
function headerText(cell: PivotHeaderCell, grandTotalLabel: string): string {
  return cell.kind === 'grand-total' ? grandTotalLabel : cell.memberKey;
}

function createRow(rowIndex: number): HTMLElement {
  const row = createElement('div', { className: 'sui-pivot__row' });
  setAttributes(row, { role: 'row', 'aria-rowindex': rowIndex });
  return row;
}

function createRowGroup(part: 'header' | 'body'): HTMLElement {
  const group = createElement('div', { className: `sui-pivot__${part}` });
  setAttributes(group, { role: 'rowgroup' });
  return group;
}

/**
 * Corner dekoratif: menutupi silang header baris x header kolom. Tidak diberi
 * peran sel agar tidak diumumkan sebagai header tanpa teks; geometri span
 * disimpan sebagai data attribute untuk styling/virtualisasi berikutnya.
 */
function createCorner(rowSpan: number, colSpan: number): HTMLElement {
  const corner = createElement('div', { className: 'sui-pivot__corner' });
  setAttributes(corner, {
    role: 'presentation',
    'data-pivot-part': 'corner',
    'data-row-span': rowSpan,
    'data-col-span': colSpan,
  });
  return corner;
}

/**
 * Sel header poros kolom. `start`/`span` sudah absolut + terklip window, jadi
 * `aria-colindex` menunjuk kolom grid sebenarnya dan `aria-colspan` hanya
 * selebar bagian yang terlihat.
 */
function createColumnHeaderCell(
  entry: PivotHeaderWindowCell,
  rowLevels: number,
  grandTotalLabel: string,
  columnShift: number,
): HTMLElement {
  const header = createElement('div', {
    className: 'sui-pivot__header',
    text: headerText(entry.cell, grandTotalLabel),
  });
  setAttributes(header, {
    role: 'columnheader',
    'aria-colindex': rowLevels + entry.start + 1,
    'aria-colspan': entry.span,
    'aria-rowspan': entry.cell.rowSpan,
    'data-pivot-kind': entry.cell.kind,
    'data-field-id': entry.cell.fieldId,
    'data-depth': entry.cell.depth,
    'data-clipped-before': entry.clippedBefore ? 'true' : undefined,
    'data-clipped-after': entry.clippedAfter ? 'true' : undefined,
  });
  if (columnShift !== 0)
    header.style.transform = `translateX(${columnShift}px)`;
  return header;
}

/**
 * Sel header poros baris. Sumbu entri window adalah `rowSpan`, sehingga span
 * hasil klip dipasang di `aria-rowspan`; `colSpan` (sumbu level header) tetap.
 */
function createRowHeaderCell(
  entry: PivotHeaderWindowCell,
  level: number,
  grandTotalLabel: string,
): HTMLElement {
  const header = createElement('div', {
    className: 'sui-pivot__header',
    text: headerText(entry.cell, grandTotalLabel),
  });
  setAttributes(header, {
    role: 'rowheader',
    'aria-colindex': level + 1,
    'aria-colspan': entry.cell.colSpan,
    'aria-rowspan': entry.span,
    'data-pivot-kind': entry.cell.kind,
    'data-field-id': entry.cell.fieldId,
    'data-depth': entry.cell.depth,
    'data-clipped-before': entry.clippedBefore ? 'true' : undefined,
    'data-clipped-after': entry.clippedAfter ? 'true' : undefined,
  });
  return header;
}

/** Sel header per level, diindeks berdasarkan indeks absolut anchor-nya. */
function indexHeaderCells(
  levels: readonly PivotHeaderWindowLevel[],
): readonly Map<number, PivotHeaderWindowCell>[] {
  return levels.map((level) => {
    const byStart = new Map<number, PivotHeaderWindowCell>();
    for (const cell of level.cells) byStart.set(cell.start, cell);
    return byStart;
  });
}

interface ColumnHeaderBandContext {
  readonly layout: PivotLayout;
  readonly rowLevels: number;
  readonly grandTotalLabel: string;
  readonly headerWindow: PivotHeaderWindow;
  readonly columnShift: number;
}

/** Band header kolom: satu `role="row"` per level, sel mengikuti window. */
function buildColumnHeaderBand(
  context: ColumnHeaderBandContext,
): HTMLElement | undefined {
  const { layout, rowLevels, grandTotalLabel, headerWindow, columnShift } =
    context;
  const levels = layout.columnHeaders.levelCount;
  // Cube kosong tetap punya `levelCount` dari jumlah field, tetapi tidak ada
  // entri maupun sel header; baris kosong tidak dirender.
  if (levels === 0 || layout.columns.length === 0) return undefined;

  const band = createRowGroup('header');
  for (let level = 0; level < levels; level += 1) {
    const row = createRow(level + 1);
    if (level === 0 && rowLevels > 0) {
      row.append(createCorner(levels, rowLevels));
    }
    const cells = headerWindow.columnHeaders.levels[level]?.cells ?? [];
    for (const cell of cells) {
      row.append(
        createColumnHeaderCell(cell, rowLevels, grandTotalLabel, columnShift),
      );
    }
    band.append(row);
  }
  return band;
}

interface DataCellContext<T> {
  readonly cube: PivotCube<T>;
  readonly measureId: string | undefined;
  readonly columnShift: number;
}

function createDataCell<T>(
  context: DataCellContext<T>,
  row: PivotLayoutNode,
  column: PivotLayoutNode,
  columnIndex: number,
): HTMLElement {
  const cubeCell = context.cube.getCell(row.path, column.path);
  const value =
    context.measureId === undefined
      ? null
      : cubeCell?.values[context.measureId];
  const cell = createElement('div', {
    className: 'sui-pivot__cell',
    text: value === null || value === undefined ? '' : String(value),
  });
  setAttributes(cell, {
    role: 'gridcell',
    'aria-colindex': columnIndex,
    'data-row-kind': row.kind,
    'data-column-kind': column.kind,
  });
  if (context.columnShift !== 0) {
    cell.style.transform = `translateX(${context.columnShift}px)`;
  }
  return cell;
}

interface BodyBandContext<T> extends DataCellContext<T> {
  readonly layout: PivotLayout;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
  readonly window: PivotWindow;
  readonly headerWindow: PivotHeaderWindow;
  readonly rowShift: number;
}

/** Band body: header baris bertingkat + sel data untuk baris/kolom window. */
function buildBodyBand<T>(
  context: BodyBandContext<T>,
): HTMLElement | undefined {
  const {
    layout,
    rowLevels,
    columnLevels,
    grandTotalLabel,
    window,
    headerWindow,
    rowShift,
  } = context;
  if (layout.rows.length === 0) return undefined;

  const band = createRowGroup('body');
  if (rowShift !== 0) band.style.transform = `translateY(${rowShift}px)`;
  const rowHeaderCells = indexHeaderCells(headerWindow.rowHeaders.levels);
  let rowIndex = window.rowStart;
  for (const rowNode of window.rows) {
    const row = createRow(columnLevels + rowIndex + 1);
    for (let level = 0; level < rowLevels; level += 1) {
      const cell = rowHeaderCells[level]?.get(rowIndex);
      // Hanya anchor yang dirender; baris lain ditutupi `rowSpan` sel ini.
      if (cell === undefined) continue;
      row.append(createRowHeaderCell(cell, level, grandTotalLabel));
    }
    let columnIndex = window.columnStart;
    for (const columnNode of window.columns) {
      row.append(
        createDataCell(
          context,
          rowNode,
          columnNode,
          rowLevels + columnIndex + 1,
        ),
      );
      columnIndex += 1;
    }
    band.append(row);
    rowIndex += 1;
  }
  return band;
}

function applySizeProperty(
  element: HTMLElement,
  name: string,
  value: number | undefined,
): void {
  if (value === undefined) element.style.removeProperty(name);
  else element.style.setProperty(name, `${value}px`);
}

interface GridAriaState {
  readonly layout: PivotLayout;
  readonly window: PivotWindow;
  readonly rowLevels: number;
  readonly columnLevels: number;
}

function applyGridAttributes<T>(
  element: HTMLElement,
  options: PivotGridViewOptions<T>,
  state: GridAriaState,
): void {
  setAttributes(element, {
    role: 'grid',
    'aria-label': options.label ?? DEFAULT_LABEL,
    'aria-rowcount': state.columnLevels + state.layout.rows.length,
    'aria-colcount': state.rowLevels + state.layout.columns.length,
    // Metadata window untuk styling/debug; bukan bagian dari kontrak ARIA.
    'data-pivot-row-start': state.window.rowStart,
    'data-pivot-row-end': state.window.rowEnd,
    'data-pivot-column-start': state.window.columnStart,
    'data-pivot-column-end': state.window.columnEnd,
  });
}

interface GridSizeContext<T> {
  readonly options: PivotGridViewOptions<T>;
  readonly window: PivotWindow;
  readonly hasColumnMetrics: boolean;
  readonly rowHeight: number;
  readonly headerRowHeight: number;
  readonly headerColumnWidth: number;
}

/** Teruskan geometri window ke CSS variable untuk styling/PR berikutnya. */
function applyGridSizes<T>(
  element: HTMLElement,
  context: GridSizeContext<T>,
): void {
  const {
    options,
    window,
    hasColumnMetrics,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
  } = context;
  applySizeProperty(element, ROW_HEADER_WIDTH_VAR, options.rowHeaderWidth);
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

/** Bangun kedua band; band kosong tidak dipasang. */
function buildBands<T>(context: {
  readonly layout: PivotLayout;
  readonly options: PivotGridViewOptions<T>;
  readonly measureId: string | undefined;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
  readonly window: PivotWindow;
  readonly headerWindow: PivotHeaderWindow;
}): HTMLElement[] {
  const bands: HTMLElement[] = [];
  const columnShift = context.window.columnOffset - context.window.scrollLeft;
  const header = buildColumnHeaderBand({
    layout: context.layout,
    rowLevels: context.rowLevels,
    grandTotalLabel: context.grandTotalLabel,
    headerWindow: context.headerWindow,
    columnShift,
  });
  if (header !== undefined) bands.push(header);
  const body = buildBodyBand({
    layout: context.layout,
    cube: context.options.cube,
    measureId: context.measureId,
    rowLevels: context.rowLevels,
    columnLevels: context.columnLevels,
    grandTotalLabel: context.grandTotalLabel,
    window: context.window,
    headerWindow: context.headerWindow,
    rowShift: context.window.rowOffset - context.window.scrollTop,
    columnShift,
  });
  if (body !== undefined) bands.push(body);
  return bands;
}

function renderGrid<T>(
  element: HTMLElement,
  options: PivotGridViewOptions<T>,
): void {
  const layout =
    options.layout ?? buildPivotLayout(options.cube, options.layoutOptions);
  // Level header hanya dihitung bila porosnya punya entri; poros kosong tidak
  // merender band header sama sekali (mis. cube kosong tanpa grand total).
  const rowLevels = layout.rows.length === 0 ? 0 : layout.rowHeaders.levelCount;
  const columnLevels =
    layout.columns.length === 0 ? 0 : layout.columnHeaders.levelCount;
  const rowHeight = options.rowHeight ?? DEFAULT_ROW_HEIGHT;
  const headerRowHeight = options.headerRowHeight ?? DEFAULT_HEADER_ROW_HEIGHT;
  const headerColumnWidth =
    options.headerColumnWidth ?? DEFAULT_HEADER_COLUMN_WIDTH;
  const { window, hasColumnMetrics }: ResolvedPivotWindow = resolvePivotWindow(
    layout,
    options.container,
    options,
  );
  const headerWindow = computePivotHeaderWindow(layout, window, {
    headerRowHeight,
    headerColumnWidth,
  });
  applyGridAttributes(element, options, {
    layout,
    window,
    rowLevels,
    columnLevels,
  });
  applyGridSizes(element, {
    options,
    window,
    hasColumnMetrics,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
  });
  element.replaceChildren(
    ...buildBands({
      layout,
      options,
      measureId: options.measure ?? options.cube.measures[0]?.id,
      rowLevels,
      columnLevels,
      grandTotalLabel: options.grandTotalLabel ?? DEFAULT_GRAND_TOTAL_LABEL,
      window,
      headerWindow,
    }),
  );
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
  // Cube baru tanpa layout baru membuang layout lama.
  if (next.cube !== undefined) return undefined;
  return current.layout;
}

/**
 * Gabungkan opsi `update()`. Mengganti `cube` tanpa `layout` baru membuang
 * layout lama supaya tidak ada layout basi yang dipasangkan dengan cube baru.
 * Metrik lebar juga diganti sebagai satu kelompok agar `columnWidth` dan
 * `columnWidths` lama tidak bercampur dengan yang baru.
 */
function mergeOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T> | undefined,
): PivotGridViewOptions<T> {
  if (next === undefined) return current;
  const widthSource =
    next.columnWidth !== undefined || next.columnWidths !== undefined;
  return {
    container: current.container,
    cube: next.cube ?? current.cube,
    layout: mergeLayout(current, next),
    layoutOptions: mergeField(next.layoutOptions, current.layoutOptions),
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

class PivotGridViewImpl<T> implements PivotGridView<T> {
  readonly element: HTMLElement;
  #options: PivotGridViewOptions<T>;
  #destroyed = false;

  constructor(options: PivotGridViewOptions<T>) {
    this.#options = options;
    this.element = createElement('div', { className: 'sui-pivot__grid' });
    this.#render();
    options.container.append(this.element);
  }

  update(options?: PivotGridViewUpdateOptions<T>): void {
    if (this.#destroyed) return;
    this.#options = mergeOptions(this.#options, options);
    this.#render();
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.element.replaceChildren();
    this.element.remove();
  }

  #render(): void {
    renderGrid(this.element, this.#options);
  }
}

/** Buat renderer PivotGrid dan pasang root grid ke `container`. */
export function createPivotGridView<T>(
  options: PivotGridViewOptions<T>,
): PivotGridView<T> {
  return new PivotGridViewImpl(options);
}

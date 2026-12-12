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
} from '../model/layout.js';
import type { PivotWindow } from '../model/viewport.js';

import {
  applyStickyColumnHeaderBand,
  applyStickyCorner,
  applyStickyRowHeaderCell,
  createScrollSurface,
} from './pivot-grid-scroll.js';
import type { PivotGridViewOptions } from './pivot-grid-view.js';
import {
  DEFAULT_ROW_HEIGHT,
  resolvePivotWindow,
  type ResolvedPivotWindow,
} from './pivot-window.js';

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

/**
 * Pembangunan DOM renderer PivotGrid (PV-010 bagian 2a + 2b + 3a) — internal.
 *
 * Modul ini memegang seluruh jalur render: window body/header, band header
 * kolom & body, CSS variable geometri, serta perakitan permukaan scroll
 * (layer viewport + spacer). `pivot-grid-view.ts` hanya mengurus opsi,
 * lifecycle, dan sinkronisasi scroll.
 *
 * Aturan yang dipertahankan dari 2a:
 * - Sumber kebenaran window: `computePivotWindow` untuk body dan
 *   `computePivotHeaderWindow` untuk header (span yang menyeberang tepi window
 *   diklip, bukan dipotong asal).
 * - ARIA absolut: `aria-rowcount`/`aria-colcount` penuh, `aria-rowindex`/
 *   `aria-colindex` absolut, span header memakai hasil klip pada sumbu entri.
 * - Degradasi: ukuran viewport 0 / container belum terukur berarti render
 *   semua baris/kolom; tanpa metrik lebar kolom semua kolom dirender.
 * - Teks selalu lewat `textContent` (tidak pernah `innerHTML`).
 *
 * Posisi visual (2b): band dipindahkan dengan `transform` seperti 2a
 * (`rowOffset - scrollTop`, `columnOffset - scrollLeft`) di dalam layer yang
 * dipin terhadap scrollport. Scroll native container menggerakkan spacer,
 * bukan band, sehingga transform 2a tetap menghasilkan posisi layar
 * `offset - scroll` tanpa pergeseran ganda. Rincian mekanisme ada di
 * `pivot-grid-scroll.ts`.
 *
 * Sticky/z-index: band header kolom, sel header baris, dan corner memakai
 * `position: sticky` dengan urutan z-index dari `pivot-grid-scroll.ts`
 * (corner selalu di atas kedua band header). Visual/theme (warna, padding,
 * border, font, ukuran lebar/tinggi sel) ada di `src/styles/pivot-grid.css`
 * dan seluruhnya memakai token tema; modul ini hanya memasang geometri,
 * posisi, dan CSS variable yang dibaca stylesheet.
 *
 * Degradasi (tanpa window) tidak membuat layer/spacer: band dipasang langsung
 * sebagai anak root sehingga struktur dan perilakunya sama dengan bagian 1/2a.
 */

/** Hasil render: poros mana yang memakai window (dipakai lifecycle scroll). */
export interface PivotGridRenderResult {
  readonly rowWindowed: boolean;
  readonly columnWindowed: boolean;
}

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
 * Corner sticky dua arah dengan z-index tertinggi.
 */
function createCorner(rowSpan: number, colSpan: number): HTMLElement {
  const corner = createElement('div', { className: 'sui-pivot__corner' });
  setAttributes(corner, {
    role: 'presentation',
    'data-pivot-part': 'corner',
    'data-row-span': rowSpan,
    'data-col-span': colSpan,
  });
  applyStickyCorner(corner);
  return corner;
}

/**
 * Teruskan lebar kolom per indeks absolut ke CSS variable sel. `columnWidth`
 * seragam sudah diisi di root; `columnWidths` perlu nilai per sel supaya
 * styling tidak kehilangan lebar kolom.
 */
function applyColumnWidth(
  element: HTMLElement,
  widths: readonly number[] | undefined,
  index: number,
): void {
  const width = widths?.[index];
  if (width !== undefined) {
    element.style.setProperty(COLUMN_WIDTH_VAR, `${width}px`);
  }
}

interface ColumnHeaderCellContext {
  readonly rowLevels: number;
  readonly grandTotalLabel: string;
  readonly columnShift: number;
  readonly columnWidths: readonly number[] | undefined;
}

/**
 * Sel header poros kolom. `start`/`span` sudah absolut + terklip window, jadi
 * `aria-colindex` menunjuk kolom grid sebenarnya dan `aria-colspan` hanya
 * selebar bagian yang terlihat.
 */
function createColumnHeaderCell(
  entry: PivotHeaderWindowCell,
  context: ColumnHeaderCellContext,
): HTMLElement {
  const { rowLevels, grandTotalLabel, columnShift, columnWidths } = context;
  const header = createElement('div', {
    className: 'sui-pivot__header-cell',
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
  applyColumnWidth(header, columnWidths, entry.start);
  return header;
}

/**
 * Sel header poros baris. Sumbu entri window adalah `rowSpan`, sehingga span
 * hasil klip dipasang di `aria-rowspan`; `colSpan` (sumbu level header) tetap.
 * Header baris sticky di kiri dengan offset sesuai levelnya.
 */
function createRowHeaderCell(
  entry: PivotHeaderWindowCell,
  level: number,
  grandTotalLabel: string,
): HTMLElement {
  const header = createElement('div', {
    className: 'sui-pivot__header-cell',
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
  applyStickyRowHeaderCell(header, level);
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

interface ColumnHeaderBandContext extends ColumnHeaderCellContext {
  readonly layout: PivotLayout;
  readonly headerWindow: PivotHeaderWindow;
}

/** Band header kolom: satu `role="row"` per level, sel mengikuti window. */
function buildColumnHeaderBand(
  context: ColumnHeaderBandContext,
): HTMLElement | undefined {
  const { layout, rowLevels, headerWindow } = context;
  const levels = layout.columnHeaders.levelCount;
  // Cube kosong tetap punya `levelCount` dari jumlah field, tetapi tidak ada
  // entri maupun sel header; baris kosong tidak dirender.
  if (levels === 0 || layout.columns.length === 0) return undefined;

  const band = createRowGroup('header');
  applyStickyColumnHeaderBand(band);
  for (let level = 0; level < levels; level += 1) {
    const row = createRow(level + 1);
    if (level === 0 && rowLevels > 0) {
      row.append(createCorner(levels, rowLevels));
    }
    const cells = headerWindow.columnHeaders.levels[level]?.cells ?? [];
    for (const cell of cells) {
      row.append(createColumnHeaderCell(cell, context));
    }
    band.append(row);
  }
  return band;
}

interface DataCellContext<T> {
  readonly cube: PivotCube<T>;
  readonly measureId: string | undefined;
  readonly columnShift: number;
  readonly rowLevels: number;
  /** Lebar per kolom absolut; `undefined` = pakai var root (`columnWidth`). */
  readonly columnWidths: readonly number[] | undefined;
}

function createDataCell<T>(
  context: DataCellContext<T>,
  row: PivotLayoutNode,
  column: PivotLayoutNode,
  absoluteColumnIndex: number,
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
    'aria-colindex': context.rowLevels + absoluteColumnIndex + 1,
    'data-row-kind': row.kind,
    'data-column-kind': column.kind,
  });
  if (context.columnShift !== 0) {
    cell.style.transform = `translateX(${context.columnShift}px)`;
  }
  applyColumnWidth(cell, context.columnWidths, absoluteColumnIndex);
  return cell;
}

interface BodyBandContext<T> extends DataCellContext<T> {
  readonly layout: PivotLayout;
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
      row.append(createDataCell(context, rowNode, columnNode, columnIndex));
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
  /** Jumlah level header baris; dipakai lebar band header baris default. */
  readonly rowLevels: number;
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

interface BandContext<T> {
  readonly layout: PivotLayout;
  readonly options: PivotGridViewOptions<T>;
  readonly measureId: string | undefined;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
  readonly window: PivotWindow;
  readonly headerWindow: PivotHeaderWindow;
}

/** Bangun kedua band; band kosong tidak dipasang. */
function buildBands<T>(context: BandContext<T>): HTMLElement[] {
  const bands: HTMLElement[] = [];
  const columnShift = context.window.columnOffset - context.window.scrollLeft;
  const header = buildColumnHeaderBand({
    layout: context.layout,
    rowLevels: context.rowLevels,
    grandTotalLabel: context.grandTotalLabel,
    headerWindow: context.headerWindow,
    columnShift,
    columnWidths: context.options.columnWidths,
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
    columnWidths: context.options.columnWidths,
  });
  if (body !== undefined) bands.push(body);
  return bands;
}

/**
 * Pasang band langsung (degradasi) atau lewat layer + spacer (window).
 *
 * Mode `managed`: root adalah scrollport, jadi lebarnya TIDAK boleh dikunci ke
 * `totalWidth` (kalau dikunci, tidak ada yang dapat digulir); lebar konten
 * dibuat oleh layer + spacer. Mode `container`: root adalah konten di dalam
 * scroller pemanggil, sehingga lebarnya dikunci seperti bagian 2b.
 */
function applySurface(
  element: HTMLElement,
  resolved: ResolvedPivotWindow,
  bands: readonly HTMLElement[],
  managedScroll: boolean,
): void {
  const { rowWindowed, columnWindowed, window } = resolved;
  // Lebar root hanya dikunci saat poros kolom di-window dan root bukan
  // scrollport; sumbu yang dirender penuh membiarkan lebar mengikuti container.
  // Mode `managed` tidak menyentuh `width` sama sekali: lebar scrollport milik
  // opsi `width`/CSS, sedangkan lebar konten dibuat spacer.
  if (!managedScroll) {
    applySizeProperty(
      element,
      'width',
      columnWindowed ? window.totalWidth : undefined,
    );
  }
  if (!rowWindowed && !columnWindowed) {
    element.replaceChildren(...bands);
    return;
  }
  const surface = createScrollSurface({
    rowWindowed,
    columnWindowed,
    viewportHeight: resolved.viewportHeight,
    viewportWidth: resolved.viewportWidth,
    scrollportHeight: resolved.scrollportHeight,
    scrollportWidth: resolved.scrollportWidth,
    totalHeight: window.totalHeight,
    totalWidth: window.totalWidth,
  });
  surface.layer.append(...bands);
  element.replaceChildren(surface.layer, surface.spacer);
}

/** Elemen scroll aktif + mode scroll yang dipilih lifecycle renderer. */
export interface PivotRenderContext {
  /** Elemen yang benar-benar digulir: root (managed) atau container (2b). */
  readonly scrollElement: HTMLElement;
  /** `true` bila root grid adalah scrollport milik renderer. */
  readonly managedScroll: boolean;
}

/** Render penuh root grid: window, band, ukuran, dan permukaan scroll. */
interface GridGeometry {
  readonly layout: PivotLayout;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly rowHeight: number;
  readonly headerRowHeight: number;
  readonly headerColumnWidth: number;
  readonly resolved: ResolvedPivotWindow;
  readonly headerWindow: PivotHeaderWindow;
}

/** Resolusi layout, geometri header, dan window body untuk satu render. */
function resolveGridGeometry<T>(
  options: PivotGridViewOptions<T>,
  context: PivotRenderContext,
): GridGeometry {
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
  // Tinggi band header kolom yang menutupi atas scrollport ikut dikurangkan
  // dari viewport saat menghitung window baris (perbaikan utang bagian 3a).
  const columnHeaderHeight =
    columnLevels === 0
      ? 0
      : (options.columnHeaderHeight ?? columnLevels * headerRowHeight);
  const resolved = resolvePivotWindow(layout, context.scrollElement, {
    ...options,
    columnHeaderHeight,
  });
  const headerWindow = computePivotHeaderWindow(layout, resolved.window, {
    headerRowHeight,
    headerColumnWidth,
  });
  return {
    layout,
    rowLevels,
    columnLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
    resolved,
    headerWindow,
  };
}

/** Render penuh root grid: window, band, ukuran, dan permukaan scroll. */
export function renderGrid<T>(
  element: HTMLElement,
  options: PivotGridViewOptions<T>,
  context: PivotRenderContext,
): PivotGridRenderResult {
  const {
    layout,
    rowLevels,
    columnLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
    resolved,
    headerWindow,
  } = resolveGridGeometry(options, context);
  const { window, hasColumnMetrics } = resolved;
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
    rowLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
  });
  applySurface(
    element,
    resolved,
    buildBands({
      layout,
      options,
      measureId: options.measure ?? options.cube.measures[0]?.id,
      rowLevels,
      columnLevels,
      grandTotalLabel: options.grandTotalLabel ?? DEFAULT_GRAND_TOTAL_LABEL,
      window,
      headerWindow,
    }),
    context.managedScroll,
  );
  return {
    rowWindowed: resolved.rowWindowed,
    columnWindowed: resolved.columnWindowed,
  };
}

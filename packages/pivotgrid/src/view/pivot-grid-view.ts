import { createElement, setAttributes } from '@simpleuijs/core';

import type { PivotCube } from '../data/cube.js';
import {
  buildPivotLayout,
  type PivotHeaderCell,
  type PivotLayout,
  type PivotLayoutNode,
  type PivotLayoutOptions,
} from '../model/layout.js';

/**
 * Renderer skeleton PivotGrid (PV-010 bagian 1) — modul internal.
 *
 * Membangun DOM statis dari `PivotLayout` + `PivotCube`:
 * - root `role="grid"` dengan `aria-rowcount`/`aria-colcount` yang menghitung
 *   baris/kolom header,
 * - corner, header kolom bertingkat, header baris bertingkat, dan sel data
 *   untuk setiap pasangan `layout.rows` x `layout.columns`,
 * - semua teks lewat `textContent` (tidak pernah `innerHTML`).
 *
 * Sengaja belum ada: virtualisasi/scroll/sticky (PV-010 bagian 2), styling
 * tema, interaksi keyboard, formatter nilai (PV-015), dan adapter.
 *
 * Kontrak:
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
  /** Elemen tempat root grid dipasang. */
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
const ROW_HEADER_WIDTH_VAR = '--sui-pivot-row-header-width';
const COLUMN_HEADER_HEIGHT_VAR = '--sui-pivot-column-header-height';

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

function createHeaderCell(
  cell: PivotHeaderCell,
  role: 'columnheader' | 'rowheader',
  columnIndex: number,
  grandTotalLabel: string,
): HTMLElement {
  const header = createElement('div', {
    className: 'sui-pivot__header',
    text: headerText(cell, grandTotalLabel),
  });
  setAttributes(header, {
    role,
    'aria-colindex': columnIndex,
    'aria-colspan': cell.colSpan,
    'aria-rowspan': cell.rowSpan,
    'data-pivot-kind': cell.kind,
    'data-field-id': cell.fieldId,
    'data-depth': cell.depth,
  });
  return header;
}

/** Band header kolom: satu `role="row"` per level, posisi `null` dilewati. */
function buildColumnHeaderBand(
  layout: PivotLayout,
  rowLevels: number,
  grandTotalLabel: string,
): HTMLElement | undefined {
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
    const cells = layout.columnHeaders.cells[level] ?? [];
    layout.columns.forEach((_column, index) => {
      const cell = cells[index];
      if (cell === null || cell === undefined) return;
      row.append(
        createHeaderCell(
          cell,
          'columnheader',
          rowLevels + index + 1,
          grandTotalLabel,
        ),
      );
    });
    band.append(row);
  }
  return band;
}

interface DataCellContext<T> {
  readonly cube: PivotCube<T>;
  readonly measureId: string | undefined;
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
  return cell;
}

interface BodyBandContext<T> extends DataCellContext<T> {
  readonly layout: PivotLayout;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
}

/** Band body: header baris bertingkat + sel data rows x columns. */
function buildBodyBand<T>(
  context: BodyBandContext<T>,
): HTMLElement | undefined {
  const { layout, rowLevels, columnLevels, grandTotalLabel } = context;
  if (layout.rows.length === 0) return undefined;

  const band = createRowGroup('body');
  layout.rows.forEach((rowNode, rowIndex) => {
    const row = createRow(columnLevels + rowIndex + 1);
    for (let level = 0; level < rowLevels; level += 1) {
      const cell = layout.rowHeaders.cells[level]?.[rowIndex];
      if (cell === null || cell === undefined) continue;
      row.append(
        createHeaderCell(cell, 'rowheader', level + 1, grandTotalLabel),
      );
    }
    layout.columns.forEach((columnNode, columnIndex) => {
      row.append(
        createDataCell(
          context,
          rowNode,
          columnNode,
          rowLevels + columnIndex + 1,
        ),
      );
    });
    band.append(row);
  });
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
  setAttributes(element, {
    role: 'grid',
    'aria-label': options.label ?? DEFAULT_LABEL,
    'aria-rowcount': columnLevels + layout.rows.length,
    'aria-colcount': rowLevels + layout.columns.length,
  });
  applySizeProperty(element, ROW_HEADER_WIDTH_VAR, options.rowHeaderWidth);
  applySizeProperty(
    element,
    COLUMN_HEADER_HEIGHT_VAR,
    options.columnHeaderHeight,
  );

  const grandTotalLabel = options.grandTotalLabel ?? DEFAULT_GRAND_TOTAL_LABEL;
  const measureId = options.measure ?? options.cube.measures[0]?.id;
  const bands: HTMLElement[] = [];
  const header = buildColumnHeaderBand(layout, rowLevels, grandTotalLabel);
  if (header !== undefined) bands.push(header);
  const body = buildBodyBand({
    layout,
    cube: options.cube,
    measureId,
    rowLevels,
    columnLevels,
    grandTotalLabel,
  });
  if (body !== undefined) bands.push(body);
  element.replaceChildren(...bands);
}

/**
 * Gabungkan opsi `update()`. Mengganti `cube` tanpa `layout` baru membuang
 * layout lama supaya tidak ada layout basi yang dipasangkan dengan cube baru.
 */
function mergeOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T> | undefined,
): PivotGridViewOptions<T> {
  if (next === undefined) return current;
  const cube = next.cube ?? current.cube;
  const layout =
    next.layout ?? (next.cube === undefined ? current.layout : undefined);
  return {
    container: current.container,
    cube,
    layout,
    layoutOptions: next.layoutOptions ?? current.layoutOptions,
    measure: next.measure ?? current.measure,
    label: next.label ?? current.label,
    grandTotalLabel: next.grandTotalLabel ?? current.grandTotalLabel,
    rowHeaderWidth: next.rowHeaderWidth ?? current.rowHeaderWidth,
    columnHeaderHeight: next.columnHeaderHeight ?? current.columnHeaderHeight,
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

/** Buat renderer skeleton PivotGrid dan pasang root grid ke `container`. */
export function createPivotGridView<T>(
  options: PivotGridViewOptions<T>,
): PivotGridView<T> {
  return new PivotGridViewImpl(options);
}

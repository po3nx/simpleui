import { createElement, setAttributes, setStyle } from '@simpleuijs/core';
import type { SortDescriptor, TemplateRenderer } from '@simpleuijs/core';

import { getVisibleColumns, type ColumnState } from '../model/columns.js';
import { sortDirectionFor, sortIndexFor } from '../data/sort.js';
import type { ColumnLayoutEntry } from './column-virtualizer.js';

/**
 * Header renderer DataGrid (DG-031): aria-sort, indikator arah/urutan
 * multi-sort, penanda filter, dan aktivasi keyboard (button native).
 */

export interface HeaderRenderContext {
  readonly sortBy: readonly SortDescriptor[];
  readonly filteredColumns: ReadonlySet<string>;
  readonly onSortRequest?: (
    columnId: string,
    multi: boolean,
    clear: boolean,
  ) => void;
  readonly mountTemplate?: (
    container: HTMLElement,
    column: HeaderColumn,
    index: number,
  ) => void;
  readonly openHeaderFilter?: (
    column: HeaderColumn,
    anchor: HTMLElement,
  ) => void;
  readonly attachResize?: (
    handle: HTMLElement,
    column: HeaderColumn,
    width: number,
  ) => void;
  readonly reorder?: {
    onDragStart(event: DragEvent, columnId: string): void;
    onDragOver(event: DragEvent, columnId: string): void;
    onDrop(event: DragEvent, columnId: string): void;
    onKeyMove(columnId: string, delta: -1 | 1): void;
  };
}

interface HeaderColumn {
  readonly id: string;
  readonly dataField?: string | undefined;
  readonly caption: string;
  readonly allowSorting: boolean;
  readonly headerCellTemplate: TemplateRenderer | undefined;
  readonly children: readonly unknown[] | undefined;
  readonly alignment: ColumnState['alignment'];
  readonly width: number | 'auto';
  readonly minWidth: number;
  readonly maxWidth: number | undefined;
  readonly allowResizing: boolean;
  readonly allowReordering: boolean;
  readonly allowFiltering: boolean;
}

function alignmentStyle(alignment: ColumnState['alignment']): string {
  if (alignment === 'end') return 'flex-end';
  if (alignment === 'center') return 'center';
  return 'flex-start';
}

function ariaSortFor(
  column: HeaderColumn,
  sortBy: readonly SortDescriptor[],
): 'ascending' | 'descending' | 'none' | undefined {
  if (!column.allowSorting || column.children) return undefined;
  const selector = column.dataField ?? column.id;
  const direction = sortDirectionFor(sortBy, selector);
  if (direction === 'asc') return 'ascending';
  if (direction === 'desc') return 'descending';
  return 'none';
}

function appendIndicator(
  button: HTMLElement,
  column: HeaderColumn,
  sortBy: readonly SortDescriptor[],
): void {
  const selector = column.dataField ?? column.id;
  const direction = sortDirectionFor(sortBy, selector);
  if (!direction) return;

  const indicator = createElement('span', {
    className: 'sui-grid__sort-indicator',
    text: direction === 'asc' ? '▲' : '▼',
  });
  setAttributes(indicator, { 'aria-hidden': 'true' });

  const order = sortIndexFor(sortBy, selector);
  if (order > 1) {
    const badge = createElement('span', {
      className: 'sui-grid__sort-order',
      text: String(order),
    });
    setAttributes(badge, { 'aria-hidden': 'true' });
    indicator.append(badge);
  }

  button.append(indicator);
}

function createSortButton(
  column: HeaderColumn,
  context: HeaderRenderContext,
  index: number,
): HTMLElement {
  const button = createElement('button', {
    className: 'sui-grid__header-button',
  });
  setAttributes(button, { type: 'button' });
  if (column.headerCellTemplate && context.mountTemplate) {
    context.mountTemplate(button, column, index);
  } else {
    button.textContent = column.caption;
  }
  appendIndicator(button, column, context.sortBy);

  button.addEventListener('click', (event) => {
    if (!context.onSortRequest) return;
    const mouse = event as MouseEvent;
    context.onSortRequest(
      column.id,
      mouse.shiftKey,
      mouse.ctrlKey || mouse.metaKey,
    );
  });

  button.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !event.shiftKey) return;
    event.preventDefault();
    context.onSortRequest?.(column.id, true, false);
  });

  return button;
}

function attachReorder(
  cell: HTMLElement,
  column: HeaderColumn,
  context: HeaderRenderContext,
): void {
  const reorder = context.reorder;
  if (!reorder || !column.allowReordering) return;
  cell.draggable = true;
  cell.classList.add('sui-grid__header-cell--reorderable');

  cell.addEventListener('dragstart', (event) => {
    reorder.onDragStart(event, column.id);
  });
  cell.addEventListener('dragover', (event) => {
    cell.classList.add('sui-grid__header-cell--drop');
    reorder.onDragOver(event, column.id);
  });
  cell.addEventListener('dragleave', () => {
    cell.classList.remove('sui-grid__header-cell--drop');
  });
  cell.addEventListener('drop', (event) => {
    cell.classList.remove('sui-grid__header-cell--drop');
    reorder.onDrop(event, column.id);
  });
  cell.addEventListener('dragend', () => {
    cell.classList.remove('sui-grid__header-cell--drop');
  });
  cell.addEventListener('keydown', (event) => {
    if (
      !event.altKey ||
      (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    reorder.onKeyMove(column.id, event.key === 'ArrowRight' ? 1 : -1);
  });
}

function createFilterButton(
  column: HeaderColumn,
  context: HeaderRenderContext,
): HTMLButtonElement | null {
  if (!column.allowFiltering || !context.openHeaderFilter) return null;
  // Ikon dirender via CSS agar tidak mengotori teks caption header.
  const button = createElement('button', {
    className: 'sui-grid__header-filter',
  });
  setAttributes(button, {
    type: 'button',
    'aria-label': `Filter ${column.caption}`,
    'aria-haspopup': 'dialog',
    'aria-expanded': 'false',
  });
  button.addEventListener('click', () => {
    context.openHeaderFilter?.(column, button);
  });
  return button;
}

function createResizeHandle(
  column: HeaderColumn,
  context: HeaderRenderContext,
  width: number,
): HTMLElement | null {
  if (!column.allowResizing || !context.attachResize) return null;
  const handle = createElement('div', { className: 'sui-grid__resize-handle' });
  setAttributes(handle, {
    role: 'separator',
    'aria-orientation': 'vertical',
    tabindex: '0',
    'aria-label': `Ubah lebar ${column.caption}`,
    'aria-valuenow': width,
    'aria-valuemin': column.minWidth,
    'aria-valuemax': column.maxWidth ?? 1000,
  });
  context.attachResize(handle, column, width);
  return handle;
}

function appendFilterMarker(cell: HTMLElement, columnId: string): void {
  const marker = createElement('span', {
    className: 'sui-grid__filter-indicator',
    text: '●',
  });
  setAttributes(marker, {
    'aria-label': 'Filter aktif',
    role: 'img',
    'data-column-id': columnId,
  });
  cell.append(marker);
}

function applyColumnPosition<T extends object>(
  cell: HTMLElement,
  entry: ColumnLayoutEntry<T>,
): void {
  if (entry.fixed && entry.stickyOffset !== undefined) {
    cell.classList.add(`sui-grid__header-cell--sticky-${entry.fixed}`);
    setStyle(cell, 'position', 'sticky');
    setStyle(
      cell,
      entry.fixed === 'start' ? 'inset-inline-start' : 'inset-inline-end',
      `${entry.stickyOffset}px`,
    );
    setStyle(cell, 'z-index', '1');
  }
  if (entry.shadow) {
    cell.classList.add(
      `sui-grid__header-cell--shadow-${entry.shadow}`,
      `sui-grid__cell--shadow-${entry.shadow}`,
    );
  }
}

function createHeaderCell<T extends object>(
  entry: ColumnLayoutEntry<T>,
  index: number,
  context: HeaderRenderContext,
): HTMLElement {
  const column = entry.column;
  const cell = createElement('div', { className: 'sui-grid__header-cell' });
  setAttributes(cell, { role: 'columnheader', 'aria-colindex': index + 1 });
  setAttributes(cell, { 'data-column-id': column.id });
  setStyle(cell, 'flex-basis', `${entry.width}px`);
  setStyle(cell, 'justify-content', alignmentStyle(column.alignment));

  applyColumnPosition(cell, entry);

  const ariaSort = ariaSortFor(column, context.sortBy);
  if (ariaSort) setAttributes(cell, { 'aria-sort': ariaSort });

  if (column.allowSorting && !column.children) {
    cell.append(createSortButton(column, context, index));
  } else if (column.headerCellTemplate && context.mountTemplate) {
    context.mountTemplate(cell, column, index);
  } else {
    const label = createElement('span', { text: column.caption });
    cell.append(label);
  }

  if (context.filteredColumns.has(column.id))
    appendFilterMarker(cell, column.id);

  attachReorder(cell, column, context);
  const filterButton = createFilterButton(column, context);
  if (filterButton) cell.append(filterButton);
  const resizeHandle = createResizeHandle(column, context, entry.width);
  if (resizeHandle) cell.append(resizeHandle);

  return cell;
}

export function createHeaderRow<T extends object>(
  entries: readonly ColumnLayoutEntry<T>[],
  context: HeaderRenderContext,
): HTMLElement {
  const row = createElement('div', {
    className: 'sui-grid__row sui-grid__row--header',
  });
  setAttributes(row, { role: 'row' });

  entries.forEach((entry, index) => {
    row.append(createHeaderCell(entry, index, context));
  });

  return row;
}

/** Lebar sel band = jumlah lebar daun; kolom biasa memakai lebarnya sendiri. */
function bandCellWidth<T extends object>(
  column: ColumnState<T>,
  widths: ReadonlyMap<string, number>,
): number {
  const fallback = (entry: ColumnState<T>): number =>
    widths.get(entry.id) ?? (typeof entry.width === 'number' ? entry.width : 0);
  if (!column.children || column.children.length === 0) {
    return fallback(column);
  }
  return getVisibleColumns(column.children).reduce(
    (sum, leaf) => sum + bandCellWidth(leaf, widths),
    0,
  );
}

/**
 * Sinkronkan lebar sel band saat kolom daun di-resize (DG-069). Tanpa ini sel
 * band memakai lebar awal sampai header dirender ulang.
 */
export function syncBandWidths<T extends object>(
  headerElement: HTMLElement,
  columns: readonly ColumnState<T>[],
  widths: ReadonlyMap<string, number>,
): void {
  const row = headerElement.querySelector('.sui-grid__row--band');
  if (!row) return;
  const cells = [...row.children];
  columns
    .filter((column) => column.visible)
    .forEach((column, index) => {
      const cell = cells[index];
      if (cell instanceof HTMLElement) {
        cell.style.flexBasis = `${bandCellWidth(column, widths)}px`;
      }
    });
}

/** Baris header band (DG-069) untuk satu level band teratas. */
export function createBandRow<T extends object>(
  columns: readonly ColumnState<T>[],
  entries: readonly ColumnLayoutEntry<T>[],
): HTMLElement | null {
  const top = columns.filter((column) => column.visible);
  const hasBand = top.some(
    (column) => column.children !== undefined && column.children.length > 0,
  );
  if (top.length === 0 || !hasBand) return null;
  const widths = new Map(
    entries.map((entry) => [entry.column.id, entry.width]),
  );
  const row = createElement('div', {
    className: 'sui-grid__row sui-grid__row--band',
  });
  setAttributes(row, { role: 'row' });
  for (const column of top) {
    const width = bandCellWidth(column, widths);
    const leaves = getVisibleColumns(column.children ?? []);
    if (leaves.length === 0) {
      // Kolom non-band (mis. kolom seleksi) memakai sel penyeimbang agar band
      // berikutnya tetap sejajar dengan kolom di bawahnya.
      const spacer = createElement('div', {
        className: 'sui-grid__header-cell sui-grid__header-cell--band-spacer',
      });
      spacer.style.flexBasis = `${width}px`;
      spacer.setAttribute('aria-hidden', 'true');
      row.append(spacer);
      continue;
    }
    const cell = createElement('div', {
      className: 'sui-grid__header-cell sui-grid__header-cell--band',
    });
    setAttributes(cell, {
      role: 'columnheader',
      'aria-colspan': String(leaves.length),
      'aria-label': column.caption,
    });
    cell.style.flexBasis = `${width}px`;
    cell.textContent = column.caption;
    row.append(cell);
  }
  return row;
}

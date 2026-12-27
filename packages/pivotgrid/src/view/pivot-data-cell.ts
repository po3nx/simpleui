import { createElement, setAttributes } from '@simpleuijs/core';
import type { TemplateRenderer } from '@simpleuijs/core';

import type {
  PivotCellPreparedEvent,
  PivotField,
  PivotFormat,
} from '../api/types.js';
import type { PivotCube } from '../data/cube.js';
import { formatPivotValue } from '../model/format.js';
import type { PivotLayoutNode } from '../model/layout.js';

import {
  createPivotCellTemplateContext,
  type PivotCellTemplateManager,
} from './pivot-cell-template.js';
import { applyColumnWidth } from './pivot-grid-attributes.js';
import { pivotCellDomId, type PivotActiveCell } from './pivot-grid-keyboard.js';
import { totalDataCellClassName } from './pivot-grid-totals.js';

/**
 * Pembuatan sel data PivotGrid + integrasi `cellTemplate` — internal.
 *
 * Sel tanpa template memakai teks default `textContent` hasil formatter field
 * measure (`formatPivotValue`) dengan locale grid; tanpa `format` teks tetap
 * `String(value)` seperti sebelumnya. Sel bertemplate mendapat container
 * berupa elemen sel itu sendiri; renderer dipanggil lewat
 * `PivotCellTemplateManager` (update saat sel sama dirender ulang, dispose
 * saat keluar window/diganti) dan selalu menerima nilai MENTAH. Bila template
 * gagal, fallback teks memakai teks terformat yang sama dengan sel tanpa
 * template. `onCellPrepared` selalu dipanggil setelah template
 * terpasang/di-update sehingga callback melihat DOM akhir.
 */

export interface DataCellContext<T> {
  readonly cube: PivotCube<T>;
  readonly measureId: string | undefined;
  readonly columnShift: number;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly columnWidths: readonly number[] | undefined;
  /** Nomor instance untuk id sel yang unik antar grid. */
  readonly instanceId: number;
  /** Sel aktif (indeks data) yang diberi penanda visual; `null` = tidak ada. */
  readonly activeCell: PivotActiveCell | null;
  /** Callback publik pra-persiapan sel (dipanggil per sel data per render). */
  readonly onCellPrepared?:
    ((event: PivotCellPreparedEvent) => void) | undefined;
  /** Template sel aktif; `undefined` = teks default. */
  readonly cellTemplate: TemplateRenderer | undefined;
  /** Manajer lifecycle template lintas render (dimiliki view). */
  readonly cellTemplates: PivotCellTemplateManager;
  readonly data: readonly T[] | undefined;
  readonly fields: readonly PivotField<T>[] | undefined;
  /** Locale opsi grid untuk formatter teks sel; `undefined` → default `en`. */
  readonly locale: string | undefined;
  /** `format` field measure aktif; `undefined` = teks mentah lama. */
  readonly measureFormat: PivotFormat | undefined;
}

export interface RowCellContext<T> extends DataCellContext<T> {
  readonly rowData: readonly T[];
}

interface DataCellPaint<T> {
  readonly context: DataCellContext<T>;
  readonly row: PivotLayoutNode;
  readonly column: PivotLayoutNode;
  readonly position: { readonly row: number; readonly column: number };
}

/** Tulis kelas, atribut ARIA/data, dan CSS variable sel data. */
function paintDataCell<T>(cell: HTMLElement, input: DataCellPaint<T>): void {
  const { context, row, column, position } = input;
  cell.className = totalDataCellClassName(row, column);
  const active = context.activeCell;
  setAttributes(cell, {
    id: pivotCellDomId(
      context.instanceId,
      context.columnLevels + position.row + 1,
      context.rowLevels + position.column + 1,
    ),
    role: 'gridcell',
    'aria-colindex': context.rowLevels + position.column + 1,
    'data-pivot-row-index': position.row,
    'data-pivot-column-index': position.column,
    'data-pivot-active':
      active !== null &&
      active.row === position.row &&
      active.column === position.column
        ? 'true'
        : undefined,
    'data-row-kind': row.kind,
    'data-column-kind': column.kind,
  });
  if (context.columnShift !== 0) {
    cell.style.transform = `translateX(${context.columnShift}px)`;
  } else {
    cell.style.removeProperty('transform');
  }
  cell.style.removeProperty('--sui-pivot-column-width');
  applyColumnWidth(cell, context.columnWidths, position.column);
}

/**
 * Sel data. `id` stabil berasal dari indeks ARIA absolut (header ikut dihitung)
 * sehingga `aria-activedescendant` menunjuk sel yang sama walau window
 * bergeser. Penanda `data-pivot-active` hanya dipasang pada sel aktif.
 *
 * Template dipasang/di-update SEBELUM `onCellPrepared`; kunci reuse adalah
 * indeks absolut `baris:kolom` (tidak bergantung window).
 */
export function createDataCell<T>(
  context: RowCellContext<T>,
  row: PivotLayoutNode,
  column: PivotLayoutNode,
  position: { readonly row: number; readonly column: number },
): HTMLElement {
  const cubeCell = context.cube.getCell(row.path, column.path);
  const raw =
    context.measureId === undefined
      ? null
      : cubeCell?.values[context.measureId];
  const value = raw === null || raw === undefined ? null : raw;
  // Total/subtotal/grand total memakai jalur sel yang sama sehingga ikut
  // format measure aktif. `undefined` sudah dinormalkan ke `null` di atas.
  const fallbackText = formatPivotValue(
    value,
    context.measureFormat,
    context.locale,
  );
  const template = context.cellTemplate;
  let cell: HTMLElement;
  if (template === undefined) {
    cell = createElement('div', { text: fallbackText });
    paintDataCell(cell, { context, row, column, position });
  } else {
    const key = `${position.row}:${position.column}`;
    cell = context.cellTemplates.acquire(key, template) ?? createElement('div');
    paintDataCell(cell, { context, row, column, position });
    context.cellTemplates.apply({
      key,
      template,
      cell,
      context: createPivotCellTemplateContext({
        cube: context.cube,
        measureId: context.measureId,
        rowPath: row.path,
        columnPath: column.path,
        rowData: context.rowData,
        index: position.row,
        value,
      }),
      fallbackText,
    });
  }
  context.onCellPrepared?.({
    rowPath: row.path,
    columnPath: column.path,
    value,
    element: cell,
  });
  return cell;
}

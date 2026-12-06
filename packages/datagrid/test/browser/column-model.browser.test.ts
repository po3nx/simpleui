import { describe, expect, it } from 'vitest';
import '../../../theme/src/tokens.css';
import '../../src/styles/grid.css';
import {
  normalizeColumnModel,
  type ColumnState,
} from '../../src/model/columns.js';
import { createGridView } from '../../src/view/grid-view.js';
import { createRowRenderer } from '../../src/view/row-renderer.js';
import { SELECTION_COLUMN_ID } from '../../src/view/selection-column.js';

interface Row {
  id: number;
  name: string;
  age: number;
  city: string;
  secret: string;
  status: string;
}

const ROWS: Row[] = [
  {
    id: 1,
    name: 'Ani',
    age: 30,
    city: 'Jakarta',
    secret: 'x',
    status: 'aktif',
  },
  {
    id: 2,
    name: 'Budi',
    age: 41,
    city: 'Bandung',
    secret: 'y',
    status: 'nonaktif',
  },
  {
    id: 3,
    name: 'Cici',
    age: 27,
    city: 'Surabaya',
    secret: 'z',
    status: 'aktif',
  },
];

function initialColumns(): readonly ColumnState<Row>[] {
  return normalizeColumnModel<Row>([
    {
      caption: 'Orang',
      columns: [
        { dataField: 'name', caption: 'Nama', width: 120 },
        { dataField: 'age', caption: 'Usia', width: 100, dataType: 'number' },
      ],
    },
    { dataField: 'city', caption: 'Kota', width: 140 },
    { dataField: 'secret', caption: 'Rahasia', width: 120 },
  ]);
}

function nextColumns(): readonly ColumnState<Row>[] {
  return normalizeColumnModel<Row>([
    {
      caption: 'Orang',
      columns: [
        { dataField: 'name', caption: 'Nama', width: 120 },
        { dataField: 'age', caption: 'Usia', width: 100, dataType: 'number' },
      ],
    },
    { dataField: 'city', caption: 'Kota', width: 140 },
    { dataField: 'secret', caption: 'Rahasia', width: 120 },
    { dataField: 'status', caption: 'Status', width: 130 },
  ]);
}

/** Kolom yang dilihat consumer untuk merender baris (seleksi + non-hidden). */
function rowColumns(
  columns: readonly ColumnState<Row>[],
  selectionColumn: ColumnState<Row> | undefined,
  hidden: readonly string[],
): readonly ColumnState<Row>[] {
  const hiddenSet = new Set(hidden);
  const visible = columns.filter((column) => !hiddenSet.has(column.id));
  return selectionColumn ? [selectionColumn, ...visible] : visible;
}

function required<E extends Element>(element: E | null, message: string): E {
  if (!element) throw new Error(message);
  return element;
}

/**
 * Jaring pengaman DG-097: satu grid dengan seleksi + kolom tersembunyi + band.
 * Setiap langkah memeriksa header, sel baris, aria-colcount, colspan band, dan
 * keberadaan kolom seleksi. Langkah sorting sengaja memakai kolom yang baru
 * muncul lewat `setColumns` agar header terbukti memakai model kolom terkini,
 * bukan daftar kolom saat controller dibuat.
 */
function setup() {
  const container = document.createElement('div');
  container.style.width = '700px';
  container.style.height = '240px';
  document.body.append(container);

  let source = initialColumns();
  let hidden: readonly string[] = ['secret'];
  let syncRows = (_next: readonly string[]): void => {};

  const grid = createGridView<Row>({
    container,
    columns: source,
    rowCount: ROWS.length,
    rowHeight: 40,
    selectionMode: 'multiple',
    rowKey: (row) => row.id,
    getVisibleKeys: () => ROWS.map((row) => row.id),
    hiddenColumns: hidden,
    columnChooser: true,
    onVisibilityChange: (next) => {
      hidden = next;
      syncRows(next);
    },
  });

  const renderer = createRowRenderer<Row>({
    gridElement: grid.element,
    viewportElement: grid.viewportElement,
    spacerElement: grid.spacerElement,
    rowsElement: grid.rowsElement,
    columns: rowColumns(source, grid.selectionColumn, hidden),
    rows: ROWS,
    keyOf: (row) => row.id,
  });

  syncRows = (next) => {
    renderer.setColumns(rowColumns(source, grid.selectionColumn, next));
  };

  const headerIds = (): string[] =>
    [
      ...grid.headerElement.querySelectorAll<HTMLElement>(
        '[role="columnheader"][data-column-id]',
      ),
    ].map((cell) => cell.getAttribute('data-column-id') ?? '');

  const rowIds = (): string[] => {
    const row = grid.rowsElement.querySelector<HTMLElement>(
      '[role="row"]:not([hidden])',
    );
    return [
      ...(row?.querySelectorAll<HTMLElement>('[role="gridcell"]') ?? []),
    ].map((cell) => cell.getAttribute('data-column-id') ?? '');
  };

  const band = (): HTMLElement | null =>
    grid.headerElement.querySelector<HTMLElement>(
      '.sui-grid__header-cell--band',
    );

  const selectAll = (): HTMLInputElement | null =>
    grid.headerElement.querySelector<HTMLInputElement>(
      'input[aria-label="Pilih semua baris"]',
    );

  const chooserPanel = (): HTMLElement =>
    required(
      document.querySelector<HTMLElement>('.sui-grid__chooser-panel'),
      'panel chooser tidak terbuka',
    );

  const openChooser = (): void => {
    required(
      grid.columnChooser?.element.querySelector<HTMLButtonElement>(
        '.sui-grid__chooser-button',
      ) ?? null,
      'tombol chooser tidak ditemukan',
    ).click();
  };

  const chooserOption = (caption: string): HTMLInputElement => {
    const label = [
      ...chooserPanel().querySelectorAll<HTMLElement>(
        '.sui-grid__chooser-option',
      ),
    ].find((option) => option.textContent?.trim() === caption);
    return required(
      label?.querySelector('input') ?? null,
      `opsi chooser "${caption}" tidak ditemukan`,
    );
  };

  const showAllColumns = (): void => {
    required(
      chooserPanel().querySelector<HTMLButtonElement>('.sui-grid__chooser-all'),
      'tombol tampilkan semua tidak ditemukan',
    ).click();
  };

  const closeChooser = (): void => grid.columnChooser?.close();

  const sortButton = (columnId: string): HTMLButtonElement =>
    required(
      grid.headerElement.querySelector<HTMLButtonElement>(
        `[data-column-id="${columnId}"] .sui-grid__header-button`,
      ),
      `tombol sort ${columnId} tidak ditemukan`,
    );

  const ariaSort = (columnId: string): string | null =>
    grid.headerElement
      .querySelector<HTMLElement>(
        `[role="columnheader"][data-column-id="${columnId}"]`,
      )
      ?.getAttribute('aria-sort') ?? null;

  const resizeRight = (columnId: string): void => {
    required(
      grid.headerElement.querySelector<HTMLElement>(
        `[data-column-id="${columnId}"] .sui-grid__resize-handle`,
      ),
      `handle resize ${columnId} tidak ditemukan`,
    ).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
  };

  const headerWidth = (columnId: string): string =>
    grid.headerElement.querySelector<HTMLElement>(
      `[data-column-id="${columnId}"]`,
    )?.style.flexBasis ?? '';

  const cellWidth = (columnId: string): string =>
    grid.rowsElement.querySelector<HTMLElement>(
      `[data-column-id="${columnId}"]`,
    )?.style.flexBasis ?? '';

  const bandBasis = (): string => band()?.style.flexBasis ?? '';

  const assertSelectAll = (checked: boolean): void => {
    expect(selectAll()?.checked).toBe(checked);
  };

  const assertView = (expected: readonly string[], colCount: string): void => {
    expect(headerIds()).toEqual(expected);
    expect(rowIds()).toEqual(expected);
    expect(grid.element.getAttribute('aria-colcount')).toBe(colCount);
    const bandCell = required(band(), 'sel band tidak dirender');
    expect(bandCell.textContent).toBe('Orang');
    expect(bandCell.getAttribute('aria-colspan')).toBe('2');
    expect(headerIds()[0]).toBe(SELECTION_COLUMN_ID);
    expect(rowIds()[0]).toBe(SELECTION_COLUMN_ID);
    expect(selectAll()).not.toBeNull();
  };

  const replaceColumns = (next: readonly ColumnState<Row>[]): void => {
    source = next;
    grid.setColumns(next);
    renderer.setColumns(rowColumns(next, grid.selectionColumn, hidden));
  };

  const scrollToEnd = (): void => {
    container.style.width = '300px';
    const viewport = grid.viewportElement;
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
    viewport.scrollLeft = viewport.scrollWidth;
    expect(viewport.scrollLeft).toBeGreaterThan(0);
    viewport.dispatchEvent(new Event('scroll'));
  };

  return {
    container,
    grid,
    renderer,
    headerIds,
    rowIds,
    band,
    chooserOption,
    openChooser,
    showAllColumns,
    closeChooser,
    sortButton,
    ariaSort,
    resizeRight,
    headerWidth,
    cellWidth,
    bandBasis,
    assertSelectAll,
    assertView,
    replaceColumns,
    scrollToEnd,
  };
}

describe('model kolom — seleksi + hidden + band', () => {
  it('stabil melewati chooser, setColumns, sort, resize, dan scroll', () => {
    const view = setup();
    const { grid, headerIds, rowIds, band } = view;

    // 1. Render awal: seleksi paling depan, `secret` tersembunyi, band utuh.
    view.assertView([SELECTION_COLUMN_ID, 'name', 'age', 'city'], '4');
    expect(band()?.getAttribute('aria-colspan')).toBe('2');
    view.assertSelectAll(false);

    // 2. Sembunyikan "Kota" lewat column chooser.
    view.openChooser();
    view.chooserOption('Kota').click();

    view.assertView([SELECTION_COLUMN_ID, 'name', 'age'], '3');
    expect(headerIds()).not.toContain('city');
    expect(rowIds()).not.toContain('city');

    // 3. Tampilkan semua: `secret` ikut kembali, urutan tetap.
    view.showAllColumns();

    view.assertView(
      [SELECTION_COLUMN_ID, 'name', 'age', 'city', 'secret'],
      '5',
    );

    // 4. Sembunyikan `secret` lagi sebelum `setColumns`.
    view.chooserOption('Rahasia').click();
    view.closeChooser();

    view.assertView([SELECTION_COLUMN_ID, 'name', 'age', 'city'], '4');
    expect(headerIds()).not.toContain('secret');

    // 5. Ganti sumber kolom: `status` baru, `secret` tetap tersembunyi.
    view.replaceColumns(nextColumns());

    view.assertView(
      [SELECTION_COLUMN_ID, 'name', 'age', 'city', 'status'],
      '5',
    );
    expect(headerIds()).not.toContain('secret');

    // 6. Sorting kolom yang baru dikenal lewat `setColumns`.
    view.sortButton('status').click();
    view.assertView(
      [SELECTION_COLUMN_ID, 'name', 'age', 'city', 'status'],
      '5',
    );
    expect(view.ariaSort('status')).toBe('ascending');

    view.sortButton('status').click();
    view.assertView(
      [SELECTION_COLUMN_ID, 'name', 'age', 'city', 'status'],
      '5',
    );
    expect(view.ariaSort('status')).toBe('descending');

    // 7. Resize kolom di luar band; band tidak ikut berubah.
    view.resizeRight('city');

    expect(view.headerWidth('city')).toBe('150px');
    expect(view.cellWidth('city')).toBe('150px');
    expect(view.bandBasis()).toBe('220px');
    view.assertView(
      [SELECTION_COLUMN_ID, 'name', 'age', 'city', 'status'],
      '5',
    );

    // 8. Scroll horizontal: header dan baris memakai jendela kolom yang sama.
    view.scrollToEnd();

    expect(headerIds()).toEqual(rowIds());
    expect(headerIds()[0]).toBe(SELECTION_COLUMN_ID);
    expect(headerIds()).not.toContain('secret');
    expect(headerIds()).toContain('status');
    expect(grid.element.getAttribute('aria-colcount')).toBe('5');
    expect(band()?.getAttribute('aria-colspan')).toBe('2');
    expect(
      grid.headerElement.querySelector('input[aria-label="Pilih semua baris"]'),
    ).not.toBeNull();

    view.renderer.dispose();
    grid.dispose();
    view.container.remove();
    document.querySelector('.sui-grid__chooser-panel')?.remove();
  });
});

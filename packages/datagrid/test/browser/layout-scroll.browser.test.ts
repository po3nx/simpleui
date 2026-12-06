import { describe, expect, it, vi } from 'vitest';
import '../../src/styles/grid.css';
import { normalizeColumnModel } from '../../src/model/columns.js';
import { createGridView } from '../../src/view/grid-view.js';
import { createRowRenderer } from '../../src/view/row-renderer.js';
import { SELECTION_COLUMN_ID } from '../../src/view/selection-column.js';

interface Row {
  id: number;
  name: string;
  city: string;
}

const COLUMNS = normalizeColumnModel<Row>([
  { dataField: 'name', caption: 'Nama', width: 200 },
  { dataField: 'city', caption: 'Kota', width: 200 },
  { dataField: 'id', caption: 'ID', width: 200 },
]);

function rows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    name: `Nama ${index + 1}`,
    city: 'Jakarta',
  }));
}

function setup(width: string, height = '220px', data = rows(20)) {
  const container = document.createElement('div');
  container.style.width = width;
  container.style.height = height;
  document.body.append(container);
  const grid = createGridView<Row>({
    container,
    columns: COLUMNS,
    rowCount: data.length,
    rowHeight: 40,
    footer: true,
    summaryItems: [{ column: 'id', summaryType: 'sum' }],
    summaryRows: data,
  });
  const renderer = createRowRenderer<Row>({
    gridElement: grid.element,
    viewportElement: grid.viewportElement,
    spacerElement: grid.spacerElement,
    rowsElement: grid.rowsElement,
    columns: COLUMNS,
    rows: data,
    keyOf: (row) => row.id,
  });
  return { container, grid, renderer };
}

describe('layout — scroll horizontal', () => {
  it('tidak menampilkan scrollbar horizontal jika kolom muat', () => {
    const { container, grid, renderer } = setup('900px');
    expect(grid.viewportElement.scrollWidth).toBeLessThanOrEqual(
      grid.viewportElement.clientWidth + 1,
    );
    renderer.dispose();
    grid.dispose();
    container.remove();
  });

  it('header dan baris tetap sejajar setelah scroll horizontal', () => {
    const { container, grid, renderer } = setup('320px');
    const viewport = grid.viewportElement;
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);

    viewport.scrollLeft = 150;
    viewport.dispatchEvent(new Event('scroll'));

    const header = grid.headerElement.querySelector<HTMLElement>(
      '[data-column-id="city"]',
    );
    const cell = grid.rowsElement.querySelector<HTMLElement>(
      '[data-column-id="city"]',
    );
    expect(
      Math.abs(
        (header?.getBoundingClientRect().left ?? 0) -
          (cell?.getBoundingClientRect().left ?? 0),
      ),
    ).toBeLessThan(1);

    renderer.dispose();
    grid.dispose();
    container.remove();
  });

  it('baris terakhir tidak tertutup footer summary', () => {
    const { container, grid, renderer } = setup('900px');
    const viewport = grid.viewportElement;
    viewport.scrollTop = viewport.scrollHeight;

    const visible = [
      ...grid.rowsElement.querySelectorAll<HTMLElement>(
        '[role="row"]:not([hidden])',
      ),
    ];
    const last = visible.at(-1);
    const footer = grid.footerElement;
    expect(last).toBeDefined();
    expect(
      (last?.getBoundingClientRect().bottom ?? 0) <=
        footer.getBoundingClientRect().top + 1,
    ).toBe(true);

    renderer.dispose();
    grid.dispose();
    container.remove();
  });
});

interface WideRow {
  id: number;
  name: string;
  city: string;
  secret: string;
  extra: string;
}

const WIDE_ROWS: WideRow[] = [
  { id: 1, name: 'Nama 1', city: 'Jakarta', secret: 'rahasia', extra: 'x' },
  { id: 2, name: 'Nama 2', city: 'Bandung', secret: 'rahasia', extra: 'y' },
  { id: 3, name: 'Nama 3', city: 'Surabaya', secret: 'rahasia', extra: 'z' },
];

const WIDE_COLUMNS = normalizeColumnModel<WideRow>([
  { dataField: 'name', caption: 'Nama', width: 200 },
  { dataField: 'city', caption: 'Kota', width: 200 },
  { dataField: 'secret', caption: 'Rahasia', width: 200 },
  { dataField: 'extra', caption: 'Ekstra', width: 200 },
]);

/**
 * Regresi: scroll horizontal dulu merender ulang header dengan
 * `options.columns` mentah, sehingga kolom seleksi (select-all) hilang dan
 * kolom tersembunyi muncul kembali. Header setelah scroll harus memakai daftar
 * kolom yang sama dengan render awal (withSelection + filter hidden).
 */
describe('layout — scroll horizontal menjaga kolom header', () => {
  it('header tetap memakai kolom seleksi + hidden setelah scroll', () => {
    const onSelectionChange = vi.fn();
    const container = document.createElement('div');
    container.style.width = '200px';
    container.style.height = '220px';
    document.body.append(container);
    const grid = createGridView<WideRow>({
      container,
      columns: WIDE_COLUMNS,
      rowCount: WIDE_ROWS.length,
      rowHeight: 40,
      selectionMode: 'multiple',
      rowKey: (row) => row.id,
      getVisibleKeys: () => WIDE_ROWS.map((row) => row.id),
      hiddenColumns: ['secret'],
      onSelectionChange,
    });
    const renderColumns = [
      grid.selectionColumn as never,
      ...WIDE_COLUMNS.filter((column) => column.id !== 'secret'),
    ];
    const renderer = createRowRenderer<WideRow>({
      gridElement: grid.element,
      viewportElement: grid.viewportElement,
      spacerElement: grid.spacerElement,
      rowsElement: grid.rowsElement,
      columns: renderColumns,
      rows: WIDE_ROWS,
      keyOf: (row) => row.id,
    });

    const headerIds = (): (string | null)[] =>
      [
        ...grid.headerElement.querySelectorAll<HTMLElement>(
          '[role="columnheader"]',
        ),
      ].map((cell) => cell.getAttribute('data-column-id'));
    const selectAll = (): HTMLInputElement | null =>
      grid.headerElement.querySelector<HTMLInputElement>(
        'input[type="checkbox"]',
      );

    expect(headerIds()[0]).toBe(SELECTION_COLUMN_ID);
    expect(headerIds()).not.toContain('secret');
    expect(grid.element.getAttribute('aria-colcount')).toBe('4');
    expect(selectAll()?.getAttribute('aria-label')).toBe('Pilih semua baris');

    grid.setSelection([1, 2, 3]);
    expect(selectAll()?.checked).toBe(true);

    const viewport = grid.viewportElement;
    expect(viewport.scrollWidth).toBeGreaterThan(viewport.clientWidth);
    viewport.scrollLeft = viewport.scrollWidth;
    expect(viewport.scrollLeft).toBeGreaterThan(0);
    viewport.dispatchEvent(new Event('scroll'));

    // Kolom seleksi tetap paling kiri (sticky) dan kolom tersembunyi tetap
    // tidak dirender — bukan `options.columns` mentah.
    expect(headerIds()[0]).toBe(SELECTION_COLUMN_ID);
    expect(headerIds()).not.toContain('secret');
    expect(grid.element.getAttribute('aria-colcount')).toBe('4');
    expect(grid.headerElement.scrollLeft).toBe(viewport.scrollLeft);

    // Virtualisasi kolom header ikut bergerak: kolom paling awal yang tidak
    // fixed sudah keluar jendela setelah scroll ke ujung kanan.
    expect(headerIds()).not.toContain('name');
    expect(headerIds()).toContain('extra');

    // Select-all hasil render ulang masih terikat ke state seleksi.
    const afterScroll = selectAll();
    expect(afterScroll?.getAttribute('aria-label')).toBe('Pilih semua baris');
    expect(afterScroll?.checked).toBe(true);

    // Klik select-all setelah scroll tetap memakai state seleksi terkini.
    afterScroll?.click();
    expect(onSelectionChange).toHaveBeenLastCalledWith([]);

    renderer.dispose();
    grid.dispose();
    container.remove();
  });
});

import { describe, expect, it } from 'vitest';
import '../../../theme/src/tokens.css';
import '../../src/styles/grid.css';
import { normalizeColumnModel } from '../../src/model/columns.js';
import { createGridView } from '../../src/view/grid-view.js';
import { createRowRenderer } from '../../src/view/row-renderer.js';

interface Row {
  id: number;
  name: string;
  age: number;
  city: string;
}

const ROWS: Row[] = [
  { id: 1, name: 'Ani', age: 30, city: 'Jakarta' },
  { id: 2, name: 'Budi', age: 41, city: 'Bandung' },
];

function mount(
  columnsInput: Parameters<typeof normalizeColumnModel<Row>>[0],
  rtl = false,
) {
  const columns = normalizeColumnModel<Row>(columnsInput);
  const container = document.createElement('div');
  container.style.width = '320px';
  container.style.height = '240px';
  document.body.append(container);
  const grid = createGridView<Row>({
    container,
    columns,
    rowCount: ROWS.length,
    rowHeight: 40,
    rtl,
  });
  const renderer = createRowRenderer<Row>({
    gridElement: grid.element,
    viewportElement: grid.viewportElement,
    spacerElement: grid.spacerElement,
    rowsElement: grid.rowsElement,
    columns,
    rows: ROWS,
    keyOf: (row) => row.id,
    rtl,
  });
  return { container, grid, renderer, columns };
}

describe('band header', () => {
  it('merender band cell colspan dan baris leaf', () => {
    const { container, grid, renderer } = mount([
      {
        caption: 'Info',
        columns: [
          { dataField: 'name', caption: 'Nama', width: 140 },
          { dataField: 'age', caption: 'Usia', width: 100 },
        ],
      },
      {
        caption: 'Lokasi',
        columns: [{ dataField: 'city', caption: 'Kota', width: 140 }],
      },
    ]);

    const bands = [
      ...grid.headerElement.querySelectorAll<HTMLElement>(
        '.sui-grid__header-cell--band',
      ),
    ];
    expect(bands).toHaveLength(2);
    expect(bands[0]?.textContent).toBe('Info');
    expect(bands[0]?.getAttribute('aria-colspan')).toBe('2');
    expect(bands[1]?.getAttribute('aria-colspan')).toBe('1');
    expect(
      grid.headerElement.querySelectorAll(
        '[role="columnheader"]:not(.sui-grid__header-cell--band)',
      ),
    ).toHaveLength(3);

    renderer.dispose();
    grid.dispose();
    container.remove();
  });
});

describe('fixed columns', () => {
  it('kolom start sticky dan shadow muncul saat scroll', () => {
    const { container, grid, renderer } = mount([
      { dataField: 'id', caption: 'ID', width: 100, fixed: 'start' },
      { dataField: 'name', caption: 'Nama', width: 180 },
      { dataField: 'city', caption: 'Kota', width: 180 },
    ]);
    const header = grid.headerElement.querySelector<HTMLElement>(
      '[data-column-id="id"]',
    );
    expect(header?.style.position).toBe('sticky');
    expect(header?.style.insetInlineStart).toBe('0px');

    grid.viewportElement.scrollLeft = 120;
    grid.viewportElement.dispatchEvent(new Event('scroll'));

    const scrolledHeader = grid.headerElement.querySelector<HTMLElement>(
      '[data-column-id="id"]',
    );
    expect(
      scrolledHeader?.classList.contains('sui-grid__header-cell--shadow-start'),
    ).toBe(true);
    const rowCell = grid.rowsElement.querySelector<HTMLElement>(
      '[data-column-id="id"]',
    );
    expect(rowCell?.classList.contains('sui-grid__cell--shadow-start')).toBe(
      true,
    );

    renderer.dispose();
    grid.dispose();
    container.remove();
  });

  it('kolom fixed start tetap sejajar di RTL', () => {
    const { container, grid, renderer } = mount(
      [
        { dataField: 'id', caption: 'ID', width: 100, fixed: 'start' },
        { dataField: 'name', caption: 'Nama', width: 180 },
      ],
      true,
    );
    grid.viewportElement.scrollLeft = 80;
    grid.viewportElement.dispatchEvent(new Event('scroll'));
    const header = grid.headerElement.querySelector<HTMLElement>(
      '[data-column-id="id"]',
    );
    const cell = grid.rowsElement.querySelector<HTMLElement>(
      '[data-column-id="id"]',
    );
    expect(header?.style.position).toBe('sticky');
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
});

describe('fixed columns — latar opak (regresi)', () => {
  /** Kanal alpha dari `getComputedStyle().backgroundColor`. */
  function alphaOf(color: string): number {
    const match = /rgba?\(([^)]+)\)/.exec(color);
    if (!match?.[1]) return 1;
    const parts = match[1].split(',').map((part) => Number(part.trim()));
    return parts.length === 4 ? (parts[3] as number) : 1;
  }

  it('sel sticky menutup konten kolom lain yang lewat di belakangnya', () => {
    const { container, grid, renderer } = mount([
      { dataField: 'id', caption: 'ID', width: 100, fixed: 'start' },
      { dataField: 'name', caption: 'Nama', width: 220 },
      { dataField: 'city', caption: 'Kota', width: 220 },
    ]);

    grid.viewportElement.scrollLeft = 140;
    grid.viewportElement.dispatchEvent(new Event('scroll'));

    const bodyCells = [
      ...grid.rowsElement.querySelectorAll<HTMLElement>(
        '.sui-grid__cell--sticky-start',
      ),
    ];
    const headerCell = grid.headerElement.querySelector<HTMLElement>(
      '.sui-grid__header-cell--sticky-start',
    );

    expect(bodyCells).toHaveLength(2);
    expect(headerCell).not.toBeNull();

    // Sebelum perbaikan, `background: inherit` menghasilkan latar transparan
    // pada baris ganjil sehingga isi kolom non-fixed tampak menumpuk.
    for (const cell of [...bodyCells, headerCell as HTMLElement]) {
      const style = getComputedStyle(cell);
      expect(alphaOf(style.backgroundColor)).toBe(1);
      // Sticky harus menang tumpukan terhadap sel biasa.
      expect(style.zIndex).toBe('1');
    }

    // Latar sel mengikuti state barisnya: baris ganjil surface, baris genap
    // subtle — keduanya opak dan sama dengan latar baris.
    const rowBackgrounds = bodyCells.map((cell) => {
      const row = cell.closest<HTMLElement>('.sui-grid__row');
      expect(row).not.toBeNull();
      const rowColor = getComputedStyle(row as HTMLElement).backgroundColor;
      expect(getComputedStyle(cell).backgroundColor).toBe(rowColor);
      return rowColor;
    });
    expect(new Set(rowBackgrounds).size).toBe(2);

    renderer.dispose();
    grid.dispose();
    container.remove();
  });
});

describe('band header + kolom seleksi (regresi)', () => {
  it('band tetap tampil dan sejajar dengan kolom seleksi', () => {
    const container = document.createElement('div');
    container.style.width = '700px';
    container.style.height = '320px';
    document.body.append(container);

    const grid = createGridView<Row>({
      container,
      columns: normalizeColumnModel<Row>([
        {
          caption: 'Orang',
          columns: [
            { dataField: 'name', caption: 'Nama', width: 140 },
            { dataField: 'city', caption: 'Kota', width: 120 },
          ],
        },
      ]),
      rowCount: 1,
      selectionMode: 'multiple',
      rowKey: (row) => row.id,
      getVisibleKeys: () => [1],
    });

    const band = grid.headerElement.querySelector<HTMLElement>(
      '.sui-grid__header-cell--band',
    );
    const spacer = grid.headerElement.querySelector<HTMLElement>(
      '.sui-grid__header-cell--band-spacer',
    );
    const firstLeaf = grid.headerElement.querySelector<HTMLElement>(
      '[data-column-id="name"]',
    );

    // Sebelum perbaikan seluruh baris band hilang saat seleksi aktif.
    expect(band).not.toBeNull();
    expect(spacer).not.toBeNull();
    expect(band?.textContent).toBe('Orang');
    expect(band?.getAttribute('aria-colspan')).toBe('2');
    // Sel band mulai tepat di kolom pertama miliknya, bukan menimpa kolom seleksi.
    expect(Math.round(band?.getBoundingClientRect().left ?? -1)).toBe(
      Math.round(firstLeaf?.getBoundingClientRect().left ?? -2),
    );
    expect(
      Math.round(spacer?.getBoundingClientRect().width ?? 0),
    ).toBeGreaterThan(0);

    grid.dispose();
    container.remove();
  });
});

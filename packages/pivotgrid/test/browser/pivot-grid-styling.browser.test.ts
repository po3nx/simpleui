import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer (PV-010 3a).
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  type PivotHeaderCell,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutNode,
} from '../../src/model/layout.js';
import { SCROLLPORT_CLASS } from '../../src/view/pivot-grid-scroll.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

interface Sale {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
}

const SALE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const SALE_ROWS: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', quarter: 'Q1', amount: 10 },
  { region: 'A', city: 'X', year: '2024', quarter: 'Q2', amount: 20 },
  { region: 'A', city: 'Y', year: '2025', quarter: 'Q1', amount: 5 },
  { region: 'B', city: 'Z', year: '2024', quarter: 'Q1', amount: 40 },
  { region: null, city: null, year: '2025', quarter: 'Q2', amount: 1 },
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

interface ContainerSetup {
  readonly height?: string;
  readonly width?: string;
  readonly overflow?: string;
}

function mount(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  setup: ContainerSetup = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  if (setup.overflow !== undefined) container.style.overflow = setup.overflow;
  if (setup.height !== undefined) container.style.height = setup.height;
  if (setup.width !== undefined) container.style.width = setup.width;
  document.body.append(container);
  const view = createPivotGridView({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
});

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

async function settle(): Promise<void> {
  await nextFrame();
  await nextFrame();
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  const body = view.element.querySelector<HTMLElement>(
    '.sui-pivot__body[role="rowgroup"]',
  );
  return body === null ? [] : queryAll(body, '[role="row"]');
}

function cells(
  view: PivotGridView,
  part: 'header' | 'body',
  role: 'columnheader' | 'rowheader' | 'gridcell',
): HTMLElement[] {
  const group = view.element.querySelector<HTMLElement>(
    `.sui-pivot__${part}[role="rowgroup"]`,
  );
  return group === null ? [] : queryAll(group, `[role="${role}"]`);
}

function headerRows(view: PivotGridView): HTMLElement[] {
  const header = view.element.querySelector<HTMLElement>(
    '.sui-pivot__header[role="rowgroup"]',
  );
  return header === null ? [] : queryAll(header, '[role="row"]');
}

function attribute(element: Element, name: string): string | null {
  return element.getAttribute(name);
}

function layoutNodes(
  axis: PivotLayoutAxis,
  count: number,
  prefix: string,
): PivotLayoutNode[] {
  return Array.from({ length: count }, (_, index) => ({
    axis,
    kind: 'member' as const,
    fieldId: axis === 'row' ? 'row' : 'column',
    memberKey: `${prefix}${index}`,
    path: [`${prefix}${index}`],
    depth: 1,
    children: [],
  }));
}

function headerCells(
  axis: PivotLayoutAxis,
  nodes: readonly PivotLayoutNode[],
): PivotHeaderCell[] {
  return nodes.map((node) => ({
    kind: 'member',
    fieldId: node.fieldId,
    memberKey: node.memberKey,
    path: node.path,
    depth: 1,
    rowSpan: 1,
    colSpan: 1,
  }));
}

/**
 * Layout sintetis dengan jumlah level header kolom yang dapat diatur dan cube
 * kosong: cukup untuk menguji geometri window tanpa membangun sel cube.
 */
function syntheticGrid(
  rowCount: number,
  columnCount: number,
  columnLevels = 1,
): { layout: PivotLayout; cube: PivotCube } {
  const rows = layoutNodes('row', rowCount, 'R');
  const columns = layoutNodes('column', columnCount, 'C');
  const cube: PivotCube = {
    cells: new Map(),
    rowFields: [],
    columnFields: [],
    measures: [{ id: 'amount', caption: 'Nilai', area: 'data' }],
    rowMembers: new Map(),
    columnMembers: new Map(),
    grandTotal: { rowPath: [], columnPath: [], values: {}, count: 0 },
    getCell: () => undefined,
  };
  return {
    cube,
    layout: {
      rowFieldCount: 1,
      columnFieldCount: columnLevels,
      rowTree: rows,
      columnTree: columns,
      rows,
      columns,
      rowHeaders: {
        levelCount: 1,
        cells: [headerCells('row', rows)],
      },
      columnHeaders: {
        levelCount: columnLevels,
        cells: Array.from({ length: columnLevels }, () =>
          headerCells('column', columns),
        ),
      },
      showGrandTotals: { row: false, column: false },
      grandTotalsPosition: 'end',
      showSubtotals: false,
    },
  };
}

/** Mount grid sintetis dengan jumlah baris/kolom/level header tertentu. */
function mountSynthetic(
  columnLevels: number,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView; layout: PivotLayout } {
  const { layout, cube } = syntheticGrid(100, 6, columnLevels);
  const { container, view } = mount(cube, { layout, ...options });
  return { container, view, layout };
}

function styleOf(element: Element): CSSStyleDeclaration {
  return getComputedStyle(element);
}

describe('PivotGridView — stylesheet token tema (PV-010 3a)', () => {
  it('menerapkan padding, border, dan font dari token tema pada sel dan header', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });

    const gridcell = cells(view, 'body', 'gridcell')[0] as HTMLElement;
    const columnHeader = cells(
      view,
      'header',
      'columnheader',
    )[0] as HTMLElement;
    const rowHeader = cells(view, 'body', 'rowheader')[0] as HTMLElement;
    const cellStyle = styleOf(gridcell);
    const headerStyle = styleOf(columnHeader);
    const rowHeaderStyle = styleOf(rowHeader);
    const rootStyle = styleOf(view.element);

    // Padding sel berasal dari token density (comfortable: 10px 12px).
    expect(cellStyle.paddingBlockStart).toBe('10px');
    expect(cellStyle.paddingInlineStart).toBe('12px');
    // Border memakai token lebar border tema, bukan angka lokal stylesheet.
    expect(cellStyle.borderBlockEndWidth).toBe('1px');
    expect(cellStyle.borderBlockEndStyle).toBe('solid');
    expect(rootStyle.borderRadius).toBe('6px');
    expect(rootStyle.boxSizing).toBe('border-box');
    // Tipografi token: data 14px, header 13px semibold.
    expect(cellStyle.fontSize).toBe('14px');
    expect(headerStyle.fontSize).toBe('13px');
    expect(headerStyle.fontWeight).toBe('600');
    expect(rowHeaderStyle.fontSize).toBe('13px');
    // Latar tidak transparan: tema memberi warna permukaan.
    expect(cellStyle.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(headerStyle.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  });

  it('mengikuti token tema saat variabel diubah (tidak ada warna hardcode)', () => {
    const root = document.documentElement;
    const previous = new Map<string, string>();
    const overrides: Record<string, string> = {
      '--sui-color-bg-subtle': 'rgb(1, 2, 3)',
      '--sui-color-bg-surface': 'rgb(4, 5, 6)',
      '--sui-color-text-primary': 'rgb(7, 8, 9)',
    };
    for (const [name, value] of Object.entries(overrides)) {
      previous.set(name, root.style.getPropertyValue(name));
      root.style.setProperty(name, value);
    }
    try {
      const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
      const { view } = mount(cube, {
        layoutOptions: { showGrandTotals: false },
      });
      const gridcell = cells(view, 'body', 'gridcell')[0] as HTMLElement;
      const columnHeader = cells(
        view,
        'header',
        'columnheader',
      )[0] as HTMLElement;

      expect(styleOf(columnHeader).backgroundColor).toBe('rgb(1, 2, 3)');
      expect(styleOf(gridcell).backgroundColor).toBe('rgb(4, 5, 6)');
      expect(styleOf(gridcell).color).toBe('rgb(7, 8, 9)');
    } finally {
      for (const [name, value] of previous) {
        if (value === '') root.style.removeProperty(name);
        else root.style.setProperty(name, value);
      }
    }
  });

  it('mengikuti density kompak dari token tema', () => {
    const root = document.documentElement;
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      layoutOptions: { showGrandTotals: false },
    });
    const gridcell = cells(view, 'body', 'gridcell')[0] as HTMLElement;

    expect(styleOf(gridcell).paddingBlockStart).toBe('10px');
    root.dataset['density'] = 'compact';
    try {
      // Token density kompak: 4px 8px.
      expect(styleOf(gridcell).paddingBlockStart).toBe('4px');
      expect(styleOf(gridcell).paddingInlineStart).toBe('8px');
    } finally {
      delete root.dataset['density'];
    }
    expect(styleOf(gridcell).paddingBlockStart).toBe('10px');
  });

  it('memakai lebar kolom per sel dari columnWidths', () => {
    const { layout, cube } = syntheticGrid(10, 3);
    const { view } = mount(cube, {
      layout,
      columnWidths: [50, 70, 90],
      viewportHeight: 200,
    });

    const dataCells = cells(view, 'body', 'gridcell');
    const columnHeaders = cells(view, 'header', 'columnheader');
    expect(
      dataCells[0]?.style.getPropertyValue('--sui-pivot-column-width'),
    ).toBe('50px');
    expect(
      columnHeaders[1]?.style.getPropertyValue('--sui-pivot-column-width'),
    ).toBe('70px');
    expect(styleOf(dataCells[0] as HTMLElement).inlineSize).toBe('50px');
    expect(styleOf(columnHeaders[2] as HTMLElement).inlineSize).toBe('90px');
  });
});

describe('PivotGridView — scrollport renderer (PV-010 3a)', () => {
  const GRID = (): { layout: PivotLayout; cube: PivotCube } =>
    syntheticGrid(100, 50);

  it('membuat scrollport sendiri dengan overflow auto dan ukuran opsi', async () => {
    const { layout, cube } = GRID();
    const { container, view } = mount(cube, {
      layout,
      height: 240,
      width: 400,
      columnWidth: 120,
      rowHeight: 32,
    });
    const root = view.element;
    const rootStyle = styleOf(root);

    expect(root.classList.contains(SCROLLPORT_CLASS)).toBe(true);
    expect(rootStyle.overflowY).toBe('auto');
    expect(rootStyle.overflowX).toBe('auto');
    expect(root.style.height).toBe('240px');
    expect(root.style.width).toBe('400px');
    // Root adalah scrollport: konten (layer + spacer) lebih tinggi darinya.
    expect(root.clientHeight).toBeGreaterThan(0);
    expect(root.scrollHeight).toBeGreaterThan(root.clientHeight);
    expect(root.querySelector('.sui-pivot__spacer')).not.toBeNull();
    // Container pemanggil tidak ikut menjadi scroller (tidak ada dobel).
    expect(container.scrollHeight).toBe(container.clientHeight);

    root.scrollTop = 640;
    root.dispatchEvent(new Event('scroll'));
    await settle();
    expect(
      Number(view.element.getAttribute('data-pivot-row-start')),
    ).toBeGreaterThan(0);
  });

  it('menerima ukuran scrollport dari CSS variable tema', () => {
    const { layout, cube } = GRID();
    const { view } = mount(cube, { layout });
    const root = view.element;

    // Tanpa opsi height dan tanpa CSS variable, tidak ada tinggi terbatas.
    expect(view.element.querySelector('.sui-pivot__spacer')).toBeNull();
    root.style.setProperty('--sui-pivot-height', '200px');
    view.update();

    // CSS memakai variable itu sebagai block-size scrollport.
    expect(root.clientHeight).toBe(198);
    expect(Number(attribute(root, 'data-pivot-row-end'))).toBeLessThan(100);
  });

  it('update ekspansi pada scrollport managed auto merender semua baris', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, { expandAll: false });
    const collapsedRows = bodyRows(view).length;
    expect(view.element.querySelector('.sui-pivot__spacer')).toBeNull();

    view.update({ expandAll: true });

    expect(bodyRows(view).length).toBeGreaterThan(collapsedRows);
    expect(view.element.querySelector('.sui-pivot__spacer')).toBeNull();
    expect(
      queryAll(view.element, '[role="rowheader"]').map(
        (cell) => cell.textContent,
      ),
    ).toEqual(expect.arrayContaining(['X', 'Y', 'Z']));
  });

  it('tidak membuat scrollbar ganda bila container sudah punya overflow', async () => {
    const { layout, cube } = GRID();
    const { container, view } = mount(
      cube,
      {
        layout,
        viewportHeight: 240,
        viewportWidth: 400,
        columnWidth: 120,
        rowHeight: 32,
      },
      { overflow: 'auto', height: '240px', width: '400px' },
    );
    const root = view.element;

    // Container yang sudah scrollable tetap menjadi satu-satunya scroller.
    expect(root.classList.contains(SCROLLPORT_CLASS)).toBe(false);
    expect(styleOf(root).overflowY).toBe('visible');
    expect(root.style.height).toBe('');
    expect(container.scrollHeight).toBeGreaterThan(container.clientHeight);
    // Root tidak memiliki overflow internal: tinggi konten = tinggi klien.
    expect(root.scrollHeight).toBe(root.clientHeight);

    container.scrollTop = 640;
    container.dispatchEvent(new Event('scroll'));
    await settle();
    expect(attribute(root, 'data-pivot-row-start')).toBe('18');
  });

  it('opsi managedScroll memaksa salah satu mode scroll', () => {
    const { layout, cube } = GRID();
    const forcedManaged = mount(
      cube,
      {
        layout,
        managedScroll: true,
        height: 200,
        viewportWidth: 400,
        columnWidth: 120,
      },
      { overflow: 'auto', height: '240px', width: '400px' },
    );
    expect(
      forcedManaged.view.element.classList.contains(SCROLLPORT_CLASS),
    ).toBe(true);
    expect(styleOf(forcedManaged.view.element).overflowY).toBe('auto');

    const forcedContainer = mount(cube, {
      layout,
      managedScroll: false,
      height: 200,
      viewportHeight: 200,
      viewportWidth: 400,
      columnWidth: 120,
    });
    expect(
      forcedContainer.view.element.classList.contains(SCROLLPORT_CLASS),
    ).toBe(false);
    expect(styleOf(forcedContainer.view.element).overflowY).toBe('visible');
  });

  it('memindahkan listener ke container saat update beralih ke mode container', () => {
    const { layout, cube } = GRID();
    const { container, view } = mount(cube, {
      layout,
      managedScroll: true,
      height: 200,
      viewportHeight: 200,
      viewportWidth: 400,
      columnWidth: 120,
    });
    expect(view.element.classList.contains(SCROLLPORT_CLASS)).toBe(true);

    const addListener = vi.spyOn(container, 'addEventListener');
    view.update({ managedScroll: false });
    expect(view.element.classList.contains(SCROLLPORT_CLASS)).toBe(false);
    expect(styleOf(view.element).overflowY).toBe('visible');
    const scrollRegistrations = addListener.mock.calls.filter(
      (call) => call[0] === 'scroll',
    );
    expect(scrollRegistrations).toHaveLength(1);
  });
});

describe('PivotGridView — tinggi header dikurangkan dari window baris (PV-010 3a)', () => {
  function windowed(
    columnLevels: number,
    options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
  ): PivotGridView {
    const { view } = mountSynthetic(columnLevels, {
      viewportHeight: 320,
      viewportWidth: 600,
      rowHeight: 32,
      columnWidth: 120,
      headerRowHeight: 24,
      overscanRows: 0,
      overscanColumns: 0,
      ...options,
    });
    return view;
  }

  it('merender lebih sedikit baris saat band header lebih tinggi', () => {
    // Sebelum perbaikan, kedua layout merender baris yang sama karena tinggi
    // header tidak pernah dikurangkan: ceil(320 / 32) = 10 baris.
    const oneLevel = windowed(1);
    const threeLevels = windowed(3);

    // Sesudah perbaikan: body = 320 - (level x 24).
    // 1 level  -> ceil(296 / 32) = 10 baris.
    // 3 level  -> ceil(248 / 32) = 8 baris.
    expect(bodyRows(oneLevel)).toHaveLength(10);
    expect(bodyRows(threeLevels)).toHaveLength(8);
    expect(headerRows(threeLevels)).toHaveLength(3);
    expect(attribute(oneLevel.element, 'data-pivot-row-end')).toBe('10');
    expect(attribute(threeLevels.element, 'data-pivot-row-end')).toBe('8');
  });

  it('memakai opsi columnHeaderHeight sebagai tinggi band header', () => {
    // Opsi eksplisit 96 px menggantikan hitungan level x headerRowHeight.
    const view = windowed(3, { columnHeaderHeight: 96 });
    // ceil((320 - 96) / 32) = 7 baris.
    expect(bodyRows(view)).toHaveLength(7);
    expect(attribute(view.element, 'data-pivot-row-end')).toBe('7');
    expect(
      view.element.style.getPropertyValue('--sui-pivot-column-header-height'),
    ).toBe('96px');
  });

  it('mempertahankan indeks absolut saat scroll dengan header 3 level', () => {
    const view = windowed(3, { scrollTop: 640 });
    // Window [20, 28): 640/32 = 20, ceil((640 + 248) / 32) = 28.
    expect(attribute(view.element, 'data-pivot-row-start')).toBe('20');
    expect(attribute(view.element, 'data-pivot-row-end')).toBe('28');
    // aria-rowindex absolut: 3 baris header + 20 + 1 = 24.
    expect(bodyRows(view)[0]?.getAttribute('aria-rowindex')).toBe('24');
    expect(attribute(view.element, 'aria-rowcount')).toBe('103');
  });
});

describe('PivotGridView — regresi permukaan scroll (PV-010 3a)', () => {
  it('menjaga sticky, z-index, dan ukuran spacer pada mode managed', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { view } = mount(cube, {
      height: 100,
      width: 400,
      rowHeight: 32,
      columnWidth: 100,
    });
    const root = view.element;
    const header = root.querySelector<HTMLElement>(
      '.sui-pivot__header[role="rowgroup"]',
    ) as HTMLElement;
    const corner = root.querySelector<HTMLElement>(
      '[data-pivot-part="corner"]',
    ) as HTMLElement;
    const rowHeaders = cells(view, 'body', 'rowheader');
    const level0 = rowHeaders[0] as HTMLElement;
    const level1 = rowHeaders[1] as HTMLElement;
    const layer = root.querySelector<HTMLElement>(
      '.sui-pivot__viewport',
    ) as HTMLElement;
    const spacer = root.querySelector<HTMLElement>(
      '.sui-pivot__spacer',
    ) as HTMLElement;

    expect(styleOf(header).position).toBe('sticky');
    expect(styleOf(header).top).toBe('0px');
    expect(styleOf(corner).position).toBe('sticky');
    expect(styleOf(corner).zIndex).toBe('3');
    expect(styleOf(level0).position).toBe('sticky');
    expect(styleOf(level0).left).toBe('0px');
    expect(styleOf(level1).left).toBe('120px');
    expect(Number(styleOf(corner).zIndex)).toBeGreaterThan(
      Number(styleOf(header).zIndex),
    );
    // Layer viewport menutup sumbu yang di-window tanpa menambah scroll.
    expect(styleOf(layer).position).toBe('sticky');
    expect(styleOf(layer).overflowY).toBe('clip');
    expect(styleOf(layer).overflowX).toBe('clip');

    // Layer + spacer = tinggi konten sebenarnya. Band header kolom sticky
    // menempati tepi atas scrollport, jadi tinggi konten = tinggi data +
    // tinggi band header (tanpa itu baris terakhir tidak dapat digulir penuh).
    const totalHeight = Number(
      root.style.getPropertyValue('--sui-pivot-total-height').replace('px', ''),
    );
    const headerRowHeight = Number(
      root.style
        .getPropertyValue('--sui-pivot-header-row-height')
        .replace('px', ''),
    );
    const headerHeight =
      header.querySelectorAll('[role="row"]').length * headerRowHeight;
    const contentHeight = totalHeight + headerHeight;
    expect(Number(spacer.style.height.replace('px', ''))).toBe(
      contentHeight - root.clientHeight,
    );
    expect(root.scrollHeight).toBe(Math.max(contentHeight, root.clientHeight));
  });

  it('degradasi container belum terukur tetap merender penuh tanpa layer', () => {
    const { layout, cube } = syntheticGrid(100, 20);
    const container = document.createElement('div');
    const view = createPivotGridView({ container, cube, layout });
    mounted.push({ container, view });

    expect(bodyRows(view)).toHaveLength(100);
    expect(view.element.querySelector('.sui-pivot__viewport')).toBeNull();
    expect(view.element.querySelector('.sui-pivot__spacer')).toBeNull();
  });
});

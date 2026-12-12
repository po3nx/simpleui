import { describe, expect, it } from 'vitest';
import type { PivotField } from '../api/types.js';
import { buildPivotCube } from '../data/cube.js';
import {
  buildPivotLayout,
  type PivotLayout,
  type PivotLayoutAxis,
  type PivotLayoutNode,
} from './layout.js';
import {
  computePivotWindow,
  PivotViewportError,
  type PivotWindowOptions,
} from './viewport.js';

/** Patok opsi tanpa strategi lebar; tinggi baris default 20 px. */
const BASE_OPTIONS = {
  scrollTop: 0,
  scrollLeft: 0,
  viewportHeight: 0,
  viewportWidth: 0,
  rowHeight: 20,
} satisfies Omit<PivotWindowOptions, 'columnWidth' | 'columnWidths'>;

type WindowPatch = Partial<
  Omit<PivotWindowOptions, 'columnWidth' | 'columnWidths'>
>;

function constantWidth(patch: WindowPatch = {}): PivotWindowOptions {
  return { ...BASE_OPTIONS, ...patch, columnWidth: 100 };
}

function listWidths(
  columnWidths: readonly number[],
  patch: WindowPatch = {},
): PivotWindowOptions {
  return { ...BASE_OPTIONS, ...patch, columnWidths };
}

function memberNode(
  axis: PivotLayoutAxis,
  fieldId: string,
  memberKey: string,
): PivotLayoutNode {
  return {
    axis,
    kind: 'member',
    fieldId,
    memberKey,
    path: [memberKey],
    depth: 1,
    children: [],
  };
}

function axisNodes(axis: PivotLayoutAxis, count: number): PivotLayoutNode[] {
  const fieldId = axis === 'row' ? 'baris' : 'kolom';
  return Array.from({ length: count }, (_value, index) =>
    memberNode(axis, fieldId, `${axis}-${index}`),
  );
}

/** Layout sintetis: satu field per poros, tanpa header/subtotal/grand total. */
function layoutOf(rowCount: number, columnCount: number): PivotLayout {
  return {
    rowFieldCount: 1,
    columnFieldCount: 1,
    rowTree: [],
    columnTree: [],
    rows: axisNodes('row', rowCount),
    columns: axisNodes('column', columnCount),
    rowHeaders: { levelCount: 0, cells: [] },
    columnHeaders: { levelCount: 0, cells: [] },
    showGrandTotals: { row: false, column: false },
    grandTotalsPosition: 'end',
    showSubtotals: false,
  };
}

function keys(nodes: readonly PivotLayoutNode[]): string[] {
  return nodes.map((node) => node.memberKey);
}

describe('computePivotWindow — bentuk window', () => {
  it('layout kosong menghasilkan window kosong yang valid', () => {
    const layout = layoutOf(0, 0);
    const window = computePivotWindow(
      layout,
      listWidths([], { viewportHeight: 100, viewportWidth: 100 }),
    );

    expect(window).toEqual({
      rowStart: 0,
      rowEnd: 0,
      columnStart: 0,
      columnEnd: 0,
      rows: [],
      columns: [],
      rowOffset: 0,
      columnOffset: 0,
      totalHeight: 0,
      totalWidth: 0,
      rowCount: 0,
      columnCount: 0,
      scrollTop: 0,
      scrollLeft: 0,
      hasMoreRowsBefore: false,
      hasMoreRowsAfter: false,
      hasMoreColumnsBefore: false,
      hasMoreColumnsAfter: false,
    });
  });

  it('satu baris dan satu kolom menghasilkan tepat satu item', () => {
    const layout = layoutOf(1, 1);
    const window = computePivotWindow(
      layout,
      constantWidth({ viewportHeight: 100, viewportWidth: 100 }),
    );

    expect(window.rows).toHaveLength(1);
    expect(window.rows[0]).toBe(layout.rows[0]);
    expect(window.columns[0]).toBe(layout.columns[0]);
    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(1);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(1);
    expect(window.rowCount).toBe(1);
    expect(window.columnCount).toBe(1);
    expect(window.totalHeight).toBe(20);
    expect(window.totalWidth).toBe(100);
    expect(window.hasMoreRowsAfter).toBe(false);
    expect(window.hasMoreColumnsAfter).toBe(false);
  });

  it('menampilkan semua item saat viewport lebih besar dari konten', () => {
    const layout = layoutOf(10, 4);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 1000,
        viewportWidth: 1000,
        scrollTop: 500,
        scrollLeft: 500,
      }),
    );

    expect(window.rows).toHaveLength(10);
    expect(window.columns).toHaveLength(4);
    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(10);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(4);
    expect(window.rowOffset).toBe(0);
    expect(window.columnOffset).toBe(0);
    expect(window.scrollTop).toBe(0);
    expect(window.scrollLeft).toBe(0);
    expect(window.totalHeight).toBe(200);
    expect(window.totalWidth).toBe(400);
    expect(window.hasMoreRowsAfter).toBe(false);
    expect(window.hasMoreColumnsAfter).toBe(false);
  });
});

describe('computePivotWindow — posisi scroll', () => {
  it('scroll di awal mengambil item dari indeks 0 dengan overscan', () => {
    const layout = layoutOf(100, 100);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 100,
        overscanRows: 2,
        overscanColumns: 2,
      }),
    );

    // 5 baris terlihat + 2 overscan, 1 kolom terlihat + 2 overscan.
    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(7);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(3);
    expect(window.rows).toHaveLength(7);
    expect(window.columns).toHaveLength(3);
    expect(window.rowOffset).toBe(0);
    expect(window.columnOffset).toBe(0);
  });

  it('scroll di tengah memakai indeks absolut dan overscan default', () => {
    const layout = layoutOf(100, 100);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 500,
        scrollLeft: 500,
      }),
    );

    // Overscan default 2: baris 23..31, kolom 3..7.
    expect(window.rowStart).toBe(23);
    expect(window.rowEnd).toBe(32);
    expect(window.columnStart).toBe(3);
    expect(window.columnEnd).toBe(8);
    expect(window.rows).toHaveLength(9);
    expect(window.columns).toHaveLength(5);
    expect(window.rows[0]).toBe(layout.rows[23]);
    expect(window.columns[0]).toBe(layout.columns[3]);
    expect(window.rowOffset).toBe(460);
    expect(window.columnOffset).toBe(300);
    expect(window.hasMoreRowsBefore).toBe(true);
    expect(window.hasMoreRowsAfter).toBe(true);
  });

  it('scroll di akhir berhenti tepat di jumlah item', () => {
    const layout = layoutOf(10, 10);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 250,
        scrollTop: 9999,
        scrollLeft: 9999,
      }),
    );

    expect(window.scrollTop).toBe(100);
    expect(window.rowStart).toBe(3);
    expect(window.rowEnd).toBe(10);
    expect(window.rowOffset).toBe(60);
    expect(window.rows).toHaveLength(7);
    expect(window.hasMoreRowsAfter).toBe(false);
    expect(window.hasMoreRowsBefore).toBe(true);
    expect(window.scrollLeft).toBe(750);
    expect(window.columnStart).toBe(5);
    expect(window.columnEnd).toBe(10);
    expect(window.columnOffset).toBe(500);
    expect(window.hasMoreColumnsAfter).toBe(false);
    expect(window.hasMoreColumnsBefore).toBe(true);
  });

  it('columnScrollPadding menambah ruang scroll di akhir konten kolom', () => {
    const layout = layoutOf(10, 10);

    // Tanpa padding, scroll berlebih berhenti di total - viewport.
    const tanpaPadding = computePivotWindow(
      layout,
      constantWidth({ viewportWidth: 250, scrollLeft: 9999 }),
    );
    expect(tanpaPadding.scrollLeft).toBe(750);

    // Padding 120 px (band header baris sticky) memberi ruang 120 px lebih
    // jauh supaya kolom terakhir dapat digulir penuh ke dalam area data.
    const denganPadding = computePivotWindow(
      layout,
      constantWidth({
        viewportWidth: 250,
        scrollLeft: 9999,
        columnScrollPadding: 120,
      }),
    );
    expect(denganPadding.scrollLeft).toBe(870);
    expect(denganPadding.totalWidth).toBe(1000);
    expect(denganPadding.columnEnd).toBe(10);
  });

  it('scroll pecahan 37,5 px membulatkan tepi window dengan benar', () => {
    const layout = layoutOf(10, 10);
    const window = computePivotWindow(
      layout,
      constantWidth({
        rowHeight: 30,
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 37.5,
        scrollLeft: 37.5,
        overscanRows: 0,
        overscanColumns: 0,
      }),
    );

    // Baris 1 mulai 30 px, baris 5 mulai 120 px: baris 1..4 terlihat.
    expect(window.rowStart).toBe(1);
    expect(window.rowEnd).toBe(5);
    expect(window.rowOffset).toBe(30);
    // Kolom 0 masih terlihat sebagian sejak offset 0.
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(2);
    expect(window.columnOffset).toBe(0);
  });

  it('scroll negatif dijepit ke 0', () => {
    const layout = layoutOf(30, 30);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: -100,
        scrollLeft: -5,
      }),
    );

    expect(window.scrollTop).toBe(0);
    expect(window.scrollLeft).toBe(0);
    expect(window.rowStart).toBe(0);
    expect(window.columnStart).toBe(0);
    expect(window.rows[0]).toBe(layout.rows[0]);
    expect(window.columns[0]).toBe(layout.columns[0]);
  });

  it('indeks absolut tetap benar di beberapa posisi scroll', () => {
    const layout = layoutOf(60, 12);
    const scrollTops = [0, 137, 500, 1234];
    const scrollLefts = [0, 37.5, 450, 99999];

    for (const scrollTop of scrollTops) {
      for (const scrollLeft of scrollLefts) {
        const window = computePivotWindow(
          layout,
          constantWidth({
            viewportHeight: 80,
            viewportWidth: 220,
            scrollTop,
            scrollLeft,
          }),
        );

        expect(window.rows).toHaveLength(window.rowEnd - window.rowStart);
        expect(window.columns).toHaveLength(
          window.columnEnd - window.columnStart,
        );
        expect(window.rows[0]).toBe(layout.rows[window.rowStart]);
        expect(window.columns[0]).toBe(layout.columns[window.columnStart]);
        expect(window.rowOffset).toBe(window.rowStart * 20);
        expect(window.columnOffset).toBe(window.columnStart * 100);
        expect(window.rowStart).toBeGreaterThanOrEqual(0);
        expect(window.columnStart).toBeGreaterThanOrEqual(0);
        expect(window.rowEnd).toBeLessThanOrEqual(window.rowCount);
        expect(window.columnEnd).toBeLessThanOrEqual(window.columnCount);
        expect(window.totalHeight).toBe(window.rowCount * 20);
        expect(window.totalWidth).toBe(window.columnCount * 100);
      }
    }
  });
});

describe('computePivotWindow — rowHeight tidak membagi rata', () => {
  it('rowHeight 33 px tetap menghasilkan total dan offset yang konsisten', () => {
    const layout = layoutOf(7, 7);
    const start = computePivotWindow(
      layout,
      constantWidth({
        rowHeight: 33,
        viewportHeight: 100,
        viewportWidth: 100,
        overscanRows: 0,
        overscanColumns: 0,
      }),
    );

    expect(start.totalHeight).toBe(231);
    expect(start.rowStart).toBe(0);
    expect(start.rowEnd).toBe(4);
    expect(start.rowOffset).toBe(0);

    const middle = computePivotWindow(
      layout,
      constantWidth({
        rowHeight: 33,
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 100,
        overscanRows: 0,
        overscanColumns: 0,
      }),
    );

    expect(middle.rowStart).toBe(3);
    expect(middle.rowEnd).toBe(7);
    expect(middle.rowOffset).toBe(99);

    const fractional = computePivotWindow(
      layout,
      constantWidth({
        rowHeight: 33,
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 37.5,
        overscanRows: 0,
        overscanColumns: 4,
      }),
    );

    expect(fractional.rowStart).toBe(1);
    expect(fractional.rowOffset).toBe(33);
    expect(fractional.rowEnd).toBeLessThanOrEqual(fractional.rowCount);
  });
});

describe('computePivotWindow — columnWidths prefix sum', () => {
  it('lebar tidak seragam memakai prefix sum untuk offset dan rentang', () => {
    const layout = layoutOf(3, 4);
    const window = computePivotWindow(
      layout,
      listWidths([50, 80, 120, 60], {
        viewportWidth: 100,
        viewportHeight: 100,
        scrollLeft: 80,
        overscanColumns: 0,
      }),
    );

    expect(window.totalWidth).toBe(310);
    expect(window.columnStart).toBe(1);
    expect(window.columnEnd).toBe(3);
    expect(window.columnOffset).toBe(50);
    expect(keys(window.columns)).toEqual(['column-1', 'column-2']);
    expect(window.columns[0]).toBe(layout.columns[1]);
  });

  it('overscan kolom dijepit ke jumlah kolom pada columnWidths', () => {
    const layout = layoutOf(2, 4);
    const window = computePivotWindow(
      layout,
      listWidths([50, 80, 120, 60], {
        viewportWidth: 200,
        viewportHeight: 100,
        overscanColumns: 3,
      }),
    );

    // Kolom 0..2 terlihat; overscan 3 dijepit ke 1 kolom sisa.
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(4);
    expect(window.columns).toHaveLength(4);
    expect(window.columnOffset).toBe(0);
  });
});

describe('computePivotWindow — viewport dan overscan', () => {
  it('viewport 0 menghasilkan window kosong tanpa error', () => {
    const layout = layoutOf(10, 10);
    const window = computePivotWindow(
      layout,
      constantWidth({ viewportHeight: 0, viewportWidth: 0 }),
    );

    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(0);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(0);
    expect(window.rows).toEqual([]);
    expect(window.columns).toEqual([]);
    expect(window.totalHeight).toBe(200);
    expect(window.totalWidth).toBe(1000);
    expect(window.hasMoreRowsAfter).toBe(true);
    expect(window.hasMoreColumnsAfter).toBe(true);
  });

  it('viewport 0 tetap memposisikan window pada scroll yang dijepit', () => {
    const layout = layoutOf(10, 10);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 0,
        viewportWidth: 0,
        scrollTop: 100,
        scrollLeft: 450,
      }),
    );

    expect(window.rowStart).toBe(5);
    expect(window.rowEnd).toBe(5);
    expect(window.columnStart).toBe(4);
    expect(window.columnEnd).toBe(4);
    expect(window.hasMoreRowsBefore).toBe(true);
    expect(window.hasMoreRowsAfter).toBe(true);
  });

  it('viewport negatif diperlakukan seperti 0', () => {
    const layout = layoutOf(5, 5);
    const window = computePivotWindow(
      layout,
      constantWidth({ viewportHeight: -100, viewportWidth: -40 }),
    );

    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(0);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(0);
  });

  it('overscan negatif dijepit ke 0', () => {
    const layout = layoutOf(100, 100);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 500,
        scrollLeft: 500,
        overscanRows: -3,
        overscanColumns: -3,
      }),
    );

    expect(window.rowStart).toBe(25);
    expect(window.rowEnd).toBe(30);
    expect(window.columnStart).toBe(5);
    expect(window.columnEnd).toBe(6);
  });

  it('overscan besar dijepit ke batas jumlah item', () => {
    const layout = layoutOf(5, 3);
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 100,
        viewportWidth: 100,
        scrollTop: 40,
        scrollLeft: 100,
        overscanRows: 999,
        overscanColumns: 999,
      }),
    );

    expect(window.rowStart).toBe(0);
    expect(window.rowEnd).toBe(5);
    expect(window.rows).toHaveLength(5);
    expect(window.columnStart).toBe(0);
    expect(window.columnEnd).toBe(3);
    expect(window.columns).toHaveLength(3);
  });
});

describe('computePivotWindow — validasi opsi', () => {
  it('menolak rowHeight 0, negatif, dan NaN', () => {
    const layout = layoutOf(1, 1);
    for (const rowHeight of [0, -5, Number.NaN]) {
      expect(() =>
        computePivotWindow(layout, constantWidth({ rowHeight })),
      ).toThrow(PivotViewportError);
    }
  });

  it('menolak opsi saat columnWidth dan columnWidths diberikan bersamaan', () => {
    const layout = layoutOf(2, 2);
    const options = { ...constantWidth(), columnWidths: [100, 100] };

    expect(() => computePivotWindow(layout, options)).toThrow(
      PivotViewportError,
    );
  });

  it('menolak opsi tanpa columnWidth maupun columnWidths', () => {
    const layout = layoutOf(2, 2);

    expect(() => computePivotWindow(layout, { ...BASE_OPTIONS })).toThrow(
      PivotViewportError,
    );
  });

  it('menolak columnWidths yang panjangnya tidak sama dengan jumlah kolom', () => {
    const layout = layoutOf(2, 3);

    expect(() =>
      computePivotWindow(
        layout,
        listWidths([100, 100], {
          viewportHeight: 100,
          viewportWidth: 100,
        }),
      ),
    ).toThrow(PivotViewportError);
  });

  it('menolak lebar kolom tidak valid', () => {
    const layout = layoutOf(1, 2);
    const invalidWidths = [0, -10, Number.NaN, Number.POSITIVE_INFINITY];

    for (const columnWidth of invalidWidths) {
      expect(() =>
        computePivotWindow(layout, { ...constantWidth(), columnWidth }),
      ).toThrow(PivotViewportError);
    }
    for (const badWidth of [0, -10, Number.NaN]) {
      expect(() =>
        computePivotWindow(layout, listWidths([100, badWidth])),
      ).toThrow(PivotViewportError);
    }
  });

  it('menolak scroll, viewport, dan overscan non-finite', () => {
    const layout = layoutOf(2, 2);
    const patches: WindowPatch[] = [
      { scrollTop: Number.NaN },
      { scrollLeft: Number.POSITIVE_INFINITY },
      { viewportHeight: Number.NaN },
      { viewportWidth: Number.NEGATIVE_INFINITY },
      { overscanRows: Number.NaN },
      { overscanColumns: Number.POSITIVE_INFINITY },
    ];

    for (const patch of patches) {
      expect(() => computePivotWindow(layout, constantWidth(patch))).toThrow(
        PivotViewportError,
      );
    }
  });

  it('pesan kesalahan menyebut nama opsi yang salah', () => {
    const layout = layoutOf(1, 1);

    expect(() =>
      computePivotWindow(layout, constantWidth({ rowHeight: 0 })),
    ).toThrow(/rowHeight/);
    expect(() => computePivotWindow(layout, listWidths([0]))).toThrow(
      /columnWidths\[0\]/,
    );
    expect(() => computePivotWindow(layout, { ...BASE_OPTIONS })).toThrow(
      /columnWidth/,
    );
  });
});

describe('computePivotWindow — input tidak dimutasi', () => {
  it('tidak mengubah layout, node, maupun opsi', () => {
    const layout = layoutOf(50, 8);
    const snapshot = JSON.stringify(layout);
    const widths = Object.freeze([40, 60, 80, 100, 120, 140, 160, 180]);
    const options = Object.freeze(
      listWidths(widths, {
        viewportHeight: 100,
        viewportWidth: 300,
        scrollTop: 137,
        scrollLeft: 250,
      }),
    );

    for (const node of [...layout.rows, ...layout.columns]) Object.freeze(node);
    Object.freeze(layout.rows);
    Object.freeze(layout.columns);
    Object.freeze(layout);

    const window = computePivotWindow(layout, options);

    expect(JSON.stringify(layout)).toBe(snapshot);
    expect(widths).toEqual([40, 60, 80, 100, 120, 140, 160, 180]);
    expect(window.rows).not.toBe(layout.rows);
    expect(window.columns).not.toBe(layout.columns);
    expect(window.rows[0]).toBe(layout.rows[window.rowStart]);
  });
});

interface Sale {
  readonly region: string | null;
  readonly year: string | null;
  readonly amount: number;
}

const SALE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const SALES: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 10 },
  { region: 'B', year: '2025', amount: 20 },
  { region: 'C', year: '2024', amount: 30 },
];

describe('computePivotWindow — integrasi buildPivotLayout', () => {
  it('mengiris layout cube nyata tanpa menyalin node', () => {
    const layout = buildPivotLayout(buildPivotCube(SALES, SALE_FIELDS));
    const window = computePivotWindow(
      layout,
      constantWidth({
        viewportHeight: 40,
        viewportWidth: 100,
        scrollTop: 20,
        scrollLeft: 100,
        overscanRows: 0,
        overscanColumns: 0,
      }),
    );

    expect(window.rowCount).toBe(layout.rows.length);
    expect(window.columnCount).toBe(layout.columns.length);
    expect(window.rowCount).toBe(4);
    expect(window.columnCount).toBe(3);
    expect(window.rowStart).toBe(1);
    expect(window.rowEnd).toBe(3);
    expect(keys(window.rows)).toEqual(['B', 'C']);
    expect(window.rows[0]).toBe(layout.rows[1]);
    expect(window.rows[1]).toBe(layout.rows[2]);
    expect(window.totalHeight).toBe(80);
    expect(window.totalWidth).toBe(300);
    expect(window.columnStart).toBe(1);
    expect(window.columnEnd).toBe(2);
    expect(keys(window.columns)).toEqual(['2025']);
    expect(window.columns[0]).toBe(layout.columns[1]);
    expect(window.columnOffset).toBe(100);
  });

  it('layout kosong dari cube tanpa data menghasilkan window kosong', () => {
    const cube = buildPivotCube<Sale>([], SALE_FIELDS);
    const layout = buildPivotLayout(cube, { showGrandTotals: false });
    const window = computePivotWindow(
      layout,
      listWidths([], { viewportHeight: 200, viewportWidth: 200 }),
    );

    expect(layout.rows).toHaveLength(0);
    expect(layout.columns).toHaveLength(0);
    expect(window.rowCount).toBe(0);
    expect(window.columnCount).toBe(0);
    expect(window.rows).toEqual([]);
    expect(window.columns).toEqual([]);
    expect(window.totalHeight).toBe(0);
    expect(window.totalWidth).toBe(0);
    expect(window.hasMoreRowsAfter).toBe(false);
    expect(window.hasMoreColumnsAfter).toBe(false);
  });
});

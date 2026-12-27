import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

import type { TemplateRenderer } from '@simpleuijs/core';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField, PivotFormat } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser integrasi formatter nilai + opsi `locale` PivotGrid (PV-015
 * bagian 2).
 *
 * Fokus:
 * - field measure dengan `format` (number/decimal/currency/percent/date) dan
 *   `locale` opsi menghasilkan teks sel terformat;
 * - `null`/nilai invalid/tanpa format mempertahankan kebijakan aman;
 * - total/subtotal/grand total memakai format measure yang sama, header total
 *   tidak berubah;
 * - template menerima nilai mentah, fallback error memakai teks terformat;
 * - perubahan `locale`/`fields` memicu render ulang dan memperbarui `lang`;
 * - axe 0 critical/serious.
 */

interface Sale {
  readonly region: string;
  readonly city?: string;
  readonly year: string;
  readonly quarter?: string;
  readonly amount: number;
}

const SIMPLE_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const TOTAL_FIELDS: readonly PivotField<Sale>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  {
    id: 'amount',
    dataField: 'amount',
    caption: 'Nilai',
    area: 'data',
    format: { type: 'number', precision: 2 },
  },
];

const SINGLE_ROWS: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 1234.5 },
];

const TEN_ROWS: readonly Sale[] = [{ region: 'A', year: '2024', amount: 10 }];

const TOTAL_ROWS: readonly Sale[] = [
  { region: 'A', city: 'X', year: '2024', quarter: 'Q1', amount: 10 },
  { region: 'A', city: 'X', year: '2024', quarter: 'Q2', amount: 5 },
  { region: 'A', city: 'Y', year: '2025', quarter: 'Q1', amount: 20 },
  { region: 'B', city: 'Z', year: '2024', quarter: 'Q1', amount: 30 },
];

const DATE_ROWS: readonly Sale[] = [
  { region: 'A', year: '2024', amount: 1 },
  { region: 'B', year: '2024', amount: 2 },
  { region: 'C', year: '2024', amount: 3 },
];

function fieldsWithFormat(
  format: PivotFormat | undefined,
): readonly PivotField<Sale>[] {
  return [
    { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
    { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
    {
      id: 'amount',
      dataField: 'amount',
      caption: 'Nilai',
      area: 'data',
      ...(format === undefined ? {} : { format }),
    },
  ];
}

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView<Sale>;
}[] = [];

function makeContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

function mountData(
  rows: readonly Sale[],
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = makeContainer();
  const view = createPivotGridView<Sale>({
    container,
    data: rows,
    fields: SIMPLE_FIELDS,
    showGrandTotals: 'none',
    showSubtotals: false,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function mountCube(
  cube: PivotCube<Sale>,
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = makeContainer();
  const view = createPivotGridView<Sale>({
    container,
    cube,
    showGrandTotals: 'none',
    showSubtotals: false,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

/** Cube dengan nilai measure bebas (mis. Date/ISO/invalid) tetapi layout asli. */
function cubeWithRawValues(
  rows: readonly Sale[],
  format: PivotFormat,
  rawValue: (rowKey: string) => unknown,
): PivotCube<Sale> {
  const base = buildPivotCube(rows, fieldsWithFormat(format));
  return {
    ...base,
    getCell(rowPath, columnPath) {
      const cell = base.getCell(rowPath, columnPath);
      if (cell === undefined) return undefined;
      return {
        ...cell,
        values: {
          ...cell.values,
          amount: rawValue(rowPath[0] ?? '') as number | null,
        },
      };
    },
  };
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function dataCells(view: PivotGridView<Sale>): HTMLElement[] {
  return queryAll(view.element, '[role="gridcell"]');
}

function texts(elements: readonly HTMLElement[]): string[] {
  return elements.map((element) => element.textContent ?? '');
}

afterEach(() => {
  for (const { container, view } of mounted.splice(0)) {
    view.destroy();
    container.remove();
  }
});

describe('PivotGrid — format nilai sel (PV-015 bagian 2)', () => {
  it('memformat number dengan precision, grouping, dan locale default en', () => {
    const { view } = mountData(SINGLE_ROWS, {
      fields: fieldsWithFormat({ type: 'number', precision: 2 }),
    });
    expect(texts(dataCells(view))).toEqual(['1,234.50']);

    view.option('fields', fieldsWithFormat({ type: 'number', precision: 0 }));
    expect(texts(dataCells(view))).toEqual(['1,235']);

    view.option('fields', fieldsWithFormat({ type: 'decimal', precision: 1 }));
    expect(texts(dataCells(view))).toEqual(['1,234.5']);
  });

  it('memformat currency default USD dan currency lain', () => {
    const { view } = mountData(SINGLE_ROWS, {
      fields: fieldsWithFormat({ type: 'currency' }),
    });
    expect(texts(dataCells(view))).toEqual(['$1,234.50']);

    view.option(
      'fields',
      fieldsWithFormat({ type: 'currency', currency: 'EUR' }),
    );
    expect(texts(dataCells(view))).toEqual(['€1,234.50']);
  });

  it('memformat percent dengan semantik Intl (0.25 → 25%)', () => {
    const { view } = mountData([{ region: 'A', year: '2024', amount: 0.25 }], {
      fields: fieldsWithFormat({ type: 'percent' }),
    });
    expect(texts(dataCells(view))).toEqual(['25%']);
  });

  it('memformat date dari Date dan string ISO dengan dateStyle', () => {
    const raw = (rowKey: string): unknown =>
      rowKey === 'A' ? new Date('2024-03-15T12:00:00Z') : '2024-12-31';

    const medium = mountCube(
      cubeWithRawValues(DATE_ROWS, { type: 'date' }, raw),
    );
    expect(texts(dataCells(medium.view))).toEqual([
      'Mar 15, 2024',
      'Dec 31, 2024',
      'Dec 31, 2024',
    ]);

    const short = mountCube(
      cubeWithRawValues(DATE_ROWS, { type: 'date', dateStyle: 'short' }, raw),
    );
    expect(texts(dataCells(short.view))).toEqual([
      '3/15/24',
      '12/31/24',
      '12/31/24',
    ]);

    const long = mountCube(
      cubeWithRawValues(DATE_ROWS, { type: 'date', dateStyle: 'long' }, raw),
    );
    expect(texts(dataCells(long.view))).toEqual([
      'March 15, 2024',
      'December 31, 2024',
      'December 31, 2024',
    ]);
  });

  it('menampilkan teks kosong untuk null dan teks mentah untuk nilai invalid', () => {
    const sparse = mountData(
      [
        { region: 'A', year: '2024', amount: 10 },
        { region: 'B', year: '2025', amount: 20 },
      ],
      { fields: fieldsWithFormat({ type: 'number', precision: 2 }) },
    );
    expect(texts(dataCells(sparse.view))).toEqual(['10.00', '', '', '20.00']);

    const invalid = mountCube(
      cubeWithRawValues(DATE_ROWS, { type: 'date' }, (rowKey) =>
        rowKey === 'A' ? null : rowKey === 'B' ? 'bukan-tanggal' : 123,
      ),
    );
    expect(() => texts(dataCells(invalid.view))).not.toThrow();
    expect(texts(dataCells(invalid.view))).toEqual([
      '',
      'bukan-tanggal',
      '123',
    ]);
  });

  it('tanpa format mempertahankan perilaku lama String(value)', () => {
    const rows: readonly Sale[] = [
      { region: 'A', year: '2024', amount: 12.5 },
      { region: 'B', year: '2024', amount: -3 },
      { region: 'C', year: '2024', amount: 0 },
    ];
    const { view } = mountData(rows, { fields: SIMPLE_FIELDS });
    expect(texts(dataCells(view))).toEqual(['12.5', '-3', '0']);

    // Format tanpa `type` juga bukan format efektif: teks tetap mentah.
    view.option('fields', fieldsWithFormat({ precision: 2 }));
    expect(texts(dataCells(view))).toEqual(['12.5', '-3', '0']);
  });

  it('memformat sel total, subtotal, dan grand total dengan format measure', () => {
    const { view } = mountData(TOTAL_ROWS, {
      fields: TOTAL_FIELDS,
      showGrandTotals: 'both',
      showSubtotals: true,
    });

    const nonEmpty = texts(dataCells(view)).filter((text) => text !== '');
    expect(nonEmpty.length).toBeGreaterThan(0);
    for (const text of nonEmpty) {
      expect(text).toMatch(/^\d{1,3}(,\d{3})*\.\d{2}$/);
    }

    const grandTotal = view.element.querySelector<HTMLElement>(
      '[role="gridcell"][data-row-kind="grand-total"][data-column-kind="grand-total"]',
    );
    expect(grandTotal?.textContent).toBe('65.00');

    const rowSubtotals = queryAll(
      view.element,
      '[role="gridcell"][data-row-kind="subtotal"][data-column-kind="grand-total"]',
    );
    expect(texts(rowSubtotals)).toEqual(
      expect.arrayContaining(['35.00', '30.00']),
    );

    const columnSubtotals = queryAll(
      view.element,
      '[role="gridcell"][data-row-kind="grand-total"][data-column-kind="subtotal"]',
    );
    expect(texts(columnSubtotals)).toEqual(
      expect.arrayContaining(['45.00', '20.00']),
    );

    // Label header grand total tidak ikut diformat.
    const grandHeaders = queryAll(
      view.element,
      '[data-pivot-kind="grand-total"]',
    );
    expect(grandHeaders.length).toBeGreaterThan(0);
    for (const header of grandHeaders) {
      expect(header.textContent).toBe('Grand total');
    }
  });

  it('template menerima nilai mentah meski fallback teks terformat', () => {
    const seen: unknown[] = [];
    const prepared: unknown[] = [];
    const template: TemplateRenderer = (container, context) => {
      seen.push(context.value);
      container.textContent = `tpl:${typeof context.value}`;
      return {
        update: (next) => {
          seen.push(next.value);
          container.textContent = `upd:${typeof next.value}`;
        },
        dispose: () => undefined,
      };
    };
    const { view } = mountData(TEN_ROWS, {
      fields: fieldsWithFormat({ type: 'currency', precision: 2 }),
      cellTemplate: template,
      onCellPrepared: (event) => {
        prepared.push(event.value);
      },
    });

    expect(texts(dataCells(view))).toEqual(['tpl:number']);
    expect(seen).toEqual([10]);
    expect(prepared).toEqual([10]);
  });

  it('fallback template error memakai teks terformat (mount dan update)', () => {
    const failing: TemplateRenderer = () => {
      throw new Error('mount gagal');
    };
    const mountFailure = mountData(TEN_ROWS, {
      fields: fieldsWithFormat({ type: 'currency', precision: 2 }),
      cellTemplate: failing,
    });
    expect(texts(dataCells(mountFailure.view))).toEqual(['$10.00']);

    let failUpdate = false;
    const updateTemplate: TemplateRenderer = (container, context) => {
      container.textContent = `ok:${String(context.value)}`;
      return {
        update: (next) => {
          if (failUpdate) throw new Error('update gagal');
          container.textContent = `ok:${String(next.value)}`;
        },
        dispose: () => undefined,
      };
    };
    const updateFailure = mountData(TEN_ROWS, {
      fields: fieldsWithFormat({ type: 'currency', precision: 2 }),
      cellTemplate: updateTemplate,
    });
    expect(texts(dataCells(updateFailure.view))).toEqual(['ok:10']);

    failUpdate = true;
    updateFailure.view.option('locale', 'id-ID');
    expect(texts(dataCells(updateFailure.view))).toEqual(['US$10,00']);
  });

  it('opsi locale mengubah format, memasang lang, dan memicu render ulang', () => {
    const { view } = mountData(SINGLE_ROWS, {
      fields: fieldsWithFormat({ type: 'number', precision: 2 }),
    });
    expect(texts(dataCells(view))).toEqual(['1,234.50']);
    expect(view.element.getAttribute('lang')).toBeNull();
    const first = dataCells(view)[0];

    view.option('locale', 'id-ID');
    expect(view.option('locale')).toBe('id-ID');
    expect(view.element.getAttribute('lang')).toBe('id-ID');
    expect(texts(dataCells(view))).toEqual(['1.234,50']);
    expect(dataCells(view)[0]).not.toBe(first);

    view.option('locale', 'en-US');
    expect(view.option('locale')).toBe('en-US');
    expect(view.element.getAttribute('lang')).toBe('en-US');
    expect(texts(dataCells(view))).toEqual(['1,234.50']);

    view.update({ locale: 'id-ID' });
    expect(view.option('locale')).toBe('id-ID');
    expect(view.element.getAttribute('lang')).toBe('id-ID');
    expect(texts(dataCells(view))).toEqual(['1.234,50']);

    // Locale invalid → teks + `lang` deterministik `en`.
    view.option('locale', 'bukan-locale!');
    expect(view.element.getAttribute('lang')).toBe('en');
    expect(texts(dataCells(view))).toEqual(['1,234.50']);

    // Tanpa opsi locale → tidak ada `lang`, teks default `en`.
    view.option('locale', undefined);
    expect(view.option('locale')).toBeUndefined();
    expect(view.element.getAttribute('lang')).toBeNull();
    expect(texts(dataCells(view))).toEqual(['1,234.50']);
  });

  it('perubahan fields (format) memperbarui teks lewat option/update/state', () => {
    const { view } = mountData(SINGLE_ROWS, {
      fields: fieldsWithFormat({ type: 'number', precision: 2 }),
    });
    expect(texts(dataCells(view))).toEqual(['1,234.50']);

    view.option('fields', fieldsWithFormat({ type: 'number', precision: 0 }));
    expect(texts(dataCells(view))).toEqual(['1,235']);

    view.update({
      fields: fieldsWithFormat({ type: 'currency', precision: 2 }),
    });
    expect(texts(dataCells(view))).toEqual(['$1,234.50']);

    const state = view.getState();
    const beforeState = dataCells(view)[0];
    view.state({
      ...state,
      expandedRows: [],
      expandedColumns: [],
    });
    expect(dataCells(view)[0]).not.toBe(beforeState);
    expect(texts(dataCells(view))).toEqual(['$1,234.50']);

    view.option('fields', SIMPLE_FIELDS);
    expect(texts(dataCells(view))).toEqual(['1234.5']);
  });

  it('tidak ada pelanggaran axe critical/serious pada grid terformat', async () => {
    const { container, view } = mountData(TOTAL_ROWS, {
      fields: TOTAL_FIELDS,
      locale: 'id-ID',
      showGrandTotals: 'both',
      showSubtotals: true,
    });
    expect(view.element.getAttribute('lang')).toBe('id-ID');

    const results = await axe.run(container, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
    });
    const serious = results.violations
      .filter(
        (violation) =>
          violation.impact === 'critical' || violation.impact === 'serious',
      )
      .map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target),
      }));
    expect(serious).toEqual([]);
  });
});

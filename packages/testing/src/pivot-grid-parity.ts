/* eslint-disable max-lines -- registry 41 skenario parity PivotGrid; urutan skenario sengaja satu berkas. */
import type {
  TemplateContext,
  TemplateHandle,
  TemplateRenderer,
} from '@simpleuijs/core';
import type {
  PivotCellClickEvent,
  PivotCellTemplateContext,
  PivotExpandEvent,
  PivotField,
  PivotGridApi,
  PivotGridOptions,
  PivotStateChangedEvent,
} from '@simpleuijs/pivotgrid';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * Parity harness PivotGrid (PV-024 bagian 1): skenario publik yang sama
 * dijalankan untuk setiap adapter framework.
 *
 * Kontrak adapter (lihat `PivotGridHarness`):
 * - `mount(options)` memasang adapter dengan opsi publik lengkap,
 * - `update(options)` mengganti seluruh opsi publik tanpa re-mount,
 * - `destroy()` melepas adapter dan seluruh DOM-nya (boleh async),
 * - `api` opsional: `PivotGridApi` milik grid aktif. Adapter React/Vue belum
 *   mengekspos API imperatif melalui ref/instance, jadi wrapper test-nya
 *   menangkap instance yang dibuat adapter lewat mock test-only pada
 *   `createPivotGrid`; adapter vanilla mengembalikan `api` langsung. Skenario
 *   state (21–23) memakai `api` bila tersedia.
 *
 * Fixture sengaja kecil dan deterministik (urutan sisip member bukan urutan
 * alfabet) supaya skenario sort/filter/blank benar-benar membedakan perilaku.
 */

export interface PivotParityRow {
  readonly region: string;
  readonly city: string;
  readonly year: string;
  readonly quarter: string;
  readonly amount: number;
  readonly note: string;
}

export type PivotGridParityOptions = PivotGridOptions<PivotParityRow>;

export interface PivotGridHarness {
  readonly container: HTMLElement;
  /** Root grid saat ini; container sebelum mount. */
  readonly element: HTMLElement;
  /** API grid aktif bila adapter menyediakannya. */
  readonly api?: PivotGridApi<PivotParityRow> | undefined;
  mount(options: PivotGridParityOptions): void | Promise<void>;
  update(options: PivotGridParityOptions): void | Promise<void>;
  destroy(): void | Promise<void>;
}

export type PivotGridHarnessFactory = (
  container: HTMLElement,
) => PivotGridHarness;

/** Field dasar: hierarki baris + kolom, satu measure, satu field tersembunyi. */
export const PIVOT_PARITY_FIELDS: readonly PivotField<PivotParityRow>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  { id: 'note', dataField: 'note', caption: 'Catatan', area: 'hidden' },
];

/**
 * Data dasar. Urutan sisip region B,A,C dan tahun 2025,2024 berbeda dari
 * urutan alfabet; sel sparse (mis. B/Z × 2025/Q1) dan city blank (B/''),
 * serta nilai markah pada `note`, tersedia untuk skenario terkait.
 */
export const PIVOT_PARITY_ROWS: readonly PivotParityRow[] = [
  {
    region: 'B',
    city: 'Z',
    year: '2025',
    quarter: 'Q2',
    amount: 40,
    note: 'b-z',
  },
  {
    region: 'B',
    city: '',
    year: '2024',
    quarter: 'Q1',
    amount: 7,
    note: 'b-blank',
  },
  {
    region: 'A',
    city: 'Y',
    year: '2025',
    quarter: 'Q1',
    amount: 20,
    note: 'a-y',
  },
  {
    region: 'A',
    city: 'X',
    year: '2024',
    quarter: 'Q1',
    amount: 10,
    note: 'a-x-1',
  },
  {
    region: 'A',
    city: 'X',
    year: '2024',
    quarter: 'Q2',
    amount: 5,
    note: 'a-x-2',
  },
  {
    region: 'C',
    city: 'W',
    year: '2024',
    quarter: 'Q1',
    amount: 15,
    note: 'c-w',
  },
];

/** Field minimal untuk skenario windowing (satu poros baris + satu kolom). */
export const PIVOT_PARITY_WINDOW_FIELDS: readonly PivotField<PivotParityRow>[] =
  [
    { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
    { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
    { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
  ];

/** Baris deterministik untuk skenario windowing (200 region unik). */
export function createPivotParityWindowRows(count = 200): PivotParityRow[] {
  return Array.from({ length: count }, (_, index) => ({
    region: `R${String(index).padStart(3, '0')}`,
    city: '',
    year: '2024',
    quarter: 'Q1',
    amount: index + 1,
    note: '',
  }));
}

const PIVOT_PARITY_MARKUP = '<img src=x onerror="window.__pivotParityXss=1">';
const PIVOT_PARITY_NOTE_MARKUP = '<b data-pivot-xss="1">Tebal</b>';

/** Baris berisi markah HTML pada member baris dan data sumber. */
export const PIVOT_PARITY_MARKUP_ROWS: readonly PivotParityRow[] = [
  {
    region: PIVOT_PARITY_MARKUP,
    city: '<b>Kota</b>',
    year: '2024',
    quarter: 'Q1',
    amount: 5,
    note: PIVOT_PARITY_NOTE_MARKUP,
  },
];

/** Opsi dasar fixture dengan override dangkal. */
export function pivotParityOptions(
  overrides: Partial<PivotGridParityOptions> = {},
): PivotGridParityOptions {
  return {
    dataSource: PIVOT_PARITY_ROWS,
    fields: PIVOT_PARITY_FIELDS,
    ...overrides,
  };
}

/** Salin field dasar lalu terapkan perubahan per id field. */
export function pivotParityFields(
  patch: Readonly<Record<string, Partial<PivotField<PivotParityRow>>>>,
): readonly PivotField<PivotParityRow>[] {
  return PIVOT_PARITY_FIELDS.map((field) => {
    const changes = patch[field.id];
    return changes === undefined ? field : { ...field, ...changes };
  });
}

interface TemplateCall {
  readonly container: HTMLElement;
  readonly context: PivotCellTemplateContext<PivotParityRow>;
}

interface RecordingTemplate {
  readonly template: TemplateRenderer;
  readonly mounts: TemplateCall[];
  readonly updates: TemplateCall[];
  readonly disposes: HTMLElement[];
}

function asCellContext(
  context: TemplateContext<unknown>,
): PivotCellTemplateContext<PivotParityRow> {
  return context as PivotCellTemplateContext<PivotParityRow>;
}

function createRecordingTemplate(prefix: string): RecordingTemplate {
  const mounts: TemplateCall[] = [];
  const updates: TemplateCall[] = [];
  const disposes: HTMLElement[] = [];
  const template: TemplateRenderer = (container, context) => {
    mounts.push({ container, context: asCellContext(context) });
    container.textContent = `${prefix}:${String(context.value)}`;
    return {
      update(next) {
        updates.push({ container, context: asCellContext(next) });
        container.textContent = `${prefix}:${String(next.value)}`;
      },
      dispose() {
        disposes.push(container);
        container.replaceChildren();
      },
    } satisfies TemplateHandle;
  };
  return { template, mounts, updates, disposes };
}

function queryAll<T extends HTMLElement = HTMLElement>(
  root: ParentNode,
  selector: string,
): T[] {
  return [...root.querySelectorAll<T>(selector)];
}

function gridOf(container: HTMLElement): HTMLElement {
  const grid = container.querySelector<HTMLElement>('[role="grid"]');
  if (grid === null) throw new Error('Grid Pivot tidak ditemukan.');
  return grid;
}

function bodyRows(container: HTMLElement): HTMLElement[] {
  return queryAll(container, '.sui-pivot__body [role="row"]');
}

function headerRows(container: HTMLElement): HTMLElement[] {
  return queryAll(container, '.sui-pivot__header [role="row"]');
}

function dataCells(container: HTMLElement): HTMLElement[] {
  return queryAll(container, '[role="gridcell"]');
}

function headerTexts(
  container: HTMLElement,
  role: 'rowheader' | 'columnheader',
  fieldId?: string,
  kind?: 'member' | 'subtotal' | 'grand-total',
): string[] {
  const selector = [
    `[role="${role}"]`,
    fieldId === undefined ? '' : `[data-field-id="${fieldId}"]`,
    kind === undefined ? '' : `[data-pivot-kind="${kind}"]`,
  ].join('');
  return queryAll(container, selector).map((cell) => cell.textContent ?? '');
}

function headerByText(
  container: HTMLElement,
  role: 'rowheader' | 'columnheader',
  text: string,
  kind: 'member' | 'subtotal' | 'grand-total' = 'member',
): HTMLElement | null {
  return (
    queryAll(container, `[role="${role}"][data-pivot-kind="${kind}"]`).find(
      (cell) => cell.textContent === text,
    ) ?? null
  );
}

function expandableHeader(
  container: HTMLElement,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    queryAll(container, '[data-pivot-expandable="true"]').find(
      (cell) =>
        cell.dataset['pivotAxis'] === axis && cell.dataset['pivotPath'] === key,
    ) ?? null
  );
}

function ariaExpanded(
  container: HTMLElement,
  axis: 'row' | 'column',
  path: readonly string[],
): string | null {
  return (
    expandableHeader(container, axis, path)?.getAttribute('aria-expanded') ??
    null
  );
}

function activeCellElement(container: HTMLElement): HTMLElement | null {
  const id = gridOf(container).getAttribute('aria-activedescendant');
  if (id === null) return null;
  return container.querySelector<HTMLElement>(`#${CSS.escape(id)}`);
}

function click(target: HTMLElement | null): void {
  if (target === null) throw new Error('Target klik tidak ditemukan.');
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function press(
  target: HTMLElement,
  key: string,
  init: KeyboardEventInit = {},
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  return event;
}

function requireApi(harness: PivotGridHarness): PivotGridApi<PivotParityRow> {
  const api = harness.api;
  if (api === undefined) {
    throw new Error(
      'Harness adapter harus menyediakan `api` untuk skenario state PivotGrid.',
    );
  }
  return api;
}

function requireChooserTrigger(container: HTMLElement): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
  if (button === null) throw new Error('Tombol field chooser tidak ditemukan.');
  return button;
}

function requireFieldButton(
  container: HTMLElement,
  fieldId: string,
): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    `.sui-pivot__chooser-field[data-field-id="${fieldId}"]`,
  );
  if (button === null)
    throw new Error(`Tombol field "${fieldId}" tidak ditemukan.`);
  return button;
}

function fieldArea(button: HTMLElement): string | null {
  return (
    button.closest<HTMLElement>('[data-area]')?.getAttribute('data-area') ??
    null
  );
}

function sumAttribute(elements: readonly HTMLElement[], name: string): number {
  return elements.reduce(
    (total, element) => total + Number(element.getAttribute(name) ?? '0'),
    0,
  );
}

interface Scenario {
  readonly name: string;
  run(harness: PivotGridHarness, container: HTMLElement): Promise<void>;
}

async function scenarioBasic(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(gridOf(container)).not.toBeNull();
  expect(queryAll(container, '[role="rowgroup"]')).toHaveLength(2);
  expect(headerTexts(container, 'columnheader', 'year', 'member')).toEqual([
    '2025',
    '2024',
  ]);
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'B',
    'A',
    'C',
  ]);
  expect(queryAll(container, '[role="columnheader"]')).toHaveLength(9);
  expect(queryAll(container, '[role="rowheader"]')).toHaveLength(12);
  expect(bodyRows(container)).toHaveLength(9);
  expect(dataCells(container)).toHaveLength(63);
  expect(dataCells(container).map((cell) => cell.textContent)).toContain('97');
  expect(dataCells(container).map((cell) => cell.textContent)).toContain('10');
}

async function scenarioRowHierarchy(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'B',
    'A',
    'C',
  ]);
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
    'Y',
    'X',
    'W',
  ]);
  expect(
    headerByText(container, 'rowheader', 'B', 'member')?.getAttribute(
      'aria-rowspan',
    ),
  ).toBe('3');
  expect(
    headerByText(container, 'rowheader', 'C', 'member')?.getAttribute(
      'aria-rowspan',
    ),
  ).toBe('2');
  expect(
    headerByText(container, 'rowheader', 'X', 'member')?.getAttribute(
      'aria-rowspan',
    ),
  ).toBe('1');
  expect(
    headerByText(container, 'rowheader', '', 'member')?.dataset['fieldId'],
  ).toBe('city');
}

async function scenarioColumnHierarchy(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(headerTexts(container, 'columnheader', 'year', 'member')).toEqual([
    '2025',
    '2024',
  ]);
  expect(headerTexts(container, 'columnheader', 'quarter', 'member')).toEqual([
    'Q2',
    'Q1',
    'Q2',
    'Q1',
  ]);
  expect(headerTexts(container, 'columnheader', 'year', 'subtotal')).toEqual([
    '2025',
    '2024',
  ]);
  expect(headerRows(container)).toHaveLength(2);
  const year2025 = headerByText(container, 'columnheader', '2025', 'member');
  expect(year2025?.getAttribute('aria-rowspan')).toBe('1');
  expect(year2025?.getAttribute('aria-colspan')).toBe('3');
  expect(
    queryAll(
      container,
      '[role="columnheader"][data-field-id="quarter"][data-pivot-kind="member"]',
    ),
  ).toHaveLength(4);
}

async function scenarioHeaderSpans(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  const year = headerByText(container, 'columnheader', '2025', 'member');
  expect(year?.getAttribute('aria-colspan')).toBe('3');
  expect(year?.getAttribute('aria-rowspan')).toBe('1');
  expect(
    queryAll(
      container,
      '[role="columnheader"][data-field-id="quarter"][data-pivot-kind="member"]',
    ).every(
      (cell) =>
        cell.getAttribute('aria-colspan') === '1' &&
        cell.getAttribute('aria-rowspan') === '1',
    ),
  ).toBe(true);
  const columnGrand = queryAll(
    container,
    '[role="columnheader"][data-pivot-kind="grand-total"]',
  )[0];
  expect(columnGrand?.getAttribute('aria-rowspan')).toBe('2');
  expect(columnGrand?.getAttribute('aria-colspan')).toBe('1');
  const rowGrand = queryAll(
    container,
    '[role="rowheader"][data-pivot-kind="grand-total"]',
  )[0];
  expect(rowGrand?.getAttribute('aria-colspan')).toBe('2');
  const regionB = headerByText(container, 'rowheader', 'B', 'member');
  expect(regionB?.getAttribute('aria-rowspan')).toBe('3');
  expect(regionB?.getAttribute('aria-colspan')).toBe('1');
  expect(
    sumAttribute(
      queryAll(headerRows(container)[0] ?? container, '[role="columnheader"]'),
      'aria-colspan',
    ),
  ).toBe(7);
  expect(
    sumAttribute(
      queryAll(container, '[role="rowheader"][aria-colindex="1"]'),
      'aria-rowspan',
    ),
  ).toBe(9);
}

async function scenarioSparse(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  const cells = dataCells(container);
  expect(
    cells.some(
      (cell) =>
        cell.dataset['rowKind'] === 'member' &&
        cell.dataset['columnKind'] === 'member' &&
        cell.textContent === '',
    ),
  ).toBe(true);
  expect(
    cells.every(
      (cell) => cell.textContent !== 'null' && cell.textContent !== 'undefined',
    ),
  ).toBe(true);
  expect(cells).toHaveLength(63);
}

async function scenarioGrandTotalBoth(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(headerTexts(container, 'rowheader', undefined, 'grand-total')).toEqual(
    ['Grand total'],
  );
  expect(
    headerTexts(container, 'columnheader', undefined, 'grand-total'),
  ).toEqual(['Grand total']);
  expect(
    queryAll(
      container,
      '[data-row-kind="grand-total"][data-column-kind="grand-total"]',
    ),
  ).toHaveLength(1);
  expect(queryAll(container, '[data-row-kind="grand-total"]')).toHaveLength(7);
  expect(queryAll(container, '[data-column-kind="grand-total"]')).toHaveLength(
    9,
  );
}

async function scenarioGrandTotalRows(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ showGrandTotals: 'rows' }));
  expect(
    headerTexts(container, 'rowheader', undefined, 'grand-total'),
  ).toHaveLength(1);
  expect(
    headerTexts(container, 'columnheader', undefined, 'grand-total'),
  ).toEqual([]);
  expect(
    queryAll(container, '[data-row-kind="grand-total"]').length,
  ).toBeGreaterThan(0);
  expect(queryAll(container, '[data-column-kind="grand-total"]')).toEqual([]);
}

async function scenarioGrandTotalColumns(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ showGrandTotals: 'columns' }));
  expect(headerTexts(container, 'rowheader', undefined, 'grand-total')).toEqual(
    [],
  );
  expect(
    headerTexts(container, 'columnheader', undefined, 'grand-total'),
  ).toHaveLength(1);
  expect(queryAll(container, '[data-row-kind="grand-total"]')).toEqual([]);
  expect(
    queryAll(container, '[data-column-kind="grand-total"]').length,
  ).toBeGreaterThan(0);
}

async function scenarioGrandTotalNone(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ showGrandTotals: 'none' }));
  expect(headerTexts(container, 'rowheader', undefined, 'grand-total')).toEqual(
    [],
  );
  expect(
    headerTexts(container, 'columnheader', undefined, 'grand-total'),
  ).toEqual([]);
  expect(queryAll(container, '[data-row-kind="grand-total"]')).toEqual([]);
  expect(queryAll(container, '[data-column-kind="grand-total"]')).toEqual([]);
}

async function scenarioSubtotals(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(headerTexts(container, 'rowheader', undefined, 'subtotal')).toEqual([
    'B',
    'A',
    'C',
  ]);
  expect(headerTexts(container, 'columnheader', undefined, 'subtotal')).toEqual(
    ['2025', '2024'],
  );
  await harness.update(pivotParityOptions({ showSubtotals: false }));
  expect(headerTexts(container, 'rowheader', undefined, 'subtotal')).toEqual(
    [],
  );
  expect(headerTexts(container, 'columnheader', undefined, 'subtotal')).toEqual(
    [],
  );
  expect(bodyRows(container)).toHaveLength(6);
}

async function scenarioRowClick(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ expandAll: false }));
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
  expect(ariaExpanded(container, 'row', ['A'])).toBe('false');
  click(expandableHeader(container, 'row', ['A']));
  expect(ariaExpanded(container, 'row', ['A'])).toBe('true');
  expect(ariaExpanded(container, 'row', ['B'])).toBe('false');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Y',
    'X',
  ]);
  expect(bodyRows(container)).toHaveLength(6);
}

async function scenarioColumnClick(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ expandAll: false }));
  expect(headerTexts(container, 'columnheader', 'quarter', 'member')).toEqual(
    [],
  );
  expect(ariaExpanded(container, 'column', ['2024'])).toBe('false');
  click(expandableHeader(container, 'column', ['2024']));
  expect(ariaExpanded(container, 'column', ['2024'])).toBe('true');
  expect(ariaExpanded(container, 'column', ['2025'])).toBe('false');
  expect(headerTexts(container, 'columnheader', 'quarter', 'member')).toEqual([
    'Q2',
    'Q1',
  ]);
  expect(bodyRows(container)).toHaveLength(4);
}

async function scenarioKeyboardToggle(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ expandAll: false }));
  const grid = gridOf(container);
  grid.focus();
  expect(document.activeElement).toBe(grid);
  expect(activeCellElement(container)).not.toBeNull();
  const enter = press(grid, 'Enter');
  expect(enter.defaultPrevented).toBe(true);
  expect(ariaExpanded(container, 'row', ['B'])).toBe('true');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
  ]);
  const space = press(grid, ' ');
  expect(space.defaultPrevented).toBe(true);
  expect(ariaExpanded(container, 'row', ['B'])).toBe('false');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
}

async function scenarioCollapse(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
    'Y',
    'X',
    'W',
  ]);
  click(expandableHeader(container, 'row', ['A']));
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
    'W',
  ]);
  expect(ariaExpanded(container, 'row', ['A'])).toBe('false');
  expect(ariaExpanded(container, 'row', ['B'])).toBe('true');
  expect(bodyRows(container)).toHaveLength(7);
}

async function scenarioExpandAll(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ expandAll: false }));
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
  await harness.update(pivotParityOptions({ expandAll: true }));
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
    'Y',
    'X',
    'W',
  ]);
  await harness.update(pivotParityOptions({ expandAll: false }));
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
}

async function scenarioSortAsc(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(
    pivotParityOptions({
      fields: pivotParityFields({
        region: { sortOrder: 'asc' },
        year: { sortOrder: 'asc' },
      }),
    }),
  );
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'A',
    'B',
    'C',
  ]);
  expect(headerTexts(container, 'columnheader', 'year', 'member')).toEqual([
    '2024',
    '2025',
  ]);
}

async function scenarioSortDesc(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(
    pivotParityOptions({
      fields: pivotParityFields({
        region: { sortOrder: 'desc' },
        year: { sortOrder: 'desc' },
      }),
    }),
  );
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'C',
    'B',
    'A',
  ]);
  expect(headerTexts(container, 'columnheader', 'year', 'member')).toEqual([
    '2025',
    '2024',
  ]);
}

async function scenarioFilterValues(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(
    pivotParityOptions({
      fields: pivotParityFields({ region: { filterValues: ['A'] } }),
    }),
  );
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'A',
  ]);
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Y',
    'X',
  ]);
  expect(bodyRows(container)).toHaveLength(4);
}

async function scenarioBlankOrder(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(
    pivotParityOptions({
      fields: pivotParityFields({
        region: { filterValues: ['B'] },
        city: { sortOrder: 'asc' },
      }),
    }),
  );
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'B',
  ]);
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
  ]);
}

async function scenarioHiddenField(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  expect(
    queryAll(container, '[role="rowheader"][data-field-id="city"]').length,
  ).toBeGreaterThan(0);
  await harness.update(
    pivotParityOptions({
      fields: pivotParityFields({ city: { area: 'hidden' } }),
    }),
  );
  expect(
    queryAll(container, '[role="rowheader"][data-field-id="city"]'),
  ).toEqual([]);
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    'B',
    'A',
    'C',
  ]);
  expect(bodyRows(container)).toHaveLength(4);
  expect(dataCells(container).map((cell) => cell.textContent)).toContain('97');
}

async function scenarioInitialState(
  harness: PivotGridHarness,
  _container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  const state = requireApi(harness).getState();
  expect(state.version).toBe(1);
  expect(state.fields.map((field) => field.id)).toEqual([
    'region',
    'city',
    'year',
    'quarter',
    'amount',
    'note',
  ]);
  expect(state.fields.map((field) => field.area)).toEqual([
    'row',
    'row',
    'column',
    'column',
    'data',
    'hidden',
  ]);
  expect(state.expandedRows).toEqual([['B'], ['A'], ['C']]);
  expect(state.expandedColumns).toEqual([['2025'], ['2024']]);
}

async function scenarioStateAction(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const changes: PivotStateChangedEvent[] = [];
  await harness.mount(
    pivotParityOptions({
      expandAll: false,
      onStateChanged: (event) => changes.push(event),
    }),
  );
  const api = requireApi(harness);
  expect(api.getState().expandedRows).toEqual([]);
  expect(changes).toHaveLength(0);
  click(expandableHeader(container, 'row', ['A']));
  expect(api.getState().expandedRows).toEqual([['A']]);
  expect(changes).toHaveLength(1);
  expect(changes[0]?.state.expandedRows).toEqual([['A']]);
  click(expandableHeader(container, 'row', ['A']));
  expect(api.getState().expandedRows).toEqual([]);
  expect(changes).toHaveLength(2);
}

async function scenarioStateRestore(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ expandAll: false }));
  const api = requireApi(harness);
  const current = api.getState();
  api.state({
    ...current,
    expandedRows: [['A']],
    expandedColumns: [['2024']],
  });
  expect(api.getState().expandedRows).toEqual([['A']]);
  expect(api.getState().expandedColumns).toEqual([['2024']]);
  expect(ariaExpanded(container, 'row', ['A'])).toBe('true');
  expect(ariaExpanded(container, 'row', ['B'])).toBe('false');
  expect(ariaExpanded(container, 'column', ['2024'])).toBe('true');
  expect(ariaExpanded(container, 'column', ['2025'])).toBe('false');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Y',
    'X',
  ]);
  expect(headerTexts(container, 'columnheader', 'quarter', 'member')).toEqual([
    'Q2',
    'Q1',
  ]);
  expect(bodyRows(container)).toHaveLength(6);
}

async function scenarioStoredInvalid(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const payloads = [
    '{not-json',
    JSON.stringify({
      version: 99,
      fields: [],
      expandedRows: [],
      expandedColumns: [],
    }),
  ];
  for (const [index, payload] of payloads.entries()) {
    const storageKey = `sui-pivot-parity-invalid-${index}`;
    window.localStorage.setItem(storageKey, payload);
    await harness.mount(
      pivotParityOptions({
        expandAll: false,
        stateStoring: {
          enabled: true,
          type: 'localStorage',
          storageKey,
          savingTimeout: 10,
        },
      }),
    );
    expect(gridOf(container)).not.toBeNull();
    expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
      'B',
      'A',
      'C',
    ]);
    expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
    await harness.destroy();
  }
}

async function scenarioStateStoringFlush(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const storageKey = 'sui-pivot-parity-flush';
  await harness.mount(
    pivotParityOptions({
      expandAll: false,
      stateStoring: {
        enabled: true,
        type: 'localStorage',
        storageKey,
        savingTimeout: 60000,
      },
    }),
  );
  click(expandableHeader(container, 'row', ['A']));
  expect(window.localStorage.getItem(storageKey)).toBeNull();
  await harness.destroy();
  const raw = window.localStorage.getItem(storageKey);
  expect(raw).not.toBeNull();
  const stored = JSON.parse(raw ?? '{}') as {
    version?: number;
    expandedRows?: string[][];
    expandedColumns?: string[][];
    fields?: { id?: string }[];
  };
  expect(stored.version).toBe(1);
  expect(stored.expandedRows).toEqual([['A']]);
  expect(stored.expandedColumns).toEqual([]);
  expect(stored.fields?.map((field) => field.id)).toEqual([
    'region',
    'city',
    'year',
    'quarter',
    'amount',
    'note',
  ]);
}

async function scenarioChooserOpen(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ fieldChooser: { enabled: true } }));
  const trigger = requireChooserTrigger(container);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  click(trigger);
  const dialog = container.querySelector<HTMLElement>('[role="dialog"]');
  expect(dialog).not.toBeNull();
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(trigger.getAttribute('aria-controls')).toBe(dialog?.id ?? null);
  expect(dialog?.getAttribute('aria-modal')).toBe('true');
  expect(
    queryAll(dialog as HTMLElement, '.sui-pivot__chooser-area'),
  ).toHaveLength(5);
  expect(
    queryAll(dialog as HTMLElement, '.sui-pivot__chooser-field'),
  ).toHaveLength(6);
}

async function scenarioChooserMoveArea(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ fieldChooser: { enabled: true } }));
  click(requireChooserTrigger(container));
  press(requireFieldButton(container, 'region'), 'ArrowRight', {
    altKey: true,
  });
  expect(fieldArea(requireFieldButton(container, 'region'))).toBe('column');
  expect(
    queryAll(container, '[data-area="row"] .sui-pivot__chooser-field'),
  ).toHaveLength(1);
  expect(
    queryAll(container, '[data-area="column"] .sui-pivot__chooser-field'),
  ).toHaveLength(3);
  expect(headerTexts(container, 'columnheader', 'region', 'member')).toEqual(
    expect.arrayContaining(['A', 'B', 'C']),
  );
  expect(container.querySelector('[role="dialog"]')).not.toBeNull();
}

async function scenarioChooserLastMeasure(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ fieldChooser: { enabled: true } }));
  click(requireChooserTrigger(container));
  press(requireFieldButton(container, 'amount'), 'ArrowRight', {
    altKey: true,
  });
  expect(fieldArea(requireFieldButton(container, 'amount'))).toBe('data');
  expect(
    queryAll(container, '[data-area="data"] .sui-pivot__chooser-field'),
  ).toHaveLength(1);
  const status = container.querySelector<HTMLElement>(
    '.sui-pivot__chooser-status',
  );
  expect(status?.textContent).toContain('data');
  expect(container.querySelector('[role="dialog"]')).not.toBeNull();
  expect(dataCells(container).length).toBeGreaterThan(0);
}

async function scenarioTemplateContext(
  harness: PivotGridHarness,
  _container: HTMLElement,
): Promise<void> {
  const recorded = createRecordingTemplate('tpl');
  await harness.mount(pivotParityOptions({ cellTemplate: recorded.template }));
  expect(recorded.mounts).toHaveLength(63);
  const call = recorded.mounts.find(
    (item) =>
      item.context.rowPath.join('/') === 'A/X' &&
      item.context.columnPath.join('/') === '2024/Q1',
  );
  expect(call).toBeDefined();
  if (call === undefined) return;
  expect(call.context.value).toBe(10);
  expect(call.context.measure).toBe('amount');
  expect(call.context.column).toEqual({ field: 'amount', caption: 'Nilai' });
  expect(call.context.index).toBe(4);
  expect(call.context.data).toHaveLength(2);
  expect(call.context.data.map((row) => row.note)).toEqual(['a-x-1', 'a-x-2']);
  expect(call.context.row).toEqual(call.context.data);
  expect(call.container.getAttribute('role')).toBe('gridcell');
  expect(call.container.textContent).toBe('tpl:10');
  expect(call.container.isConnected).toBe(true);
}

async function scenarioTemplateUpdate(
  harness: PivotGridHarness,
  _container: HTMLElement,
): Promise<void> {
  const recorded = createRecordingTemplate('tpl');
  await harness.mount(pivotParityOptions({ cellTemplate: recorded.template }));
  const mountedCount = recorded.mounts.length;
  const updatedData = PIVOT_PARITY_ROWS.map((row) =>
    row.region === 'A' &&
    row.city === 'X' &&
    row.year === '2024' &&
    row.quarter === 'Q1'
      ? { ...row, amount: 110 }
      : row,
  );
  await harness.update(
    pivotParityOptions({
      dataSource: updatedData,
      cellTemplate: recorded.template,
    }),
  );
  expect(recorded.mounts).toHaveLength(mountedCount);
  const call = recorded.updates.find(
    (item) =>
      item.context.rowPath.join('/') === 'A/X' &&
      item.context.columnPath.join('/') === '2024/Q1',
  );
  expect(call?.context.value).toBe(110);
  expect(call?.container.textContent).toBe('tpl:110');
  const original = recorded.mounts.find(
    (item) =>
      item.context.rowPath.join('/') === 'A/X' &&
      item.context.columnPath.join('/') === '2024/Q1',
  );
  expect(call?.container).toBe(original?.container);
}

async function scenarioTemplateReplace(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const oldTemplate = createRecordingTemplate('lama');
  await harness.mount(
    pivotParityOptions({ cellTemplate: oldTemplate.template }),
  );
  const oldMounts = oldTemplate.mounts.length;
  expect(oldMounts).toBe(63);
  const newTemplate = createRecordingTemplate('baru');
  await harness.update(
    pivotParityOptions({ cellTemplate: newTemplate.template }),
  );
  expect(oldTemplate.disposes).toHaveLength(oldMounts);
  expect(newTemplate.mounts).toHaveLength(63);
  expect(
    dataCells(container).every((cell) =>
      (cell.textContent ?? '').startsWith('baru:'),
    ),
  ).toBe(true);
  expect(
    dataCells(container).some((cell) =>
      (cell.textContent ?? '').startsWith('lama:'),
    ),
  ).toBe(false);
}

async function scenarioMarkupText(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  delete (window as unknown as Record<string, unknown>)['__pivotParityXss'];
  const template: TemplateRenderer = (cellContainer, context) => {
    const render = (next: TemplateContext<unknown>): void => {
      cellContainer.textContent = asCellContext(next).data[0]?.note ?? '';
    };
    render(context);
    return { update: render, dispose: () => cellContainer.replaceChildren() };
  };
  await harness.mount(
    pivotParityOptions({
      dataSource: PIVOT_PARITY_MARKUP_ROWS,
      showGrandTotals: 'none',
      showSubtotals: false,
      cellTemplate: template,
    }),
  );
  expect(container.querySelector('img')).toBeNull();
  expect(container.querySelector('b')).toBeNull();
  expect(headerTexts(container, 'rowheader', 'region', 'member')).toEqual([
    PIVOT_PARITY_MARKUP,
  ]);
  expect(
    dataCells(container).some(
      (cell) => cell.textContent === PIVOT_PARITY_NOTE_MARKUP,
    ),
  ).toBe(true);
  expect(
    (window as unknown as Record<string, unknown>)['__pivotParityXss'],
  ).toBeUndefined();
}

async function scenarioCellClick(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const events: PivotCellClickEvent<PivotParityRow>[] = [];
  await harness.mount(
    pivotParityOptions({
      onCellClick: (event) => {
        events.push(event);
        event.cancel();
      },
    }),
  );
  const target = dataCells(container).find(
    (cell) =>
      cell.dataset['rowKind'] === 'member' &&
      cell.dataset['columnKind'] === 'member' &&
      cell.textContent === '10',
  );
  expect(target).toBeDefined();
  click(target ?? null);
  expect(events).toHaveLength(1);
  const event = events[0];
  if (event === undefined) return;
  expect(event.rowPath).toEqual(['A', 'X']);
  expect(event.columnPath).toEqual(['2024', 'Q1']);
  expect(event.value).toBe(10);
  expect(event.rowData).toHaveLength(2);
  expect(event.rowData.map((row) => row.note)).toEqual(['a-x-1', 'a-x-2']);
  expect(typeof event.cancel).toBe('function');
  expect(dataCells(container)).toHaveLength(63);
}

async function scenarioExpandCancel(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const events: PivotExpandEvent[] = [];
  await harness.mount(
    pivotParityOptions({
      expandAll: false,
      onFieldValueExpanded: (event) => {
        events.push(event);
        event.cancel();
      },
    }),
  );
  click(expandableHeader(container, 'row', ['A']));
  expect(events).toHaveLength(1);
  const event = events[0];
  if (event !== undefined) {
    expect(event.axis).toBe('row');
    expect(event.path).toEqual(['A']);
    expect(event.expanded).toBe(true);
  }
  expect(ariaExpanded(container, 'row', ['A'])).toBe('false');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([]);
}

async function scenarioCollapseEvent(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const events: PivotExpandEvent[] = [];
  await harness.mount(
    pivotParityOptions({
      onFieldValueCollapsed: (event) => events.push(event),
    }),
  );
  click(expandableHeader(container, 'row', ['A']));
  expect(events).toHaveLength(1);
  const event = events[0];
  if (event !== undefined) {
    expect(event.axis).toBe('row');
    expect(event.path).toEqual(['A']);
    expect(event.expanded).toBe(false);
  }
  expect(ariaExpanded(container, 'row', ['A'])).toBe('false');
  expect(headerTexts(container, 'rowheader', 'city', 'member')).toEqual([
    'Z',
    '',
    'W',
  ]);
}

async function scenarioStateChanged(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  const changes: PivotStateChangedEvent[] = [];
  const onStateChanged = (event: PivotStateChangedEvent): void => {
    changes.push(event);
  };
  await harness.mount(
    pivotParityOptions({
      expandAll: false,
      rowHeaderWidth: 120,
      onStateChanged,
    }),
  );
  expect(changes).toHaveLength(0);
  click(expandableHeader(container, 'row', ['A']));
  expect(changes).toHaveLength(1);
  await harness.update(
    pivotParityOptions({
      expandAll: false,
      rowHeaderWidth: 160,
      onStateChanged,
    }),
  );
  expect(changes).toHaveLength(1);
  const grand = queryAll(
    container,
    '[role="columnheader"][data-pivot-kind="grand-total"]',
  )[0];
  click(grand ?? null);
  expect(changes).toHaveLength(1);
  click(expandableHeader(container, 'row', ['A']));
  expect(changes).toHaveLength(2);
  expect(changes[1]?.state.expandedRows).toEqual([]);
}

function expectHeaderHierarchyMetadata(container: HTMLElement): void {
  // Metadata hierarki header lewat aria-label (PV-021 bagian 1): tidak ada
  // aria-level/posinset/setsize di role=grid dan root tetap grid (bukan
  // treegrid); aria-sort tidak dipasang karena PivotGrid tidak mensortir kolom.
  expect(
    queryAll(
      container,
      '[aria-level], [aria-posinset], [aria-setsize], [aria-sort], [role="treegrid"]',
    ),
  ).toEqual([]);
  expect(
    queryAll(container, '[role="rowheader"], [role="columnheader"]').every(
      (cell) => (cell.getAttribute('aria-label') ?? '').trim().length > 0,
    ),
  ).toBe(true);
  expect(
    headerByText(container, 'rowheader', 'A', 'member')?.getAttribute(
      'aria-label',
    ),
  ).toBe('Region: A (tingkat 1)');
  expect(
    headerByText(container, 'rowheader', 'X', 'member')?.getAttribute(
      'aria-label',
    ),
  ).toBe('Region: A / Kota: X (tingkat 2)');
  expect(
    headerByText(container, 'columnheader', '2024', 'member')?.getAttribute(
      'aria-label',
    ),
  ).toBe('Tahun: 2024 (tingkat 1)');
}

async function scenarioAria(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  const grid = gridOf(container);
  expect(grid.getAttribute('role')).toBe('grid');
  expect(grid.getAttribute('tabindex')).toBe('0');
  expect(grid.getAttribute('aria-label')).toBe('Pivot grid');
  expect(grid.getAttribute('aria-rowcount')).toBe('11');
  expect(grid.getAttribute('aria-colcount')).toBe('9');
  expect(grid.getAttribute('aria-activedescendant')).toBeNull();
  const describedBy = grid.getAttribute('aria-describedby');
  expect(describedBy).toBeTruthy();
  expect(document.getElementById(describedBy ?? '')).not.toBeNull();
  // Inisialisasi tidak mengumumkan apa pun ke live region.
  expect(queryAll(container, '.sui-pivot__live')[0]?.textContent).toBe('');
  expectHeaderHierarchyMetadata(container);
  expect(
    headerRows(container).map((row) => row.getAttribute('aria-rowindex')),
  ).toEqual(['1', '2']);
  expect(
    bodyRows(container).map((row) => row.getAttribute('aria-rowindex')),
  ).toEqual(['3', '4', '5', '6', '7', '8', '9', '10', '11']);
  expect(
    queryAll(container, '[role="rowheader"]').every((cell) => {
      const value = Number(cell.getAttribute('aria-colindex'));
      return value >= 1 && value <= 2;
    }),
  ).toBe(true);
  expect(
    queryAll(container, '[role="columnheader"]').every(
      (cell) => Number(cell.getAttribute('aria-colindex')) >= 3,
    ),
  ).toBe(true);
  expect(ariaExpanded(container, 'row', ['A'])).toBe('true');
  expect(ariaExpanded(container, 'column', ['2024'])).toBe('true');
  expect(
    headerByText(container, 'rowheader', 'Z', 'member')?.hasAttribute(
      'aria-expanded',
    ),
  ).toBe(false);
  expect(
    queryAll(
      container,
      '[role="columnheader"][data-pivot-kind="grand-total"]',
    )[0]?.hasAttribute('aria-expanded'),
  ).toBe(false);
  click(expandableHeader(container, 'row', ['A']));
  expect(ariaExpanded(container, 'row', ['A'])).toBe('false');
  // Toggle UI mengumumkan hasilnya dengan label hierarki; berlaku di semua
  // adapter karena berasal dari renderer.
  expect(queryAll(container, '.sui-pivot__live')[0]?.textContent).toBe(
    'Region: A (tingkat 1) diciutkan',
  );
}

async function scenarioNavigation(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions());
  const grid = gridOf(container);
  grid.focus();
  expect(document.activeElement).toBe(grid);
  const firstId = grid.getAttribute('aria-activedescendant');
  expect(firstId).toBeTruthy();
  expect(activeCellElement(container)?.getAttribute('role')).toBe('gridcell');
  expect(queryAll(container, '.sui-pivot__live')[0]?.textContent).toBe('');
  press(grid, 'ArrowDown');
  const nextId = grid.getAttribute('aria-activedescendant');
  expect(nextId).not.toBe(firstId);
  expect(activeCellElement(container)?.dataset['pivotRowIndex']).toBe('1');
  const live = queryAll(container, '.sui-pivot__live')[0];
  expect(live?.getAttribute('role')).toBe('status');
  expect(live?.getAttribute('aria-live')).toBe('polite');
  expect(live?.getAttribute('aria-atomic')).toBe('true');
  expect(live?.textContent).toContain('Baris 4 dari 11');
  expect(live?.textContent).toContain('kolom 3 dari 9');
}

interface AxeViolation {
  readonly id: string;
  readonly impact: string | null;
  readonly nodes: readonly { readonly target: readonly unknown[] }[];
}

interface AxeModule {
  run(
    context: Element,
    options: unknown,
  ): Promise<{ readonly violations: readonly AxeViolation[] }>;
}

async function scenarioAxe(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  await harness.mount(pivotParityOptions({ fieldChooser: { enabled: true } }));
  const axeModule = (await import('axe-core')) as unknown as {
    default?: AxeModule;
  } & AxeModule;
  const axe = axeModule.default ?? axeModule;
  const results = await axe.run(container, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
  });
  const serious = results.violations.filter(
    (violation) =>
      violation.impact === 'critical' || violation.impact === 'serious',
  );
  expect(
    serious.map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target),
    })),
  ).toEqual([]);
}

async function scenarioWindowing(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  container.style.width = '600px';
  container.style.height = '280px';
  container.style.setProperty('--sui-pivot-height', '280px');
  container.style.setProperty('--sui-pivot-width', '600px');
  await harness.mount(
    pivotParityOptions({
      dataSource: createPivotParityWindowRows(200),
      fields: PIVOT_PARITY_WINDOW_FIELDS,
      showGrandTotals: 'none',
      showSubtotals: false,
    }),
  );
  expect(gridOf(container).getAttribute('aria-rowcount')).toBe('201');
  expect(bodyRows(container).length).toBeGreaterThan(0);
  expect(bodyRows(container).length).toBeLessThan(200);
  expect(dataCells(container).length).toBeLessThan(200);
  await harness.destroy();
  expect(container.querySelector('[role="grid"]')).toBeNull();
  expect(container.querySelector('.sui-pivot__grid')).toBeNull();
  expect(container.querySelector('.sui-pivot__a11y')).toBeNull();
  expect(container.querySelector('.sui-pivot__toolbar')).toBeNull();
}

async function scenarioFormatting(
  harness: PivotGridHarness,
  container: HTMLElement,
): Promise<void> {
  // number: precision 2 + grouping, locale default deterministik `en`.
  await harness.mount(
    pivotParityOptions({
      fields: pivotParityFields({
        amount: { format: { type: 'number', precision: 2 } },
      }),
    }),
  );
  expect(dataCells(container).map((cell) => cell.textContent)).toContain(
    '97.00',
  );
  expect(gridOf(container).getAttribute('lang')).toBeNull();

  // currency + locale id-ID: teks terformat berubah dan `lang` mengikuti opsi.
  await harness.update(
    pivotParityOptions({
      fields: pivotParityFields({
        amount: {
          format: { type: 'currency', currency: 'USD', precision: 2 },
        },
      }),
      locale: 'id-ID',
    }),
  );
  expect(dataCells(container).map((cell) => cell.textContent)).toContain(
    'US$97,00',
  );
  expect(gridOf(container).getAttribute('lang')).toBe('id-ID');
}

const SCENARIOS: readonly Scenario[] = [
  { name: '1. render dasar header + data', run: scenarioBasic },
  { name: '2. hierarki baris bertingkat', run: scenarioRowHierarchy },
  { name: '3. hierarki kolom bertingkat', run: scenarioColumnHierarchy },
  { name: '4. span header benar', run: scenarioHeaderSpans },
  { name: '5. sel sparse/kosong aman', run: scenarioSparse },
  { name: '6. grand total kedua poros', run: scenarioGrandTotalBoth },
  { name: '7. grand total hanya baris', run: scenarioGrandTotalRows },
  { name: '8. grand total hanya kolom', run: scenarioGrandTotalColumns },
  { name: '9. tanpa grand total', run: scenarioGrandTotalNone },
  { name: '10. subtotal tampil', run: scenarioSubtotals },
  { name: '11. klik baris mengekspansi', run: scenarioRowClick },
  { name: '12. klik kolom mengekspansi', run: scenarioColumnClick },
  {
    name: '13. keyboard Enter/Space pada sel aktif',
    run: scenarioKeyboardToggle,
  },
  { name: '14. collapse menyembunyikan anak', run: scenarioCollapse },
  { name: '15. expandAll awal', run: scenarioExpandAll },
  { name: '16. sort asc', run: scenarioSortAsc },
  { name: '17. sort desc', run: scenarioSortDesc },
  { name: '18. filterValues', run: scenarioFilterValues },
  { name: '19. urutan blank', run: scenarioBlankOrder },
  { name: '20. field hidden', run: scenarioHiddenField },
  { name: '21. getState() awal', run: scenarioInitialState },
  { name: '22. aksi mengubah state', run: scenarioStateAction },
  {
    name: '23. restore path ekspansi lewat state(next)',
    run: scenarioStateRestore,
  },
  {
    name: '24. payload tersimpan invalid → fallback aman',
    run: scenarioStoredInvalid,
  },
  {
    name: '25. stateStoring flush saat destroy',
    run: scenarioStateStoringFlush,
  },
  { name: '26. dialog field chooser terbuka', run: scenarioChooserOpen },
  {
    name: '27. pindah field area via keyboard',
    run: scenarioChooserMoveArea,
  },
  {
    name: '28. pindah measure terakhir ditolak',
    run: scenarioChooserLastMeasure,
  },
  {
    name: '29. cellTemplate menerima konteks & merender nilai',
    run: scenarioTemplateContext,
  },
  {
    name: '30. update template memanggil update (bukan mount ulang)',
    run: scenarioTemplateUpdate,
  },
  {
    name: '31. ganti template men-dispose yang lama',
    run: scenarioTemplateReplace,
  },
  {
    name: '32. data bermarkup tetap teks (tidak jadi HTML)',
    run: scenarioMarkupText,
  },
  { name: '33. onCellClick payload + cancel()', run: scenarioCellClick },
  { name: '34. onFieldValueExpanded cancel', run: scenarioExpandCancel },
  { name: '35. onFieldValueCollapsed', run: scenarioCollapseEvent },
  { name: '36. onStateChanged hanya saat berubah', run: scenarioStateChanged },
  {
    name: '37. role/aria grid + hierarki header + aria-expanded',
    run: scenarioAria,
  },
  { name: '38. navigasi panah + live region', run: scenarioNavigation },
  { name: '39. axe 0 serious/critical', run: scenarioAxe },
  {
    name: '40. windowing dataset besar + destroy membersihkan DOM',
    run: scenarioWindowing,
  },
  {
    name: '41. format field + locale berefek pada teks sel',
    run: scenarioFormatting,
  },
];

function registerScenarios(
  label: string,
  createHarness: PivotGridHarnessFactory,
): void {
  describe(`${label} — pivot grid parity (41 skenario)`, () => {
    beforeEach(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    afterEach(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });
    for (const scenario of SCENARIOS) {
      it(scenario.name, async () => {
        const container = document.createElement('div');
        container.style.width = '800px';
        container.style.height = '400px';
        document.body.append(container);
        const harness = createHarness(container);
        try {
          await scenario.run(harness, container);
        } finally {
          await harness.destroy();
          container.remove();
        }
      });
    }
  });
}

export function describePivotGridParity(
  label: string,
  createHarness: PivotGridHarnessFactory,
): void {
  registerScenarios(label, createHarness);
}

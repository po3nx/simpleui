import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet komponen.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser integrasi field chooser ke renderer PivotGrid (PV-013 bagian 3).
 *
 * Fokus: tombol pembuka hanya saat `fieldChooser.enabled` + fields + data,
 * pembukaan lewat klik/keyboard, rebuild cube/layout setelah field berpindah
 * area (keyboard dan drag), callback `onFieldsChange`, aksi invalid tidak
 * mengubah grid, pengembalian fokus ke tombol, destroy/update idempoten,
 * mode cube lama tanpa tombol, dan axe.
 */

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

afterEach(() => {
  for (const { view, container } of mounted.splice(0)) {
    view.destroy();
    container.remove();
  }
});

function makeContainer(): HTMLElement {
  const container = document.createElement('div');
  document.body.append(container);
  return container;
}

function mountData(
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = makeContainer();
  const view = createPivotGridView<Sale>({
    container,
    data: SALE_ROWS,
    fields: SALE_FIELDS,
    fieldChooser: { enabled: true },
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
  const view = createPivotGridView<Sale>({ container, cube, ...options });
  mounted.push({ container, view });
  return { container, view };
}

function trigger(container: ParentNode): HTMLButtonElement | null {
  return container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="dialog"]',
  );
}

function dialog(container: ParentNode): HTMLElement | null {
  return container.querySelector<HTMLElement>('[role="dialog"]');
}

function fieldButton(container: ParentNode, id: string): HTMLButtonElement {
  const button = container.querySelector<HTMLButtonElement>(
    `.sui-pivot__chooser-field[data-field-id="${id}"]`,
  );
  if (!button) throw new Error(`Tombol field "${id}" tidak ditemukan.`);
  return button;
}

function press(
  target: EventTarget,
  key: string,
  init: KeyboardEventInit = {},
): void {
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    }),
  );
}

interface Point {
  readonly x: number;
  readonly y: number;
}

function centerOf(element: Element): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function pointer(
  target: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  point: Point,
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: point.x,
      clientY: point.y,
    }),
  );
}

function counts(view: PivotGridView): { rows: string; columns: string } {
  return {
    rows: view.element.getAttribute('aria-rowcount') ?? '',
    columns: view.element.getAttribute('aria-colcount') ?? '',
  };
}

function openViaClick(container: HTMLElement): HTMLButtonElement {
  const button = trigger(container);
  if (!button) throw new Error('Tombol field chooser tidak ditemukan.');
  button.click();
  return button;
}

describe('PivotGridView field chooser — tombol pembuka', () => {
  it('menampilkan tombol ber-akses-nama hanya saat enabled + fields + data', () => {
    const { container, view } = mountData();
    const button = trigger(container);

    expect(button).not.toBeNull();
    expect(button?.tagName).toBe('BUTTON');
    expect(button?.textContent).toBe('Field chooser');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button?.getAttribute('aria-expanded')).toBe('false');
    expect(button?.getAttribute('aria-controls')).toBeNull();
    // Tombol berada di luar role=grid dan tidak mengubah role root.
    expect(view.element.getAttribute('role')).toBe('grid');
    expect(view.element.contains(button)).toBe(false);
    expect(view.element.querySelector('button')).toBeNull();
    expect(dialog(container)).toBeNull();
  });

  it('tombol pembuka, judul dialog, dan status chooser memiliki nama terhubung', () => {
    const { container } = mountData();
    const button = trigger(container);
    expect(button?.textContent).toBe('Field chooser');
    openViaClick(container);
    const shown = dialog(container);
    const labelledBy = shown?.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    expect(document.getElementById(labelledBy ?? '')?.textContent).toBe(
      'Field chooser',
    );
    expect(button?.getAttribute('aria-controls')).toBe(shown?.id);
    expect(
      container
        .querySelector('.sui-pivot__chooser-status')
        ?.getAttribute('aria-label'),
    ).toBe('Status field chooser');
  });

  it('tidak merender tombol bila chooser nonaktif atau opsi tidak diberikan', () => {
    const disabled = mountData({ fieldChooser: { enabled: false } });
    expect(trigger(disabled.container)).toBeNull();
    expect(disabled.container.querySelector('.sui-pivot__toolbar')).toBeNull();

    const absent = mountData({ fieldChooser: undefined });
    expect(trigger(absent.container)).toBeNull();
  });

  it('mode cube lama tanpa fields tidak menampilkan tombol dan tetap berjalan', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const { container, view } = mountCube(cube, {
      fieldChooser: { enabled: true },
    });
    expect(trigger(container)).toBeNull();
    expect(view.element.getAttribute('aria-rowcount')).toBe('10');
    expect(view.element.getAttribute('aria-colcount')).toBe('9');
  });

  it('enabled tetapi fields/data tidak lengkap: tanpa tombol dan tanpa error', () => {
    const cube = buildPivotCube(SALE_ROWS, SALE_FIELDS);
    const withoutData = mountCube(cube, {
      fields: SALE_FIELDS,
      fieldChooser: { enabled: true },
    });
    expect(trigger(withoutData.container)).toBeNull();

    const withoutFields = mountCube(cube, {
      data: SALE_ROWS,
      fieldChooser: { enabled: true },
    });
    expect(trigger(withoutFields.container)).toBeNull();

    const emptyFields = mountCube(cube, {
      data: SALE_ROWS,
      fields: [],
      fieldChooser: { enabled: true },
    });
    expect(trigger(emptyFields.container)).toBeNull();
  });
});

describe('PivotGridView field chooser — buka dan fokus', () => {
  it('membuka dialog lewat klik dengan aria-expanded/aria-controls benar', () => {
    const { container, view } = mountData();
    const button = openViaClick(container);
    const shown = dialog(container);

    expect(shown).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(button.getAttribute('aria-controls')).toBe(shown?.id);
    expect(document.activeElement).toBe(fieldButton(container, 'region'));
    expect(view.element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('membuka dialog lewat keyboard Enter dan Space', () => {
    const { container } = mountData();
    const button = trigger(container);
    if (!button) throw new Error('Tombol field chooser tidak ditemukan.');
    button.focus();

    press(button, 'Enter');
    expect(dialog(container)).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('true');

    press(document.activeElement as EventTarget, 'Escape');
    expect(dialog(container)).toBeNull();
    expect(document.activeElement).toBe(button);

    press(button, ' ');
    expect(dialog(container)).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('Escape menutup dialog dan mengembalikan fokus ke tombol pembuka', () => {
    const { container } = mountData();
    const button = openViaClick(container);
    const region = fieldButton(container, 'region');
    expect(document.activeElement).toBe(region);

    press(region, 'Escape');
    expect(dialog(container)).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('klik luar menutup dialog dan mengembalikan fokus ke tombol pembuka', () => {
    const { container } = mountData();
    const button = openViaClick(container);
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'Luar';
    document.body.append(outside);

    pointer(outside, 'pointerdown', { x: 0, y: 0 });
    expect(dialog(container)).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    outside.remove();
  });

  it('klik tombol saat dialog terbuka menutup dialog tanpa membuka ulang', () => {
    const { container } = mountData();
    const button = openViaClick(container);
    const rect = button.getBoundingClientRect();
    const point = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    pointer(button, 'pointerdown', point);
    expect(dialog(container)).toBeNull();
    button.click();
    expect(dialog(container)).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('klik tombol (tanpa pointer) saat dialog terbuka menutup dialog', () => {
    const { container } = mountData();
    const button = openViaClick(container);
    button.click();
    expect(dialog(container)).toBeNull();
    expect(document.activeElement).toBe(button);
  });
});

describe('PivotGridView field chooser — perubahan field', () => {
  it('pindah area lewat keyboard memperbarui grid dan memanggil onFieldsChange', () => {
    const onFieldsChange = vi.fn();
    const { container, view } = mountData({ onFieldsChange });
    const before = counts(view);
    openViaClick(container);

    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'ArrowRight', { altKey: true });

    expect(onFieldsChange).toHaveBeenCalledTimes(1);
    const next = onFieldsChange.mock
      .calls[0]?.[0] as readonly PivotField<Sale>[];
    expect(next.find((field) => field.id === 'city')?.area).toBe('column');
    expect(next.find((field) => field.id === 'region')?.area).toBe('row');
    const after = counts(view);
    expect(Number(after.rows)).toBeLessThan(Number(before.rows));
    expect(Number(after.columns)).toBeGreaterThan(Number(before.columns));
    // Dialog tetap terbuka dan menampilkan area baru.
    expect(dialog(container)).not.toBeNull();
    const columnArea = container.querySelector(
      '.sui-pivot__chooser-area[data-area="column"]',
    );
    expect(columnArea?.textContent).toContain('Kota');
  });

  it('pindah area lewat drag pointer memperbarui grid', () => {
    const onFieldsChange = vi.fn();
    const { container, view } = mountData({ onFieldsChange });
    const before = counts(view);
    openViaClick(container);

    const year = fieldButton(container, 'year');
    const rowArea = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-area[data-area="row"]',
    );
    if (!rowArea) throw new Error('Area row tidak ditemukan.');
    const start = centerOf(year);
    pointer(year, 'pointerdown', start);
    const target = centerOf(rowArea);
    pointer(document, 'pointermove', { x: target.x, y: target.y + 1 });
    pointer(document, 'pointerup', target);

    expect(onFieldsChange).toHaveBeenCalledTimes(1);
    const next = onFieldsChange.mock
      .calls[0]?.[0] as readonly PivotField<Sale>[];
    expect(next.find((field) => field.id === 'year')?.area).toBe('row');
    const after = counts(view);
    expect(Number(after.rows)).toBeGreaterThan(Number(before.rows));
    expect(Number(after.columns)).toBeLessThan(Number(before.columns));
  });

  it('aksi invalid (measure terakhir pindah keluar data) tidak mengubah grid', () => {
    const onFieldsChange = vi.fn();
    const { container, view } = mountData({ onFieldsChange });
    openViaClick(container);
    const before = counts(view);

    const amount = fieldButton(container, 'amount');
    amount.focus();
    press(amount, 'ArrowRight', { altKey: true });

    expect(onFieldsChange).not.toHaveBeenCalled();
    expect(counts(view)).toEqual(before);
    const dataArea = container.querySelector(
      '.sui-pivot__chooser-area[data-area="data"]',
    );
    expect(dataArea?.textContent).toContain('Nilai');
    expect(
      container.querySelector('.sui-pivot__chooser-status')?.textContent,
    ).toContain('Minimal satu field area');
  });

  it('mempertahankan ekspansi yang masih valid setelah field berubah', () => {
    const onFieldsChange = vi.fn();
    const { container, view } = mountData({
      onFieldsChange,
      layoutOptions: { showGrandTotals: false },
      expandAll: true,
    });
    const regionHeader = (): HTMLElement | undefined =>
      [
        ...view.element.querySelectorAll<HTMLElement>(
          '[data-pivot-expandable="true"][data-pivot-axis="row"]',
        ),
      ].find((element) => element.textContent === 'A');
    // Ciutkan grup region A lewat header baris.
    const header = regionHeader();
    if (!header) throw new Error('Header grup A tidak ditemukan.');
    header.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(regionHeader()?.getAttribute('aria-expanded')).toBe('false');

    openViaClick(container);
    const year = fieldButton(container, 'year');
    year.focus();
    // column → row: grup region A tetap ada dan tetap terciut.
    press(year, 'ArrowLeft', { altKey: true });

    expect(onFieldsChange).toHaveBeenCalledTimes(1);
    expect(regionHeader()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('update() dengan fields/data baru membangun ulang cube tanpa tombol ganda', () => {
    const { container, view } = mountData();
    const singleFields: readonly PivotField<Sale>[] = [
      { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
      { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
      { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
    ];
    view.update({ fields: singleFields });
    expect(
      container.querySelectorAll('button[aria-haspopup="dialog"]'),
    ).toHaveLength(1);
    expect(view.element.textContent).not.toContain('X');

    view.update({
      data: [{ region: 'C', year: '2027', amount: 99 }],
    });
    expect(
      view.element.querySelector('[role="rowgroup"]')?.textContent,
    ).toContain('2027');
    expect(
      container.querySelectorAll('button[aria-haspopup="dialog"]'),
    ).toHaveLength(1);

    // Data+fields saja sudah cukup membangun cube pada konstruktor.
    const created = mountData();
    expect(created.view.element.getAttribute('aria-rowcount')).toBe('10');
  });

  it('dialog terbuka disegarkan saat update() mengganti fields', () => {
    const { container, view } = mountData();
    openViaClick(container);
    view.update({
      fields: [
        { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
        { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
      ],
    });
    expect(dialog(container)).not.toBeNull();
    expect(container.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(
      container.querySelector('.sui-pivot__chooser-area[data-area="column"]')
        ?.textContent,
    ).toContain('Tidak ada field.');
    expect(trigger(container)?.getAttribute('aria-expanded')).toBe('true');
  });

  it('update() tidak menggandakan tombol dan menghormati enabled', () => {
    const { container, view } = mountData();
    const selector = 'button[aria-haspopup="dialog"]';
    view.update();
    view.update({ label: 'Pivot lain' });
    expect(container.querySelectorAll(selector)).toHaveLength(1);

    openViaClick(container);
    view.update();
    expect(container.querySelectorAll(selector)).toHaveLength(1);
    expect(container.querySelectorAll('[role="dialog"]')).toHaveLength(1);

    view.update({ fieldChooser: { enabled: false } });
    expect(container.querySelectorAll(selector)).toHaveLength(0);
    expect(container.querySelector('.sui-pivot__toolbar')).toBeNull();
    expect(dialog(container)).toBeNull();

    view.update({ fieldChooser: { enabled: true } });
    const button = trigger(container);
    expect(container.querySelectorAll(selector)).toHaveLength(1);
    button?.click();
    expect(dialog(container)).not.toBeNull();
  });
});

describe('PivotGridView field chooser — destroy', () => {
  it('destroy() menutup dialog, melepas tombol, dan aman dipanggil ulang', () => {
    const { container, view } = mountData();
    openViaClick(container);
    expect(dialog(container)).not.toBeNull();

    view.destroy();
    expect(dialog(container)).toBeNull();
    expect(trigger(container)).toBeNull();
    expect(container.querySelector('.sui-pivot__toolbar')).toBeNull();
    expect(container.childElementCount).toBe(0);

    expect(() => {
      view.destroy();
    }).not.toThrow();
    expect(() => {
      view.update({ data: SALE_ROWS, fields: SALE_FIELDS });
    }).not.toThrow();
    expect(trigger(container)).toBeNull();
  });

  it('destroy() saat dialog tertutup tidak error dan listener tombol lepas', () => {
    const { container, view } = mountData();
    const button = trigger(container);
    view.destroy();
    expect(trigger(container)).toBeNull();
    expect(() => {
      button?.click();
    }).not.toThrow();
    expect(dialog(container)).toBeNull();
  });

  it('destroy() melepas listener global chooser (Escape/klik luar)', () => {
    const { container, view } = mountData();
    openViaClick(container);
    const region = fieldButton(container, 'region');
    view.destroy();
    expect(() => {
      press(region, 'Escape');
      pointer(document.body, 'pointerdown', { x: 0, y: 0 });
    }).not.toThrow();
    expect(dialog(container)).toBeNull();
  });
});

describe('PivotGridView field chooser — axe', () => {
  it('tombol dan dialog terbuka tidak punya pelanggaran critical/serious', async () => {
    const { container } = mountData();
    openViaClick(container);
    await Promise.resolve();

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
  });
});

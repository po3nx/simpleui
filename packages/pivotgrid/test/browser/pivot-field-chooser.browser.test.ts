import axe from 'axe-core';
import { afterEach, describe, expect, it } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet komponen.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField, PivotFieldArea } from '../../src/api/types.js';
import {
  createPivotFieldChooser,
  type PivotFieldChooser,
} from '../../src/view/pivot-field-chooser.js';

/**
 * Test browser dialog field chooser PivotGrid (PV-013 bagian 1 & 2).
 *
 * Fokus: kontrak ARIA dialog modal, kelompok field per area sesuai urutan
 * array, aksi keyboard, drag pointer antar-area/dalam area, focus trap,
 * pengembalian fokus, klik luar, live region, update/destroy, dan axe.
 */

const BASE_FIELDS: readonly PivotField[] = [
  { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'channel', dataField: 'channel', caption: 'Kanal', area: 'filter' },
  { id: 'amount', dataField: 'amount', caption: 'Penjualan', area: 'data' },
  {
    id: 'store',
    dataField: 'store',
    caption: 'Toko',
    area: 'hidden',
    visible: false,
  },
];

const mounted: {
  readonly chooser: PivotFieldChooser;
  readonly container: HTMLElement;
}[] = [];

afterEach(() => {
  for (const { chooser, container } of mounted.splice(0)) {
    chooser.destroy();
    container.remove();
  }
});

interface MountOptions {
  readonly fields?: readonly PivotField[];
  readonly onChange?: (next: readonly PivotField[]) => void;
}

interface Mounted {
  readonly chooser: PivotFieldChooser;
  readonly container: HTMLElement;
  readonly changes: (readonly PivotField[])[];
  readonly state: { closed: number };
}

function mount(options: MountOptions = {}): Mounted {
  const changes: (readonly PivotField[])[] = [];
  const state = { closed: 0 };
  const chooser = createPivotFieldChooser({
    fields: options.fields ?? BASE_FIELDS,
    onChange:
      options.onChange ??
      ((next) => {
        changes.push(next);
      }),
    onClose: () => {
      state.closed += 1;
    },
  });
  const container = document.createElement('div');
  container.append(chooser.element);
  document.body.append(container);
  mounted.push({ chooser, container });
  return { chooser, container, changes, state };
}

function fieldButtons(container: ParentNode): HTMLButtonElement[] {
  return [
    ...container.querySelectorAll<HTMLButtonElement>(
      '.sui-pivot__chooser-field',
    ),
  ];
}

function fieldButton(container: ParentNode, id: string): HTMLButtonElement {
  const button = fieldButtons(container).find(
    (candidate) => candidate.dataset['fieldId'] === id,
  );
  if (!button) throw new Error(`Tombol field "${id}" tidak ditemukan.`);
  return button;
}

function areaIds(container: ParentNode, area: PivotFieldArea): string[] {
  const section = container.querySelector<HTMLElement>(
    `.sui-pivot__chooser-area[data-area="${area}"]`,
  );
  if (!section) throw new Error(`Area "${area}" tidak ditemukan.`);
  return [
    ...section.querySelectorAll<HTMLButtonElement>('.sui-pivot__chooser-field'),
  ].map((button) => button.dataset['fieldId'] ?? '');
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

function changesOf(
  changes: readonly (readonly PivotField[])[],
): readonly PivotField[] {
  const change = changes[changes.length - 1];
  if (!change) throw new Error('onChange tidak dipanggil.');
  return change;
}

function statusText(container: ParentNode): string {
  return (
    container.querySelector('.sui-pivot__chooser-status')?.textContent ?? ''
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

function dropPoint(
  element: Element,
  position: 'before' | 'after' | 'center' = 'center',
): Point {
  const rect = element.getBoundingClientRect();
  const y =
    position === 'before'
      ? rect.top + rect.height * 0.25
      : position === 'after'
        ? rect.top + rect.height * 0.75
        : rect.top + rect.height / 2;
  return { x: rect.left + rect.width / 2, y };
}

function pointer(
  target: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  point: Point,
  init: PointerEventInit = {},
): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerup' || type === 'pointercancel' ? 0 : 1,
      clientX: point.x,
      clientY: point.y,
      ...init,
    }),
  );
}

function pointerDownOn(button: HTMLElement): Point {
  const point = centerOf(button);
  pointer(button, 'pointerdown', point);
  return point;
}

function pointerMoveTo(
  target: Element,
  position: 'before' | 'after' | 'center' = 'center',
): Point {
  const point = dropPoint(target, position);
  pointer(document, 'pointermove', point);
  return point;
}

function pointerUpAt(point: Point): void {
  pointer(document, 'pointerup', point);
}

function dragFieldTo(
  source: HTMLElement,
  target: Element,
  position: 'before' | 'after' | 'center' = 'center',
): void {
  pointerDownOn(source);
  pointerUpAt(pointerMoveTo(target, position));
}

function outsideBox(): HTMLElement {
  const outside = document.createElement('div');
  outside.style.position = 'fixed';
  outside.style.insetBlockStart = '0';
  outside.style.insetInlineStart = '0';
  outside.style.inlineSize = '24px';
  outside.style.blockSize = '24px';
  outside.style.zIndex = '99999';
  outside.setAttribute('aria-hidden', 'true');
  document.body.append(outside);
  return outside;
}

describe('PivotFieldChooser — ARIA dan struktur', () => {
  it('dialog role, aria-labelledby, judul, dan semua field tabbable', () => {
    const { chooser, container } = mount();
    const dialog = chooser.element;
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const labelledBy = dialog.getAttribute('aria-labelledby');
    expect(labelledBy).toBeTruthy();
    if (!labelledBy) return;
    expect(document.getElementById(labelledBy)?.textContent).toBe(
      'Field chooser',
    );

    const buttons = fieldButtons(container);
    expect(buttons).toHaveLength(BASE_FIELDS.length);
    for (const button of buttons) {
      expect(button.tagName).toBe('BUTTON');
      expect(button.type).toBe('button');
      expect(button.tabIndex).toBe(0);
      button.focus();
      expect(document.activeElement).toBe(button);
    }
  });

  it('tombol field, area, dan region status memiliki nama aksesibel bermakna', async () => {
    const { container } = mount({
      fields: [
        { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
        { id: 'kosong', dataField: 'kosong', caption: '   ', area: 'column' },
      ],
    });
    const buttons = fieldButtons(container);
    expect(buttons.map((button) => button.textContent)).toEqual([
      'Wilayah',
      'kosong',
    ]);
    for (const button of buttons) {
      expect((button.textContent ?? '').trim().length).toBeGreaterThan(0);
      expect(button.tagName).toBe('BUTTON');
    }
    for (const section of [
      ...container.querySelectorAll<HTMLElement>('.sui-pivot__chooser-area'),
    ]) {
      const heading = document.getElementById(
        section.getAttribute('aria-labelledby') ?? '',
      );
      expect((heading?.textContent ?? '').trim().length).toBeGreaterThan(0);
    }
    const status = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-status',
    );
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.getAttribute('aria-label')).toBe('Status field chooser');

    // Caption kosong jatuh ke id field sehingga tombol tetap bernama; axe
    // memastikan tidak muncul pelanggaran nama tombol.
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

  it('mengelompokkan field per area sesuai urutan array', () => {
    const { container } = mount();
    const sections = [
      ...container.querySelectorAll<HTMLElement>('.sui-pivot__chooser-area'),
    ];
    expect(sections.map((section) => section.dataset['area'])).toEqual([
      'row',
      'column',
      'data',
      'filter',
      'hidden',
    ]);
    expect(
      sections.map(
        (section) =>
          section.querySelector('.sui-pivot__chooser-area-title')?.textContent,
      ),
    ).toEqual(['Baris', 'Kolom', 'Data', 'Filter', 'Tersembunyi']);
    for (const section of sections) {
      const labelledBy = section.getAttribute('aria-labelledby');
      expect(labelledBy).toBeTruthy();
      if (!labelledBy) continue;
      expect(
        section.querySelector(`#${CSS.escape(labelledBy)}`),
      ).not.toBeNull();
    }
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(areaIds(container, 'column')).toEqual(['year']);
    expect(areaIds(container, 'data')).toEqual(['amount']);
    expect(areaIds(container, 'filter')).toEqual(['channel']);
    expect(areaIds(container, 'hidden')).toEqual(['store']);
    expect(fieldButton(container, 'region').textContent).toBe('Wilayah');
  });

  it('area kosong menampilkan teks kosong, bukan list', () => {
    const fields: readonly PivotField[] = [
      { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
      {
        id: 'amount',
        dataField: 'amount',
        caption: 'Penjualan',
        area: 'data',
      },
    ];
    const { container } = mount({ fields });
    const column = container.querySelector(
      '.sui-pivot__chooser-area[data-area="column"]',
    );
    expect(column?.textContent).toContain('Tidak ada field.');
    expect(areaIds(container, 'column')).toEqual([]);
    expect(areaIds(container, 'row')).toEqual(['region']);
  });
});

describe('PivotFieldChooser — keyboard pindah area', () => {
  it('Alt+Panah Kanan memindah area, onChange menerima array baru', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    press(region, 'ArrowRight', { altKey: true });

    expect(areaIds(container, 'row')).toEqual(['city']);
    expect(areaIds(container, 'column')).toEqual(['year', 'region']);
    expect(changes).toHaveLength(1);
    const next = changesOf(changes);
    expect(next).not.toBe(BASE_FIELDS);
    expect(next.find((field) => field.id === 'region')?.area).toBe('column');
    expect(BASE_FIELDS.find((field) => field.id === 'region')?.area).toBe(
      'row',
    );
    expect(next.find((field) => field.id === 'region')).not.toBe(
      BASE_FIELDS[0],
    );
    expect(document.activeElement).toBe(fieldButton(container, 'region'));
  });

  it('Alt+Panah Kiri berputar ke hidden, dari hidden kembali ke row', () => {
    const { container, changes, state } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    press(region, 'ArrowLeft', { altKey: true });
    expect(areaIds(container, 'hidden')).toEqual(['store', 'region']);
    expect(areaIds(container, 'row')).toEqual(['city']);

    const store = fieldButton(container, 'store');
    store.focus();
    press(store, 'ArrowRight', { altKey: true });
    expect(areaIds(container, 'hidden')).toEqual(['region']);
    expect(areaIds(container, 'row')).toEqual(['city', 'store']);
    expect(changes).toHaveLength(2);
    expect(state.closed).toBe(0);
    expect(document.activeElement).toBe(fieldButton(container, 'store'));
  });

  it('Alt+Panah Kanan dari filter pindah ke hidden', () => {
    const { container, changes } = mount();
    const channel = fieldButton(container, 'channel');
    channel.focus();
    press(channel, 'ArrowRight', { altKey: true });
    expect(areaIds(container, 'filter')).toEqual([]);
    expect(areaIds(container, 'hidden')).toEqual(['store', 'channel']);
    expect(changes).toHaveLength(1);
  });

  it('Panah tanpa Alt tidak memindah area', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    press(region, 'ArrowRight');
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(changes).toHaveLength(0);
  });
});

describe('PivotFieldChooser — keyboard urutan', () => {
  it('Panah Atas/Bawah menggeser urutan di area yang sama', () => {
    const { container, changes } = mount();
    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'ArrowUp');
    expect(areaIds(container, 'row')).toEqual(['city', 'region']);
    expect(changes).toHaveLength(1);
    expect(changesOf(changes)).not.toBe(BASE_FIELDS);
    expect(document.activeElement).toBe(fieldButton(container, 'city'));

    press(fieldButton(container, 'city'), 'ArrowDown');
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(changes).toHaveLength(2);
    expect(document.activeElement).toBe(fieldButton(container, 'city'));
  });

  it('geser di batas area adalah no-op tanpa onChange dan memberi status', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    press(region, 'ArrowUp');
    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(statusText(container)).toContain('tidak berubah');
    expect(document.activeElement).toBe(region);

    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'ArrowDown');
    expect(changes).toHaveLength(0);
  });

  it('Ctrl/Panah atau Alt+Panah Atas tidak menggeser urutan', () => {
    const { container, changes } = mount();
    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'ArrowUp', { ctrlKey: true });
    press(city, 'ArrowUp', { altKey: true });
    press(city, 'ArrowUp', { metaKey: true });
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(changes).toHaveLength(0);
  });

  it('keydown pada dialog di luar tombol field diabaikan', () => {
    const { container, changes } = mount();
    press(
      container.querySelector('.sui-pivot__chooser-title') ?? container,
      'ArrowDown',
    );
    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
  });
});

describe('PivotFieldChooser — validasi dan aksi tidak sah', () => {
  it('memindah measure terakhir keluar data ditolak tanpa onChange', () => {
    const { container, changes } = mount();
    const amount = fieldButton(container, 'amount');
    amount.focus();
    press(amount, 'ArrowRight', { altKey: true });
    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'data')).toEqual(['amount']);
    expect(areaIds(container, 'filter')).toEqual(['channel']);
    expect(statusText(container)).toContain('Minimal satu field area "data"');
    expect(document.activeElement).toBe(amount);
  });

  it('melebihi 10 level ditolak tanpa onChange', () => {
    const rows: readonly PivotField[] = Array.from({ length: 10 }, (_, i) => ({
      id: `r${i}`,
      dataField: `r${i}`,
      caption: `R${i}`,
      area: 'row' as const,
    }));
    const fields: readonly PivotField[] = [
      ...rows,
      { id: 'h', dataField: 'h', caption: 'H', area: 'hidden' },
      {
        id: 'amount',
        dataField: 'amount',
        caption: 'Penjualan',
        area: 'data',
      },
    ];
    const { container, changes } = mount({ fields });
    const hidden = fieldButton(container, 'h');
    hidden.focus();
    press(hidden, 'ArrowRight', { altKey: true });
    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'hidden')).toEqual(['h']);
    expect(statusText(container)).toContain(
      'Level baris+kolom melebihi batas 10',
    );
  });
});

describe('PivotFieldChooser — Escape, update, destroy', () => {
  it('Escape menyembunyikan dialog dan memanggil onClose sekali', () => {
    const { chooser, container, changes, state } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    press(region, 'Escape');
    expect(chooser.element.hidden).toBe(true);
    expect(state.closed).toBe(1);
    expect(changes).toHaveLength(0);
    expect(chooser.element.isConnected).toBe(true);

    press(chooser.element, 'Escape');
    expect(state.closed).toBe(1);

    chooser.update(BASE_FIELDS);
    expect(chooser.element.hidden).toBe(false);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(state.closed).toBe(1);
  });

  it('Escape tanpa onClose tetap menyembunyikan dialog', () => {
    const chooser = createPivotFieldChooser({
      fields: BASE_FIELDS,
      onChange: () => {},
    });
    const container = document.createElement('div');
    container.append(chooser.element);
    document.body.append(container);
    mounted.push({ chooser, container });
    press(chooser.element, 'Escape');
    expect(chooser.element.hidden).toBe(true);
  });

  it('update menyegarkan daftar dan mempertahankan fokus field', () => {
    const { chooser, container, changes } = mount();
    const city = fieldButton(container, 'city');
    city.focus();
    const nextFields: readonly PivotField[] = [
      { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
      {
        id: 'amount',
        dataField: 'amount',
        caption: 'Penjualan',
        area: 'data',
      },
      { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
    ];
    chooser.update(nextFields);
    expect(chooser.element.hidden).toBe(false);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(areaIds(container, 'column')).toEqual([]);
    expect(areaIds(container, 'hidden')).toEqual([]);
    expect(
      container.querySelector('.sui-pivot__chooser-area[data-area="hidden"]')
        ?.textContent,
    ).toContain('Tidak ada field.');
    expect(document.activeElement).toBe(fieldButton(container, 'city'));
    expect(changes).toHaveLength(0);
  });

  it('update yang menghapus field fokus tidak error', () => {
    const { chooser, container } = mount();
    const city = fieldButton(container, 'city');
    city.focus();
    chooser.update([
      { id: 'region', dataField: 'region', caption: 'Wilayah', area: 'row' },
      {
        id: 'amount',
        dataField: 'amount',
        caption: 'Penjualan',
        area: 'data',
      },
    ]);
    expect(areaIds(container, 'row')).toEqual(['region']);
    expect(document.activeElement).not.toBe(city);
  });

  it('destroy melepas elemen dan listener, idempoten', () => {
    const { chooser, container, changes } = mount();
    const region = fieldButton(container, 'region');
    region.focus();
    chooser.destroy();
    expect(chooser.element.isConnected).toBe(false);
    expect(chooser.element.childElementCount).toBe(0);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    chooser.update(BASE_FIELDS);
    expect(changes).toHaveLength(0);
    press(region, 'ArrowUp');
    expect(changes).toHaveLength(0);
    expect(() => {
      chooser.destroy();
    }).not.toThrow();
  });

  it('memakai dokumen yang diberikan opsi document', () => {
    const otherDocument = document.implementation.createHTMLDocument('lain');
    const changes: (readonly PivotField[])[] = [];
    const chooser = createPivotFieldChooser({
      fields: BASE_FIELDS,
      onChange: (next) => {
        changes.push(next);
      },
      document: otherDocument,
    });
    otherDocument.body.append(chooser.element);
    mounted.push({ chooser, container: chooser.element });
    expect(otherDocument.querySelector('[role="dialog"]')).toBe(
      chooser.element,
    );
    expect(
      otherDocument.querySelector('.sui-pivot__chooser-title')?.textContent,
    ).toBe('Field chooser');
    const region = fieldButton(chooser.element, 'region');
    press(region, 'ArrowRight', { altKey: true });
    expect(changes).toHaveLength(1);
    expect(areaIds(chooser.element, 'column')).toEqual(['year', 'region']);
  });
});

describe('PivotFieldChooser — modal dan focus trap', () => {
  it('fokus awal dialog terbuka ke field pertama', async () => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Buka field chooser';
    document.body.append(trigger);
    trigger.focus();

    const { container } = mount();
    await Promise.resolve();
    expect(document.activeElement).toBe(fieldButton(container, 'region'));
    expect(document.activeElement).not.toBe(trigger);
    trigger.remove();
  });

  it('Tab dari elemen terakhir kembali ke pertama, Shift+Tab sebaliknya', async () => {
    const { container } = mount();
    await Promise.resolve();
    const region = fieldButton(container, 'region');
    const city = fieldButton(container, 'city');
    const store = fieldButton(container, 'store');

    store.focus();
    press(store, 'Tab');
    expect(document.activeElement).toBe(region);

    press(region, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(store);

    region.focus();
    press(region, 'Tab');
    expect(document.activeElement).toBe(city);

    press(city, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(region);
  });

  it('fokus yang dipindah ke luar dialog ditarik kembali ke field pertama', async () => {
    const { container } = mount();
    await Promise.resolve();
    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'Luar dialog';
    document.body.append(outside);

    outside.focus();
    expect(container.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(fieldButton(container, 'region'));
    outside.remove();
  });

  it('Escape menutup dialog dan mengembalikan fokus ke pemicu', async () => {
    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.textContent = 'Pemicu';
    document.body.append(trigger);
    trigger.focus();

    const { chooser, container, state } = mount();
    await Promise.resolve();
    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'Escape');

    expect(chooser.element.hidden).toBe(true);
    expect(state.closed).toBe(1);
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('klik di luar menutup hanya saat dialog terbuka, klik di dalam tidak', async () => {
    const { chooser, container, state } = mount();
    await Promise.resolve();
    const title = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-title',
    );
    if (!title) throw new Error('Judul dialog tidak ditemukan.');
    title.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
      }),
    );
    expect(chooser.element.hidden).toBe(false);
    expect(state.closed).toBe(0);

    const outside = outsideBox();
    pointer(outside, 'pointerdown', centerOf(outside));
    expect(chooser.element.hidden).toBe(true);
    expect(state.closed).toBe(1);

    pointer(outside, 'pointerdown', centerOf(outside));
    expect(state.closed).toBe(1);
    outside.remove();
  });

  it('dialog tanpa field memfokuskan dialog dan Tab tetap di dalam', async () => {
    const { chooser } = mount({ fields: [] });
    await Promise.resolve();
    expect(document.activeElement).toBe(chooser.element);

    press(chooser.element, 'Tab');
    expect(document.activeElement).toBe(chooser.element);
    press(chooser.element, 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe(chooser.element);
  });
});

describe('PivotFieldChooser — drag dan drop', () => {
  it('drag antar-area memindah field ke akhir area tujuan dan memperbarui DOM', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    const year = fieldButton(container, 'year');

    pointerDownOn(region);
    const targetPoint = pointerMoveTo(year);
    expect(
      region.classList.contains('sui-pivot__chooser-field--dragging'),
    ).toBe(true);
    expect(region.dataset['dragging']).toBe('true');
    const column = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-area[data-area="column"]',
    );
    expect(
      column?.classList.contains('sui-pivot__chooser-area--drop-target'),
    ).toBe(true);
    expect(column?.dataset['dropTarget']).toBe('true');
    expect(changes).toHaveLength(0);

    pointerUpAt(targetPoint);
    expect(areaIds(container, 'row')).toEqual(['city']);
    expect(areaIds(container, 'column')).toEqual(['year', 'region']);
    expect(changes).toHaveLength(1);
    const next = changesOf(changes);
    expect(next.find((field) => field.id === 'region')?.area).toBe('column');
    expect(areaIds(container, 'data')).toEqual(['amount']);
    expect(statusText(container)).toBe(
      'Field Wilayah dipindah ke area Kolom, posisi 2.',
    );
    const updatedColumn = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-area[data-area="column"]',
    );
    expect(
      updatedColumn?.classList.contains('sui-pivot__chooser-area--drop-target'),
    ).toBe(false);
    expect(updatedColumn?.dataset['dropTarget']).toBeUndefined();
    expect(
      fieldButton(container, 'region').classList.contains(
        'sui-pivot__chooser-field--dragging',
      ),
    ).toBe(false);
  });

  it('drag di dalam area mengurutkan ulang field', () => {
    const { container, changes } = mount();
    const city = fieldButton(container, 'city');
    const region = fieldButton(container, 'region');

    pointerDownOn(city);
    const targetPoint = pointerMoveTo(region, 'before');
    const item = region.closest<HTMLElement>('.sui-pivot__chooser-item');
    expect(item?.dataset['dropPosition']).toBe('before');
    expect(
      item?.classList.contains('sui-pivot__chooser-item--drop-before'),
    ).toBe(true);
    expect(changes).toHaveLength(0);

    pointerUpAt(targetPoint);
    expect(areaIds(container, 'row')).toEqual(['city', 'region']);
    expect(changes).toHaveLength(1);
    const next = changesOf(changes);
    expect(
      next.filter((field) => field.area === 'row').map((field) => field.id),
    ).toEqual(['city', 'region']);
    expect(statusText(container)).toBe(
      'Field Kota dipindah ke posisi 1 di area Baris.',
    );
    expect(container.querySelector('[data-drop-position]')).toBeNull();
    expect(document.activeElement).toBe(fieldButton(container, 'city'));
  });

  it('drag yang melanggar validasi tidak memanggil onChange dan memberi status', () => {
    const { container, changes } = mount();
    dragFieldTo(
      fieldButton(container, 'amount'),
      fieldButton(container, 'year'),
    );

    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'data')).toEqual(['amount']);
    expect(areaIds(container, 'column')).toEqual(['year']);
    expect(statusText(container)).toContain('Minimal satu field area "data"');
    expect(container.querySelector('[data-drop-target]')).toBeNull();
    expect(container.querySelector('[data-drop-position]')).toBeNull();
  });

  it('drag ke luar dialog dibatalkan dan click setelah drag ditekan', () => {
    const { container, changes } = mount();
    let clicks = 0;
    container.addEventListener('click', () => {
      clicks += 1;
    });
    const region = fieldButton(container, 'region');
    const outside = outsideBox();

    pointerDownOn(region);
    const point = centerOf(outside);
    pointer(document, 'pointermove', point);
    pointerUpAt(point);

    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(statusText(container)).toBe(
      'Drag dibatalkan: area tujuan tidak ditemukan.',
    );

    const suppressed = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
    });
    region.dispatchEvent(suppressed);
    expect(suppressed.defaultPrevented).toBe(true);
    expect(clicks).toBe(0);

    pointerDownOn(region);
    pointerUpAt(centerOf(region));
    region.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true }),
    );
    expect(clicks).toBe(1);
    outside.remove();
  });

  it('pointercancel membatalkan drag tanpa onChange', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    const year = fieldButton(container, 'year');

    pointerDownOn(region);
    const targetPoint = pointerMoveTo(year);
    expect(container.querySelector('[data-drop-target]')).not.toBeNull();
    pointer(document, 'pointercancel', targetPoint);

    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    expect(statusText(container)).toBe('Drag dibatalkan.');
    expect(container.querySelector('[data-drop-target]')).toBeNull();
  });

  it('tombol non-utama dan pointerup tanpa gerakan tidak memulai drag', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    const start = centerOf(region);

    pointer(region, 'pointerdown', start, { button: 2 });
    pointer(document, 'pointermove', { x: start.x + 20, y: start.y + 20 });
    expect(
      region.classList.contains('sui-pivot__chooser-field--dragging'),
    ).toBe(false);
    expect(container.querySelector('[data-drop-target]')).toBeNull();

    pointer(region, 'pointerdown', start);
    pointerUpAt(start);
    expect(changes).toHaveLength(0);
    expect(statusText(container)).toBe('');
  });

  it('drag dengan pointerId lain diabaikan saat drag berjalan', () => {
    const { container, changes } = mount();
    const region = fieldButton(container, 'region');
    const year = fieldButton(container, 'year');
    pointerDownOn(region);
    pointerMoveTo(year);
    pointer(document, 'pointermove', centerOf(year), { pointerId: 2 });
    pointer(document, 'pointerup', centerOf(year), { pointerId: 2 });
    expect(changes).toHaveLength(0);
    expect(areaIds(container, 'row')).toEqual(['region', 'city']);
    pointerUpAt(centerOf(year));
    expect(changes).toHaveLength(1);
    expect(areaIds(container, 'column')).toEqual(['year', 'region']);
  });
});

describe('PivotFieldChooser — live region', () => {
  it('status memiliki atribut live region dan tidak spam selama drag', () => {
    const { container, changes } = mount();
    const status = container.querySelector<HTMLElement>(
      '.sui-pivot__chooser-status',
    );
    expect(status?.getAttribute('role')).toBe('status');
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(status?.getAttribute('aria-atomic')).toBe('true');

    const region = fieldButton(container, 'region');
    pointerDownOn(region);
    const point = pointerMoveTo(fieldButton(container, 'year'));
    pointer(document, 'pointermove', point);
    expect(status?.textContent).toBe('');
    expect(changes).toHaveLength(0);

    pointerUpAt(point);
    expect(status?.textContent).toBe(
      'Field Wilayah dipindah ke area Kolom, posisi 2.',
    );
    expect(changes).toHaveLength(1);
  });
});

describe('PivotFieldChooser — destroy listener global', () => {
  it('destroy melepas focus trap dan listener global drag', async () => {
    const { chooser, container, state } = mount();
    await Promise.resolve();
    const region = fieldButton(container, 'region');
    pointerDownOn(region);
    const point = pointerMoveTo(fieldButton(container, 'year'));
    chooser.destroy();

    expect(() => {
      pointer(document, 'pointermove', { x: point.x + 5, y: point.y + 5 });
      pointerUpAt(point);
    }).not.toThrow();
    expect(container.querySelector('[data-drop-target]')).toBeNull();

    const outside = document.createElement('button');
    outside.type = 'button';
    outside.textContent = 'Luar';
    document.body.append(outside);
    outside.focus();
    expect(document.activeElement).toBe(outside);

    const tab = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);

    pointer(outside, 'pointerdown', centerOf(outside));
    expect(state.closed).toBe(0);
    outside.remove();
  });
});

describe('PivotFieldChooser — axe', () => {
  it('dialog modal terbuka tidak punya pelanggaran axe critical/serious', async () => {
    const { container } = mount();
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

  it('tidak ada pelanggaran axe critical/serious sebelum dan sesudah aksi', async () => {
    const { container } = mount();
    const city = fieldButton(container, 'city');
    city.focus();
    press(city, 'ArrowUp');
    press(fieldButton(container, 'region'), 'ArrowRight', { altKey: true });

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

import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type {
  PivotField,
  PivotStateStoringOptions,
} from '../../src/api/types.js';
import { buildPivotCube, type PivotCube } from '../../src/data/cube.js';
import {
  DEFAULT_PIVOT_STATE_STORAGE_KEY,
  serializePivotStoredExpansion,
} from '../../src/view/pivot-grid-state.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser persistensi state ekspansi renderer PivotGrid (PV-011 bagian 2).
 *
 * Fokus berkas ini adalah kontrak yang terlihat dari luar: format JSON
 * tersimpan, titik restore sebelum render pertama, presedensi terhadap opsi
 * pemanggil, debounce/flush, dan fallback aman saat storage rusak/tidak
 * tersedia. Detail murni state ekspansi diuji di
 * `pivot-grid-expand.browser.test.ts`.
 */

interface Order {
  readonly region?: string | null;
  readonly city?: string | null;
  readonly store?: string | null;
  readonly year?: string | null;
  readonly quarter?: string | null;
  readonly amount?: number | null;
}

const ORDER_FIELDS: readonly PivotField<Order>[] = [
  { id: 'region', dataField: 'region', caption: 'Region', area: 'row' },
  { id: 'city', dataField: 'city', caption: 'Kota', area: 'row' },
  { id: 'store', dataField: 'store', caption: 'Toko', area: 'row' },
  { id: 'year', dataField: 'year', caption: 'Tahun', area: 'column' },
  { id: 'quarter', dataField: 'quarter', caption: 'Kuartal', area: 'column' },
  { id: 'amount', dataField: 'amount', caption: 'Nilai', area: 'data' },
];

const ORDER_ROWS: readonly Order[] = [
  {
    region: 'A',
    city: 'X',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 1,
  },
  {
    region: 'A',
    city: 'X',
    store: 'S2',
    year: '2024',
    quarter: 'Q2',
    amount: 2,
  },
  {
    region: 'A',
    city: 'Y',
    store: 'S1',
    year: '2025',
    quarter: 'Q1',
    amount: 3,
  },
  {
    region: 'B',
    city: 'Z',
    store: 'S1',
    year: '2024',
    quarter: 'Q1',
    amount: 4,
  },
];

/** Layout penuh: 10 baris (3 level + subtotal + grand total), 6 kolom. */
const FULL_ROW_COUNT = 10;
const FULL_COLUMN_COUNT = 6;

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

let keySeq = 0;

/** Kunci unik per tes supaya peta `memory` tidak bocor antar kasus. */
function uniqueKey(prefix = 'sui-pivot-state-test'): string {
  keySeq += 1;
  return `${prefix}-${keySeq}`;
}

/** Opsi `stateStoring` aktif untuk salah satu backend. */
function storing(
  type: 'localStorage' | 'sessionStorage' | 'memory',
  storageKey: string,
  savingTimeout?: number,
): PivotStateStoringOptions {
  return savingTimeout === undefined
    ? { enabled: true, type, storageKey }
    : { enabled: true, type, storageKey, savingTimeout };
}

function mount(
  cube: PivotCube,
  options: Partial<Omit<PivotGridViewOptions, 'container' | 'cube'>> = {},
): { container: HTMLElement; view: PivotGridView } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView({
    container,
    cube,
    height: 800,
    width: 1600,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

function orderCube(): PivotCube {
  return buildPivotCube(ORDER_ROWS, ORDER_FIELDS);
}

function queryAll(root: ParentNode, selector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(selector)];
}

function bodyRows(view: PivotGridView): HTMLElement[] {
  return queryAll(view.element, '.sui-pivot__body [role="row"]');
}

function rowCount(view: PivotGridView): number {
  return bodyRows(view).length;
}

function columnCount(view: PivotGridView): number {
  const first = bodyRows(view)[0];
  if (first === undefined) return 0;
  return queryAll(first, '[role="gridcell"]').length;
}

function expandableHeader(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): HTMLElement | null {
  const key = JSON.stringify(path);
  return (
    queryAll(view.element, '[data-pivot-expandable="true"]').find(
      (element) =>
        element.dataset['pivotAxis'] === axis &&
        element.dataset['pivotPath'] === key,
    ) ?? null
  );
}

function ariaExpanded(
  view: PivotGridView,
  axis: 'row' | 'column',
  path: readonly string[],
): string | null {
  return (
    expandableHeader(view, axis, path)?.getAttribute('aria-expanded') ?? null
  );
}

function click(target: HTMLElement): void {
  target.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );
}

function toggleRow(view: PivotGridView, path: readonly string[]): void {
  click(expandableHeader(view, 'row', path) as HTMLElement);
}

function storedJson(key: string): Record<string, unknown> {
  const raw = window.localStorage.getItem(key);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

afterEach(() => {
  for (const { container, view } of mounted) {
    view.destroy();
    container.remove();
  }
  mounted.length = 0;
  window.localStorage.clear();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('PivotGridView — persistensi memory (PV-011 bagian 2)', () => {
  it('toggle tersimpan dan dipulihkan sebelum render pertama', () => {
    const storageKey = uniqueKey('memory');
    const first = mount(orderCube(), {
      stateStoring: storing('memory', storageKey),
    });
    expect(rowCount(first.view)).toBe(FULL_ROW_COUNT);

    toggleRow(first.view, ['A']);
    expect(rowCount(first.view)).toBe(5);
    // Destroy = flush: state tertunda ditulis sebelum instance dilepas.
    first.view.destroy();
    first.container.remove();

    const second = mount(orderCube(), {
      stateStoring: storing('memory', storageKey),
    });
    // Belum ada interaksi apa pun di instance kedua, tetapi render pertama
    // sudah memakai state tersimpan (restore di konstruktor).
    expect(rowCount(second.view)).toBe(5);
    expect(columnCount(second.view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(second.view, 'row', ['A'])).toBe('false');
    expect(expandableHeader(second.view, 'row', ['A', 'X'])).toBeNull();
  });

  it('state tersimpan menang atas expandAll tetapi tidak atas layoutOptions', () => {
    const storageKey = uniqueKey('precedence');
    const first = mount(orderCube(), {
      expandAll: false,
      stateStoring: storing('memory', storageKey),
    });
    // Tanpa state tersimpan, expandAll false = semua kolaps.
    expect(rowCount(first.view)).toBe(3);
    toggleRow(first.view, ['A']);
    first.view.destroy();
    first.container.remove();

    // Dengan state tersimpan, restore menang atas expandAll false.
    const restored = mount(orderCube(), {
      expandAll: false,
      stateStoring: storing('memory', storageKey),
    });
    expect(rowCount(restored.view)).toBe(5);
    expect(ariaExpanded(restored.view, 'row', ['A'])).toBe('true');
  });
});

describe('PivotGridView — persistensi Web Storage (PV-011 bagian 2)', () => {
  it('localStorage menyimpan format version + path grup, bukan baris flatten', () => {
    const storageKey = uniqueKey('local');
    const first = mount(orderCube(), {
      fields: ORDER_FIELDS,
      stateStoring: storing('localStorage', storageKey),
    });
    toggleRow(first.view, ['A']);
    first.view.destroy();

    const raw = window.localStorage.getItem(storageKey) as string;
    const stored = JSON.parse(raw) as Record<string, unknown>;
    // Format serialisasi PV-016 bagian 2: versi 1 dengan `fields` berisi state
    // field aktif (bukan `[]`); renderer mode cube tetap menyimpan definisi
    // field yang diberikan pemanggil.
    expect(Object.keys(stored)).toEqual([
      'version',
      'fields',
      'expandedRows',
      'expandedColumns',
    ]);
    expect(stored['version']).toBe(1);
    expect(stored['fields']).toEqual([
      { id: 'region', area: 'row' },
      { id: 'city', area: 'row' },
      { id: 'store', area: 'row' },
      { id: 'year', area: 'column' },
      { id: 'quarter', area: 'column' },
      { id: 'amount', area: 'data' },
    ]);
    // Yang disimpan adalah path GRUP (A/X, A/Y, B, B/Z), bukan leaf
    // (S1/S2) maupun baris subtotal hasil flatten.
    expect(stored['expandedRows']).toEqual([
      ['A', 'X'],
      ['A', 'Y'],
      ['B'],
      ['B', 'Z'],
    ]);
    expect(stored['expandedColumns']).toEqual([['2024'], ['2025']]);
    expect(raw).not.toContain('S1');
    expect(raw).not.toContain('grand-total');

    const second = mount(orderCube(), {
      stateStoring: storing('localStorage', storageKey),
    });
    expect(rowCount(second.view)).toBe(5);
    expect(ariaExpanded(second.view, 'row', ['A'])).toBe('false');
    expect(ariaExpanded(second.view, 'row', ['B'])).toBe('true');
  });

  it('payload lama tanpa fields tetap dapat dipulihkan', () => {
    const storageKey = uniqueKey('legacy');
    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        expandedRows: [['A', 'X'], ['A', 'Y'], ['B'], ['B', 'Z']],
        expandedColumns: [['2024'], ['2025']],
      }),
    );

    const { view } = mount(orderCube(), {
      fields: ORDER_FIELDS,
      stateStoring: storing('localStorage', storageKey),
    });
    expect(rowCount(view)).toBe(5);
    expect(ariaExpanded(view, 'row', ['A'])).toBe('false');
    expect(ariaExpanded(view, 'row', ['B'])).toBe('true');

    // Payload lama tidak membawa overlay fields; definisi dari opsi dipakai
    // apa adanya dan penulisan berikutnya memakai bentuk baru dengan fields
    // aktif (bukan `[]`).
    toggleRow(view, ['B']);
    view.destroy();
    const stored = storedJson(storageKey);
    expect(stored['version']).toBe(1);
    expect(stored['fields']).toEqual([
      { id: 'region', area: 'row' },
      { id: 'city', area: 'row' },
      { id: 'store', area: 'row' },
      { id: 'year', area: 'column' },
      { id: 'quarter', area: 'column' },
      { id: 'amount', area: 'data' },
    ]);
  });

  it('sessionStorage menyimpan dan memulihkan state per poros', () => {
    const storageKey = uniqueKey('session');
    const first = mount(orderCube(), {
      stateStoring: storing('sessionStorage', storageKey),
    });
    toggleRow(first.view, ['B']);
    click(expandableHeader(first.view, 'column', ['2025']) as HTMLElement);
    expect(rowCount(first.view)).toBe(8);
    expect(columnCount(first.view)).toBe(5);
    first.view.destroy();

    const stored = JSON.parse(
      window.sessionStorage.getItem(storageKey) as string,
    ) as Record<string, unknown>;
    expect(stored['expandedRows']).toEqual([
      ['A'],
      ['A', 'X'],
      ['A', 'Y'],
      ['B', 'Z'],
    ]);
    expect(stored['expandedColumns']).toEqual([['2024']]);
    // localStorage tidak ikut terisi: backend benar-benar terpisah.
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    const second = mount(orderCube(), {
      stateStoring: storing('sessionStorage', storageKey),
    });
    expect(rowCount(second.view)).toBe(8);
    expect(columnCount(second.view)).toBe(5);
    expect(ariaExpanded(second.view, 'row', ['B'])).toBe('false');
    expect(ariaExpanded(second.view, 'column', ['2025'])).toBe('false');
  });

  it('storageKey dan type default dipakai saat tidak diisi', () => {
    const first = mount(orderCube(), {
      // Tanpa `storageKey` dan tanpa `type`: default localStorage + kunci baku.
      stateStoring: { enabled: true },
    });
    toggleRow(first.view, ['A']);
    first.view.destroy();

    expect(
      window.localStorage.getItem(DEFAULT_PIVOT_STATE_STORAGE_KEY),
    ).not.toBe(null);

    const second = mount(orderCube(), {
      stateStoring: { enabled: true },
    });
    expect(rowCount(second.view)).toBe(5);
  });
});

describe('PivotGridView — jadwal penulisan (PV-011 bagian 2)', () => {
  it('banyak toggle cepat hanya menghasilkan satu penulisan (debounce)', async () => {
    const spy = vi.spyOn(Storage.prototype, 'setItem');
    const storageKey = uniqueKey('debounce');
    const { view } = mount(orderCube(), {
      stateStoring: storing('localStorage', storageKey, 60),
    });

    // Empat toggle beruntun: A tutup, A buka, B tutup, B buka.
    toggleRow(view, ['A']);
    toggleRow(view, ['A']);
    toggleRow(view, ['B']);
    toggleRow(view, ['B']);
    expect(spy).not.toHaveBeenCalled();
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    await new Promise((resolve) => setTimeout(resolve, 160));
    expect(spy).toHaveBeenCalledTimes(1);

    // Nilai yang tertulis adalah state akhir (semua grup terbuka lagi). Urutan
    // array mengikuti riwayat toggle, jadi dibandingkan sebagai himpunan path.
    const stored = storedJson(storageKey);
    const rows = (stored['expandedRows'] as string[][]).map((path) =>
      path.join('/'),
    );
    expect([...rows].sort()).toEqual(['A', 'A/X', 'A/Y', 'B', 'B/Z']);
    expect(stored['expandedColumns']).toEqual([['2024'], ['2025']]);
    expect(view.element.isConnected).toBe(true);
  });

  it('destroy() menulis state tertunda segera (flush)', () => {
    const storageKey = uniqueKey('flush');
    const { view } = mount(orderCube(), {
      // Jeda sangat panjang: tanpa flush, timer tidak akan pernah menulis.
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    toggleRow(view, ['A']);
    expect(window.localStorage.getItem(storageKey)).toBeNull();

    view.destroy();
    const stored = storedJson(storageKey);
    expect(stored['expandedRows']).toEqual([
      ['A', 'X'],
      ['A', 'Y'],
      ['B'],
      ['B', 'Z'],
    ]);
  });

  it('update() yang mereset state menyimpan state baru, bukan state lama', () => {
    const storageKey = uniqueKey('update-reset');
    const { view } = mount(orderCube(), {
      stateStoring: storing('localStorage', storageKey, 10000),
    });
    toggleRow(view, ['A']);
    // Update layout mereset state ekspansi; render + penulisan state baru
    // menggantikan state lama yang masih tertunda.
    view.update({ layoutOptions: { expandedRows: [] } });
    view.destroy();

    const stored = storedJson(storageKey);
    expect(stored['expandedRows']).toEqual([]);
    expect(stored['expandedColumns']).toEqual([['2024'], ['2025']]);

    const restored = mount(orderCube(), {
      stateStoring: storing('localStorage', storageKey),
    });
    expect(rowCount(restored.view)).toBe(3);
    expect(columnCount(restored.view)).toBe(FULL_COLUMN_COUNT);
    expect(ariaExpanded(restored.view, 'row', ['A'])).toBe('false');
  });

  it('update({ stateStoring }) menulis state ke backend lama lalu pindah backend', () => {
    const firstKey = uniqueKey('switch-a');
    const secondKey = uniqueKey('switch-b');
    const { view } = mount(orderCube(), {
      stateStoring: storing('localStorage', firstKey, 10000),
    });
    toggleRow(view, ['A']);

    view.update({ stateStoring: storing('localStorage', secondKey, 10000) });
    // State tertunda dari backend lama ikut ditulis saat pegangan diganti.
    expect(window.localStorage.getItem(firstKey)).not.toBeNull();
    expect(window.localStorage.getItem(secondKey)).toBeNull();

    toggleRow(view, ['B']);
    view.destroy();
    const stored = storedJson(secondKey);
    expect(stored['expandedRows']).toEqual([
      ['A', 'X'],
      ['A', 'Y'],
      ['B', 'Z'],
    ]);

    // Instance baru dari backend baru melihat kedua grup kolaps.
    const restored = mount(orderCube(), {
      stateStoring: storing('localStorage', secondKey),
    });
    expect(rowCount(restored.view)).toBe(3);
    expect(ariaExpanded(restored.view, 'row', ['A'])).toBe('false');
    expect(ariaExpanded(restored.view, 'row', ['B'])).toBe('false');
  });
});

describe('PivotGridView — fallback saat state/storage bermasalah (PV-011 bagian 2)', () => {
  it('JSON rusak, versi berbeda, atau bentuk salah memakai state default', () => {
    const storageKey = uniqueKey('corrupt');
    const invalid: readonly string[] = [
      '{bukan json',
      'null',
      '42',
      '"teks"',
      '{"version":2,"expandedRows":[],"expandedColumns":[]}',
      '{"version":1,"expandedRows":{},"expandedColumns":[]}',
      '{"version":1,"expandedRows":[["A",1]],"expandedColumns":[]}',
      '{"version":1,"expandedRows":"x","expandedColumns":[]}',
      '{"version":1,"expandedRows":[]}',
    ];

    for (const raw of invalid) {
      window.localStorage.setItem(storageKey, raw);
      const { container, view } = mount(orderCube(), {
        stateStoring: storing('localStorage', storageKey),
      });
      // State default (semua terbuka), bukan state kosong atau throw.
      expect(rowCount(view)).toBe(FULL_ROW_COUNT);
      expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);
      // Grid tetap bisa di-toggle dan menulis state valid setelahnya.
      expect(() => toggleRow(view, ['A'])).not.toThrow();
      expect(rowCount(view)).toBe(5);
      view.destroy();
      container.remove();
    }

    // Penulisan berikutnya mengganti data rusak dengan state valid.
    const stored = storedJson(storageKey);
    expect(stored['version']).toBe(1);
    expect(stored['expandedRows']).toEqual([
      ['A', 'X'],
      ['A', 'Y'],
      ['B'],
      ['B', 'Z'],
    ]);
  });

  it('storage yang melempar saat dibaca/ditulis tidak membuat renderer throw', () => {
    const storageKey = uniqueKey('throwing');
    const read = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('SecurityError: storage diblokir');
      });
    const write = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('QuotaExceededError');
      });

    let first: { container: HTMLElement; view: PivotGridView } | null = null;
    try {
      expect(() => {
        first = mount(orderCube(), {
          stateStoring: storing('localStorage', storageKey, 5),
        });
      }).not.toThrow();
      const view = (first as unknown as { view: PivotGridView }).view;
      expect(rowCount(view)).toBe(FULL_ROW_COUNT);

      // Toggle + destroy (flush) tetap aman meski tulis melempar.
      expect(() => {
        toggleRow(view, ['A']);
        view.destroy();
      }).not.toThrow();
      expect(read).toHaveBeenCalled();
      expect(write).toHaveBeenCalled();
    } finally {
      read.mockRestore();
      write.mockRestore();
    }

    // Instance berikutnya tetap berfungsi dengan state default.
    const second = mount(orderCube(), {
      stateStoring: storing('localStorage', storageKey),
    });
    expect(rowCount(second.view)).toBe(FULL_ROW_COUNT);
    expect(() => toggleRow(second.view, ['A'])).not.toThrow();
    expect(rowCount(second.view)).toBe(5);
  });

  it('akses properti localStorage yang melempar berarti persistensi nonaktif', () => {
    const storageKey = uniqueKey('blocked');
    const ownDescriptor = Object.getOwnPropertyDescriptor(
      window,
      'localStorage',
    );
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError: storage diblokir');
      },
    });
    try {
      const { view } = mount(orderCube(), {
        stateStoring: storing('localStorage', storageKey),
      });
      // Storage tidak tersedia: state default dipakai, toggle tetap berfungsi.
      expect(rowCount(view)).toBe(FULL_ROW_COUNT);
      expect(() => toggleRow(view, ['A'])).not.toThrow();
      expect(rowCount(view)).toBe(5);
      expect(() => view.destroy()).not.toThrow();
    } finally {
      if (ownDescriptor === undefined) {
        delete (window as unknown as { localStorage?: Storage }).localStorage;
      } else {
        Object.defineProperty(window, 'localStorage', ownDescriptor);
      }
    }
  });

  it('stateStoring nonaktif tidak membaca maupun menulis storage', () => {
    const storageKey = uniqueKey('disabled');
    // State tersimpan yang valid: kalau dibaca, baris akan kolaps.
    window.localStorage.setItem(
      storageKey,
      serializePivotStoredExpansion({
        version: 1,
        expandedRows: [],
        expandedColumns: [],
      }),
    );
    const rawBefore = window.localStorage.getItem(storageKey);

    const { view } = mount(orderCube(), {
      stateStoring: {
        enabled: false,
        type: 'localStorage',
        storageKey,
      },
    });
    expect(rowCount(view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(view)).toBe(FULL_COLUMN_COUNT);

    toggleRow(view, ['A']);
    view.destroy();
    // Tidak ada penulisan: nilai lama tetap utuh.
    expect(window.localStorage.getItem(storageKey)).toBe(rawBefore);
    expect(
      window.localStorage.getItem(DEFAULT_PIVOT_STATE_STORAGE_KEY),
    ).toBeNull();
  });
});

describe('PivotGridView — presedensi restore vs layoutOptions (PV-011 bagian 2)', () => {
  it('layoutOptions eksplisit tidak ditimpa hasil restore, poros lain tetap restore', () => {
    const storageKey = uniqueKey('explicit');
    // Bangun state tersimpan: A kolaps, 2025 kolaps, sisanya terbuka.
    const seed = mount(orderCube(), {
      stateStoring: storing('memory', storageKey),
    });
    toggleRow(seed.view, ['A']);
    click(expandableHeader(seed.view, 'column', ['2025']) as HTMLElement);
    seed.view.destroy();
    seed.container.remove();

    // expandedRows eksplisit kosong menang atas restore (3 baris, bukan 5);
    // expandedColumns tidak eksplisit sehingga memakai state tersimpan.
    const explicitRows = mount(orderCube(), {
      layoutOptions: { expandedRows: [] },
      stateStoring: storing('memory', storageKey),
    });
    expect(rowCount(explicitRows.view)).toBe(3);
    expect(ariaExpanded(explicitRows.view, 'row', ['A'])).toBe('false');
    expect(columnCount(explicitRows.view)).toBe(5);
    expect(ariaExpanded(explicitRows.view, 'column', ['2024'])).toBe('true');
    expect(ariaExpanded(explicitRows.view, 'column', ['2025'])).toBe('false');

    // Kedua poros eksplisit: restore tidak berpengaruh sama sekali.
    const explicitBoth = mount(orderCube(), {
      layoutOptions: {
        expandedRows: [['A'], ['A', 'X'], ['A', 'Y'], ['B'], ['B', 'Z']],
        expandedColumns: [],
      },
      stateStoring: storing('memory', storageKey),
    });
    expect(rowCount(explicitBoth.view)).toBe(FULL_ROW_COUNT);
    expect(columnCount(explicitBoth.view)).toBe(3);
    expect(ariaExpanded(explicitBoth.view, 'row', ['A'])).toBe('true');
    expect(ariaExpanded(explicitBoth.view, 'column', ['2024'])).toBe('false');
  });
});

describe('PivotGridView — a11y setelah restore (PV-011 bagian 2)', () => {
  it('tidak ada pelanggaran axe critical/serious pada grid hasil restore', async () => {
    const storageKey = uniqueKey('axe');
    const seed = mount(orderCube(), {
      stateStoring: storing('memory', storageKey),
    });
    toggleRow(seed.view, ['A']);
    click(expandableHeader(seed.view, 'column', ['2025']) as HTMLElement);
    seed.view.destroy();
    seed.container.remove();

    const { container, view } = mount(orderCube(), {
      stateStoring: storing('memory', storageKey),
    });
    expect(rowCount(view)).toBe(5);
    view.element.focus();
    await nextFrame();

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

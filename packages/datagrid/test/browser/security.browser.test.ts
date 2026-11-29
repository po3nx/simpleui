import { describe, expect, it } from 'vitest';
import '../../src/styles/grid.css';
import { normalizeColumnModel } from '../../src/model/columns.js';
import { createGridView } from '../../src/view/grid-view.js';
import { createRowRenderer } from '../../src/view/row-renderer.js';
import { exportCsv } from '../../src/data/export.js';
import { exportExcel } from '../../src/data/excel-export.js';
import { createStatePersistence } from '../../src/data/persistence.js';
import { createMemoryStorage } from '../../src/data/persistence-storage.js';
import { createGridStateStore } from '../../src/model/state.js';
import { applyGridFilter } from '../../src/data/filter.js';
import { setCellText } from '../../src/view/cell-renderer.js';

const PAYLOADS = [
  '<img src=x onerror="window.__xss=1">',
  '"><svg onload="window.__xss=1">',
  '<script>window.__xss=1</script>',
  'javascript:alert(1)',
  '=cmd|calc',
  '@SUM(1+1)',
  '\u0000\u001f',
  '&lt;b&gt;bukan html&lt;/b&gt;',
];

function decode(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

describe('security — rendering teks', () => {
  it('payload XSS di sel, caption, dan summary tetap teks', () => {
    const columns = normalizeColumnModel(
      PAYLOADS.map((payload, index) => ({
        dataField: `v${index}`,
        caption: payload,
      })),
    );
    const row = Object.fromEntries(
      PAYLOADS.map((payload, index) => [`v${index}`, payload]),
    );
    const container = document.createElement('div');
    container.style.width = '900px';
    container.style.height = '300px';
    document.body.append(container);
    const grid = createGridView({
      container,
      columns,
      rowCount: 1,
      rowHeight: 40,
      groupBy: [],
      summaryItems: [
        {
          column: 'v0',
          summaryType: 'count',
          customizeText: () => '<img src=x onerror="window.__xss=2">',
        },
      ],
      summaryRows: [row],
    });
    const renderer = createRowRenderer({
      gridElement: grid.element,
      viewportElement: grid.viewportElement,
      spacerElement: grid.spacerElement,
      rowsElement: grid.rowsElement,
      columns,
      rows: [row],
      keyOf: () => 1,
    });

    expect(container.querySelector('img, svg, script')).toBeNull();
    expect((window as { __xss?: number }).__xss).toBeUndefined();
    expect(grid.rowsElement.textContent).toContain('<img src=x');
    expect(grid.headerElement.textContent).toContain('<img src=x');

    renderer.dispose();
    grid.dispose();
    container.remove();
  });
});

describe('security — export', () => {
  it('CSV memberi prefix formula dan XLSX tidak menulis <f>', () => {
    const columns = normalizeColumnModel<Record<string, unknown>>([
      { dataField: 'name', caption: 'Nama' },
    ]);
    const rows = [{ name: '=cmd|calc' }];
    const csv = exportCsv({ rows, columns });
    expect(csv.content).toContain("'=cmd");

    const xlsx = exportExcel({ rows, columns });
    const text = decode(xlsx.content);
    expect(text).not.toContain('<f>');
    expect(text).toContain('=cmd|calc');
  });
});

describe('security — state', () => {
  it('menolak JSON korup/oversize tanpa melempar', () => {
    const storage = createMemoryStorage();
    const state = createGridStateStore();
    const errors: string[] = [];
    const persistence = createStatePersistence({
      key: 'state',
      state,
      storage,
      maxSize: 20,
      onError: (error) => errors.push(error.code),
    });
    storage.setItem('state', '{bukan json');
    expect(persistence.load()).toBe(false);
    expect(errors).toContain('SUI-DG-008');

    persistence.save();
    expect(persistence.load()).toBe(false);
    expect(errors).toContain('SUI-DG-008');
    persistence.dispose();
  });
});

describe('security — filter', () => {
  it('nilai filter berbahaya tidak dieksekusi', () => {
    const rows = [
      { id: 1, name: "x' OR 1=1" },
      { id: 2, name: 'Ani' },
    ];
    const filtered = applyGridFilter(rows, ['name', 'eq', "x' OR 1=1"]);
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.id).toBe(1);
  });
});

describe('security — fuzz deterministik', () => {
  it('teks acak tidak pernah menjadi node HTML', () => {
    let seed = 123456789;
    const random = (): number => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const alphabet =
      'abcdefghij=+-@<>"\'&/\\;\n\r\t0123456789 onerror javascript:';
    for (let index = 0; index < 60; index += 1) {
      const length = 1 + Math.floor(random() * 60);
      let payload = '';
      for (let char = 0; char < length; char += 1) {
        payload += alphabet[Math.floor(random() * alphabet.length)] ?? 'a';
      }
      const cell = document.createElement('div');
      setCellText(cell, payload);
      expect(cell.childElementCount).toBe(0);
      expect(cell.textContent).toBe(payload);
      expect(cell.querySelector('img, svg, script')).toBeNull();
    }
  });
});

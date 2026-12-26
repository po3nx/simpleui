import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';

// Urutan penting: token tema dulu, lalu stylesheet renderer.
import '../../../theme/src/tokens.css';
import '../../src/styles/pivot-grid.css';

import type { PivotField } from '../../src/api/types.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from '../../src/view/pivot-grid-view.js';

/**
 * Test browser forced-colors PivotGrid (PV-021 bagian 2).
 *
 * Emulasi memakai CDP `Emulation.setEmulatedMedia` dengan fitur
 * `forced-colors: active`, jadi aturan `@media (forced-colors: active)` benar
 * benar aktif di Chromium — bukan sekadar membaca berkas CSS. Yang diuji:
 * permukaan/border tetap terbaca, total dan sel aktif tetap terbedakan,
 * cincin fokus (grid, sel aktif, dialog, tombol) tidak hilang, teks di atas
 * Highlight memakai HighlightText, dan axe tetap 0 critical/serious.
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
];

const mounted: {
  readonly container: HTMLElement;
  readonly view: PivotGridView;
}[] = [];

async function emulateForcedColors(active: boolean): Promise<void> {
  await cdp().send('Emulation.setEmulatedMedia', {
    features: [{ name: 'forced-colors', value: active ? 'active' : 'none' }],
  });
}

function mountData(
  options: Partial<Omit<PivotGridViewOptions<Sale>, 'container'>> = {},
): { container: HTMLElement; view: PivotGridView<Sale> } {
  const container = document.createElement('div');
  document.body.append(container);
  const view = createPivotGridView<Sale>({
    container,
    data: SALE_ROWS,
    fields: SALE_FIELDS,
    fieldChooser: { enabled: true },
    height: 600,
    width: 1400,
    rowHeight: 32,
    columnWidth: 120,
    ...options,
  });
  mounted.push({ container, view });
  return { container, view };
}

afterEach(async () => {
  await emulateForcedColors(false);
  for (const { container, view } of mounted.splice(0)) {
    view.destroy();
    container.remove();
  }
});

beforeEach(async () => {
  await emulateForcedColors(true);
  expect(matchMedia('(forced-colors: active)').matches).toBe(true);
});

interface SystemColors {
  readonly canvas: string;
  readonly canvasText: string;
  readonly highlight: string;
  readonly highlightText: string;
  readonly buttonText: string;
  readonly grayText: string;
}

/**
 * Resolusi warna sistem lewat elemen probe di halaman yang sama, sehingga
 * perbandingan memakai nilai nyata browser (mis. Highlight terang/gelap
 * mengikuti tema paksa OS), bukan tebakan warna tetap.
 */
function systemColors(): SystemColors {
  const surfaceProbe = document.createElement('div');
  surfaceProbe.style.backgroundColor = 'Canvas';
  surfaceProbe.style.color = 'CanvasText';
  surfaceProbe.style.borderTopColor = 'ButtonText';
  surfaceProbe.style.outlineColor = 'GrayText';
  const highlightProbe = document.createElement('div');
  highlightProbe.style.backgroundColor = 'Highlight';
  highlightProbe.style.color = 'HighlightText';
  document.body.append(surfaceProbe, highlightProbe);
  const surface = getComputedStyle(surfaceProbe);
  const highlight = getComputedStyle(highlightProbe);
  const colors: SystemColors = {
    canvas: surface.backgroundColor,
    canvasText: surface.color,
    buttonText: surface.borderTopColor,
    grayText: surface.outlineColor,
    highlight: highlight.backgroundColor,
    highlightText: highlight.color,
  };
  surfaceProbe.remove();
  highlightProbe.remove();
  return colors;
}

function channels(color: string): readonly [number, number, number] {
  const match = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
  if (!match) throw new Error(`Format warna tidak dikenali: ${color}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function linear(value: number): number {
  const srgb = value / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function luminance(color: string): number {
  const [r, g, b] = channels(color);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function contrastRatio(first: string, second: string): number {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function element<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector<T>(selector);
  if (!found) throw new Error(`Elemen tidak ditemukan: ${selector}`);
  return found;
}

function outline(elementToCheck: Element): {
  readonly style: string;
  readonly color: string;
  readonly width: number;
} {
  const style = getComputedStyle(elementToCheck);
  return {
    style: style.outlineStyle,
    color: style.outlineColor,
    width: Number.parseFloat(style.outlineWidth),
  };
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

async function seriousViolations(root: Element): Promise<unknown[]> {
  const results = await axe.run(root, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] },
  });
  return results.violations
    .filter(
      (violation) =>
        violation.impact === 'critical' || violation.impact === 'serious',
    )
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      nodes: violation.nodes.map((node) => node.target),
    }));
}

describe('PivotGrid — forced-colors: permukaan, border, header, corner', () => {
  it('permukaan dan gridline memakai Canvas/CanvasText yang terbaca', () => {
    const colors = systemColors();
    const { view } = mountData();
    const root = view.element;
    const rootStyle = getComputedStyle(root);
    const cell = element(
      root,
      '[data-row-kind="member"][data-column-kind="member"]',
    );
    const cellStyle = getComputedStyle(cell);

    expect(rootStyle.backgroundColor).toBe(colors.canvas);
    expect(rootStyle.color).toBe(colors.canvasText);
    expect(rootStyle.borderTopColor).toBe(colors.canvasText);
    expect(rootStyle.borderTopStyle).toBe('solid');
    expect(cellStyle.backgroundColor).toBe(colors.canvas);
    expect(cellStyle.color).toBe(colors.canvasText);
    expect(cellStyle.borderBottomColor).toBe(colors.canvasText);
    expect(cellStyle.borderInlineEndColor).toBe(colors.canvasText);
    expect(cellStyle.borderBottomStyle).toBe('solid');
    expect(
      contrastRatio(cellStyle.color, cellStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it('header dan corner sticky dibedakan dengan garis tebal, bukan latar', () => {
    const colors = systemColors();
    const { view } = mountData();
    const root = view.element;
    const header = element(root, '.sui-pivot__header[role="rowgroup"]');
    const memberHeader = element<HTMLElement>(
      root,
      '.sui-pivot__header-cell[role="columnheader"][data-pivot-kind="member"]',
    );
    const rowHeader = element<HTMLElement>(
      root,
      '.sui-pivot__body .sui-pivot__header-cell[role="rowheader"]',
    );
    const corner = element<HTMLElement>(root, '[data-pivot-part="corner"]');
    const headerStyle = getComputedStyle(header);
    const memberStyle = getComputedStyle(memberHeader);
    const rowHeaderStyle = getComputedStyle(rowHeader);
    const cornerStyle = getComputedStyle(corner);

    expect(headerStyle.backgroundColor).toBe(colors.canvas);
    expect(headerStyle.borderBlockEndWidth).toBe('2px');
    expect(headerStyle.borderBlockEndColor).toBe(colors.canvasText);
    expect(memberStyle.backgroundColor).toBe(colors.canvas);
    expect(memberStyle.borderBlockEndWidth).toBe('2px');
    expect(memberStyle.borderBlockEndColor).toBe(colors.canvasText);
    expect(memberStyle.fontWeight).toBe('600');
    expect(rowHeaderStyle.borderInlineEndWidth).toBe('2px');
    expect(rowHeaderStyle.borderInlineEndColor).toBe(colors.canvasText);
    expect(cornerStyle.backgroundColor).toBe(colors.canvas);
    expect(cornerStyle.borderBlockEndWidth).toBe('2px');
    expect(cornerStyle.borderInlineEndWidth).toBe('2px');
    expect(cornerStyle.borderBlockEndColor).toBe(colors.canvasText);
    expect(cornerStyle.position).toBe('sticky');
    expect(Number(cornerStyle.zIndex)).toBeGreaterThan(
      Number(getComputedStyle(header).zIndex),
    );
  });
});

describe('PivotGrid — forced-colors: total, sel aktif, dan cincin fokus', () => {
  it('total memakai Highlight + HighlightText dan tetap dibedakan non-warna', () => {
    const colors = systemColors();
    const { view } = mountData();
    const root = view.element;
    const regular = element<HTMLElement>(
      root,
      '[data-row-kind="member"][data-column-kind="member"]',
    );
    const subtotal = element<HTMLElement>(
      root,
      '[data-row-kind="subtotal"][data-column-kind="member"]',
    );
    const grandTotal = element<HTMLElement>(
      root,
      '[data-row-kind="grand-total"][data-column-kind="grand-total"]',
    );
    const regularStyle = getComputedStyle(regular);
    const subtotalStyle = getComputedStyle(subtotal);
    const grandStyle = getComputedStyle(grandTotal);

    expect(regularStyle.fontWeight).toBe('400');
    expect(subtotalStyle.fontWeight).toBe('600');
    expect(subtotalStyle.backgroundColor).toBe(colors.canvas);
    expect(subtotalStyle.color).toBe(colors.canvasText);
    expect(subtotalStyle.borderBlockStartWidth).toBe('2px');
    expect(subtotalStyle.borderBlockStartStyle).toBe('solid');
    expect(subtotalStyle.borderBlockStartColor).toBe(colors.canvasText);

    expect(grandStyle.fontWeight).toBe('700');
    expect(grandStyle.backgroundColor).toBe(colors.highlight);
    expect(grandStyle.color).toBe(colors.highlightText);
    expect(grandStyle.color).not.toBe(colors.canvasText);
    expect(
      contrastRatio(grandStyle.color, grandStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(4.5);

    const regularHeader = element<HTMLElement>(
      root,
      '.sui-pivot__header-cell[role="columnheader"][data-pivot-kind="member"]',
    );
    const subtotalHeader = element<HTMLElement>(
      root,
      '.sui-pivot__header-cell--subtotal[role="columnheader"]',
    );
    const grandHeader = element<HTMLElement>(
      root,
      '.sui-pivot__header-cell--grand-total[role="columnheader"]',
    );
    expect(getComputedStyle(regularHeader).fontWeight).toBe('600');
    expect(getComputedStyle(regularHeader).backgroundColor).toBe(colors.canvas);
    expect(getComputedStyle(subtotalHeader).fontWeight).toBe('700');
    expect(getComputedStyle(subtotalHeader).backgroundColor).toBe(
      colors.highlight,
    );
    expect(getComputedStyle(subtotalHeader).color).toBe(colors.highlightText);
    expect(getComputedStyle(grandHeader).fontWeight).toBe('700');
    expect(getComputedStyle(grandHeader).backgroundColor).toBe(
      colors.highlight,
    );
    expect(getComputedStyle(grandHeader).color).toBe(colors.highlightText);
  });

  it('sel aktif grand total tetap punya cincin Highlight di atas latar Canvas', () => {
    const colors = systemColors();
    const { view } = mountData();
    const root = view.element;
    root.focus();
    press(root, 'ArrowDown');
    press(root, 'End', { ctrlKey: true });

    const active = element<HTMLElement>(root, '[data-pivot-active="true"]');
    expect(active.classList.contains('sui-pivot__cell--grand-total')).toBe(
      true,
    );
    const activeStyle = getComputedStyle(active);
    const ring = outline(active);

    expect(activeStyle.backgroundColor).toBe(colors.canvas);
    expect(activeStyle.color).toBe(colors.canvasText);
    expect(ring.style).toBe('solid');
    expect(ring.width).toBeGreaterThan(0);
    expect(ring.color).toBe(colors.highlight);
    expect(
      contrastRatio(ring.color, activeStyle.backgroundColor),
    ).toBeGreaterThanOrEqual(3);
  });

  it('fokus root grid tetap terlihat di forced-colors', () => {
    const colors = systemColors();
    const { view } = mountData();
    const root = view.element;
    root.focus();
    expect(root.matches(':focus-visible')).toBe(true);
    const ring = outline(root);

    expect(ring.style).toBe('solid');
    expect(ring.width).toBeGreaterThan(0);
    expect(ring.color).toBe(colors.highlight);
  });
});

describe('PivotGrid — forced-colors: dialog, toolbar, tombol, drag', () => {
  it('dialog, tombol, drop target, dan drag state memakai system colors', () => {
    const colors = systemColors();
    const { container } = mountData();
    const trigger = element<HTMLButtonElement>(
      container,
      'button[aria-haspopup="dialog"]',
    );
    const triggerStyle = getComputedStyle(trigger);

    expect(triggerStyle.backgroundColor).toBe(colors.canvas);
    expect(triggerStyle.color).toBe(colors.buttonText);
    expect(triggerStyle.borderTopColor).toBe(colors.buttonText);
    trigger.focus();
    expect(trigger.matches(':focus-visible')).toBe(true);
    const triggerRing = outline(trigger);
    expect(triggerRing.style).toBe('solid');
    expect(triggerRing.color).toBe(colors.highlight);
    expect(triggerRing.width).toBeGreaterThan(0);

    trigger.click();
    const dialog = element<HTMLElement>(container, '[role="dialog"]');
    const field = element<HTMLButtonElement>(
      dialog,
      '.sui-pivot__chooser-field',
    );
    const help = element<HTMLElement>(dialog, '.sui-pivot__chooser-help');
    const status = element<HTMLElement>(dialog, '.sui-pivot__chooser-status');
    const dialogStyle = getComputedStyle(dialog);
    const fieldStyle = getComputedStyle(field);

    expect(dialogStyle.backgroundColor).toBe(colors.canvas);
    expect(dialogStyle.color).toBe(colors.canvasText);
    expect(dialogStyle.borderTopWidth).toBe('2px');
    expect(dialogStyle.borderTopStyle).toBe('solid');
    expect(dialogStyle.borderTopColor).toBe(colors.canvasText);
    expect(getComputedStyle(help).color).toBe(colors.canvasText);
    expect(getComputedStyle(status).color).toBe(colors.canvasText);
    expect(fieldStyle.backgroundColor).toBe(colors.canvas);
    expect(fieldStyle.color).toBe(colors.buttonText);
    expect(fieldStyle.borderTopColor).toBe(colors.buttonText);

    field.focus();
    expect(field.matches(':focus-visible')).toBe(true);
    const fieldRing = outline(field);
    expect(fieldRing.style).toBe('solid');
    expect(fieldRing.color).toBe(colors.highlight);
    expect(fieldRing.width).toBeGreaterThan(0);

    dialog.focus();
    expect(dialog.matches(':focus-visible')).toBe(true);
    const dialogRing = outline(dialog);
    expect(dialogRing.style).toBe('solid');
    expect(dialogRing.color).toBe(colors.highlight);
    expect(dialogRing.width).toBeGreaterThan(0);

    const area = element<HTMLElement>(
      dialog,
      '.sui-pivot__chooser-area[data-area="row"]',
    );
    area.classList.add('sui-pivot__chooser-area--drop-target');
    const dropStyle = getComputedStyle(area);
    expect(dropStyle.backgroundColor).toBe(colors.canvas);
    expect(dropStyle.color).toBe(colors.canvasText);
    expect(dropStyle.outlineStyle).toBe('dashed');
    expect(dropStyle.outlineColor).toBe(colors.highlight);
    area.classList.remove('sui-pivot__chooser-area--drop-target');

    field.classList.add('sui-pivot__chooser-field--dragging');
    const dragStyle = getComputedStyle(field);
    expect(dragStyle.color).toBe(colors.grayText);
    expect(dragStyle.borderTopStyle).toBe('dashed');
    expect(dragStyle.borderTopColor).toBe(colors.grayText);
    expect(dragStyle.opacity).toBe('1');
    field.classList.remove('sui-pivot__chooser-field--dragging');
  });

  it('axe 0 critical/serious saat forced-colors dan dialog terbuka', async () => {
    const { container } = mountData();
    expect(await seriousViolations(container)).toEqual([]);
    const trigger = element<HTMLButtonElement>(
      container,
      'button[aria-haspopup="dialog"]',
    );
    trigger.click();
    expect(await seriousViolations(container)).toEqual([]);
  });
});

describe('PivotGrid — cincin fokus normal (non-forced-colors)', () => {
  it('dialog dan tombol memakai cincin token yang sama, tidak outline:none', async () => {
    await emulateForcedColors(false);
    expect(matchMedia('(forced-colors: active)').matches).toBe(false);
    const { container } = mountData();
    const root = element<HTMLElement>(container, '[role="grid"]');
    const trigger = element<HTMLButtonElement>(
      container,
      'button[aria-haspopup="dialog"]',
    );
    const probe = document.createElement('div');
    probe.style.outlineStyle = 'solid';
    probe.style.outlineColor = 'var(--sui-focus-ring-color)';
    probe.style.outlineWidth = 'var(--sui-focus-ring-width)';
    document.body.append(probe);
    const expected = outline(probe);
    probe.remove();

    root.focus();
    const rootRing = outline(root);
    expect(rootRing.style).not.toBe('none');
    expect(rootRing.style).toBe('solid');
    expect(rootRing.color).toBe(expected.color);
    expect(rootRing.width).toBe(expected.width);

    trigger.click();
    const dialog = element<HTMLElement>(container, '[role="dialog"]');
    const field = element<HTMLButtonElement>(
      dialog,
      '.sui-pivot__chooser-field',
    );
    field.focus();
    const fieldRing = outline(field);
    expect(fieldRing.style).not.toBe('none');
    expect(fieldRing.color).toBe(expected.color);
    expect(fieldRing.width).toBe(expected.width);

    dialog.focus();
    const dialogRing = outline(dialog);
    expect(dialogRing.style).toBe('solid');
    expect(dialogRing.color).toBe(expected.color);
    expect(dialogRing.width).toBe(expected.width);
  });
});

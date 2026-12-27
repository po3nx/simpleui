import { createElement, setAttributes } from '@simpleuijs/core';

import {
  type PivotHeaderWindow,
  type PivotHeaderWindowCell,
  type PivotHeaderWindowLevel,
} from '../model/header-window.js';
import {
  type PivotHeaderCell,
  type PivotLayout,
  type PivotLayoutNodeKind,
} from '../model/layout.js';
import type { PivotWindow } from '../model/viewport.js';

import { collectRowData } from './pivot-grid-api.js';
import {
  createDataCell,
  type DataCellContext,
  type RowCellContext,
} from './pivot-data-cell.js';
import {
  applyColumnWidth,
  applyGridAttributes,
  applyGridSizes,
} from './pivot-grid-attributes.js';
import {
  closestEntryIndex,
  isExpanded,
  pivotPathKey,
  type PivotCellAnchor,
  type PivotExpansionAxis,
  type PivotExpansionState,
  type PivotGroupIndex,
} from './pivot-grid-expand.js';
import {
  buildNavigationGeometry,
  resolveGridGeometry,
  type GridGeometry,
} from './pivot-grid-geometry.js';
import {
  clampActiveCell,
  type PivotActiveCell,
  type PivotGridNavigationGeometry,
} from './pivot-grid-keyboard.js';
import type { PivotCellTemplateManager } from './pivot-cell-template.js';
import {
  applyScrollSurface,
  applyStickyColumnHeaderBand,
  applyStickyCorner,
  applyStickyRowHeaderCell,
} from './pivot-grid-scroll.js';
import {
  pivotHeaderAccessibleName,
  type PivotA11yField,
} from './pivot-grid-a11y-labels.js';
import {
  totalHeaderClassName,
  totalRowClassName,
} from './pivot-grid-totals.js';
import type { ResolvedPivotGridViewOptions } from './pivot-grid-view.js';

const DEFAULT_GRAND_TOTAL_LABEL = 'Grand total';

/**
 * Pembangunan DOM renderer PivotGrid (PV-010 bagian 2a + 2b + 3a + 3b) —
 * internal.
 *
 * Modul ini memegang seluruh jalur render: window body/header, band header
 * kolom & body, CSS variable geometri, serta perakitan permukaan scroll
 * (layer viewport + spacer). `pivot-grid-view.ts` hanya mengurus opsi,
 * lifecycle, dan sinkronisasi scroll.
 *
 * Bagian 3b menambahkan dua hal tanpa mengubah geometri: setiap sel data
 * mendapat `id` stabil dari indeks ARIA absolut (untuk
 * `aria-activedescendant`) dan sel aktif diberi `data-pivot-active="true"`.
 * Render mengembalikan geometri navigasi + sel aktif efektif (sudah dijepit)
 * sehingga lifecycle keyboard tidak perlu menghitung ulang layout.
 *
 * PV-011 bagian 1 menambahkan atribut ekspansi pada header: hanya sel header
 * ber-kind `member` yang path-nya grup expandable yang mendapat
 * `aria-expanded`, `data-pivot-axis`, `data-pivot-path`, dan
 * `data-pivot-expandable`. Leaf, subtotal, grand total, dan corner tidak
 * pernah mendapatkannya. Header membaca state ekspansi yang sama dengan yang
 * dipakai membangun layout, jadi `aria-expanded` selalu konsisten dengan isi
 * grid. Render juga menerima `anchor` sel aktif: setelah toggle, sel dicari
 * lewat path di layout baru agar tidak menunjuk baris/kolom yang berbeda.
 * Layout eksplisit dari pemanggil tidak dianggap interaktif karena renderer
 * tidak membangun ulang layout itu.
 *
 * Aturan yang dipertahankan dari 2a:
 * - Sumber kebenaran window: `computePivotWindow` untuk body dan
 *   `computePivotHeaderWindow` untuk header (span yang menyeberang tepi window
 *   diklip, bukan dipotong asal).
 * - ARIA absolut: `aria-rowcount`/`aria-colcount` penuh, `aria-rowindex`/
 *   `aria-colindex` absolut, span header memakai hasil klip pada sumbu entri.
 * - Degradasi: ukuran viewport 0 / container belum terukur berarti render
 *   semua baris/kolom; tanpa metrik lebar kolom semua kolom dirender.
 * - Teks selalu lewat `textContent` (tidak pernah `innerHTML`).
 *
 * Posisi visual (2b): band dipindahkan dengan `transform` seperti 2a
 * (`rowOffset - scrollTop`, `columnOffset - scrollLeft`) di dalam layer yang
 * dipin terhadap scrollport. Scroll native container menggerakkan spacer,
 * bukan band, sehingga transform 2a tetap menghasilkan posisi layar
 * `offset - scroll` tanpa pergeseran ganda. Rincian mekanisme ada di
 * `pivot-grid-scroll.ts`.
 *
 * Sticky/z-index: band header kolom, sel header baris, dan corner memakai
 * `position: sticky` dengan urutan z-index dari `pivot-grid-scroll.ts`
 * (corner selalu di atas kedua band header). Visual/theme (warna, padding,
 * border, font, ukuran lebar/tinggi sel) ada di `src/styles/pivot-grid.css`
 * dan seluruhnya memakai token tema; modul ini hanya memasang geometri,
 * posisi, dan CSS variable yang dibaca stylesheet.
 *
 * Degradasi (tanpa window) tidak membuat layer/spacer: band dipasang langsung
 * sebagai anak root sehingga struktur dan perilakunya sama dengan bagian 1/2a.
 */

/** Hasil render: poros mana yang memakai window (dipakai lifecycle scroll). */
export interface PivotGridRenderResult {
  readonly rowWindowed: boolean;
  readonly columnWindowed: boolean;
  /** Geometri navigasi keyboard dari render ini (dipakai `pivot-grid-view`). */
  readonly navigation: PivotGridNavigationGeometry;
  /** Sel aktif setelah dijepit ke batas grid; `null` bila grid kosong. */
  readonly activeCell: PivotActiveCell | null;
  /** Layout yang dipakai render ini (dipakai lifecycle ekspansi). */
  readonly layout: PivotLayout;
  /** Indeks grup expandable poros baris dari tree layout. */
  readonly rowGroups: PivotGroupIndex;
  /** Indeks grup expandable poros kolom dari tree layout. */
  readonly columnGroups: PivotGroupIndex;
  /** Lebar band header baris efektif render ini (getter opsi). */
  readonly rowHeaderWidth: number;
  /** Tinggi band header kolom efektif render ini (getter opsi). */
  readonly columnHeaderHeight: number;
}

/** Teks header: key member, atau label grand total untuk node sintetis. */
function headerText(cell: PivotHeaderCell, grandTotalLabel: string): string {
  return cell.kind === 'grand-total' ? grandTotalLabel : cell.memberKey;
}

/**
 * Atribut ekspansi (PV-011) HANYA untuk sel header member yang benar-benar
 * grup expandable. Leaf, subtotal, grand total, dan corner tidak pernah
 * mendapat `aria-expanded`, sehingga pembaca layar tidak mengumumkan kontrol
 * yang tidak ada. Path disimpan sebagai JSON di `data-pivot-path`; handler klik
 * membacanya kembali dan memvalidasi ulang ke indeks grup, jadi atribut DOM
 * bukan sumber kebenaran.
 */
function applyExpansionAttributes(
  element: HTMLElement,
  cell: PivotHeaderCell,
  axis: PivotExpansionAxis,
  context: ExpansionHeaderContext,
): void {
  if (cell.kind !== 'member') return;
  const key = pivotPathKey(cell.path);
  if (!context.groups.has(key)) return;
  setAttributes(element, {
    'aria-expanded': isExpanded(context.expansion, axis, key)
      ? 'true'
      : 'false',
    'data-pivot-axis': axis,
    'data-pivot-path': key,
    'data-pivot-expandable': 'true',
  });
}

interface ExpansionHeaderContext {
  readonly groups: PivotGroupIndex;
  readonly expansion: PivotExpansionState;
}

function createRow(rowIndex: number, kind?: PivotLayoutNodeKind): HTMLElement {
  const row = createElement('div', {
    className: kind === undefined ? 'sui-pivot__row' : totalRowClassName(kind),
  });
  setAttributes(row, { role: 'row', 'aria-rowindex': rowIndex });
  return row;
}

function createRowGroup(part: 'header' | 'body'): HTMLElement {
  const group = createElement('div', { className: `sui-pivot__${part}` });
  setAttributes(group, { role: 'rowgroup' });
  return group;
}

/**
 * Corner dekoratif: menutupi silang header baris x header kolom. Tidak diberi
 * peran sel agar tidak diumumkan sebagai header tanpa teks; geometri span
 * disimpan sebagai data attribute untuk styling/virtualisasi berikutnya.
 * Corner sticky dua arah dengan z-index tertinggi.
 */
function createCorner(rowSpan: number, colSpan: number): HTMLElement {
  const corner = createElement('div', { className: 'sui-pivot__corner' });
  setAttributes(corner, {
    role: 'presentation',
    'data-pivot-part': 'corner',
    'data-row-span': rowSpan,
    'data-col-span': colSpan,
  });
  applyStickyCorner(corner);
  return corner;
}

interface ColumnHeaderCellContext extends ExpansionHeaderContext {
  readonly rowLevels: number;
  readonly grandTotalLabel: string;
  readonly columnShift: number;
  readonly columnWidths: readonly number[] | undefined;
  /** Field poros kolom untuk label hierarki; `undefined` = layout eksplisit. */
  readonly axisFields: readonly PivotA11yField[] | undefined;
}

/**
 * Sel header poros kolom. `start`/`span` sudah absolut + terklip window, jadi
 * `aria-colindex` menunjuk kolom grid sebenarnya dan `aria-colspan` hanya
 * selebar bagian yang terlihat.
 */
function createColumnHeaderCell(
  entry: PivotHeaderWindowCell,
  context: ColumnHeaderCellContext,
): HTMLElement {
  const { rowLevels, grandTotalLabel, columnShift, columnWidths, axisFields } =
    context;
  const header = createElement('div', {
    className: totalHeaderClassName(entry.cell),
    text: headerText(entry.cell, grandTotalLabel),
  });
  setAttributes(header, {
    role: 'columnheader',
    'aria-colindex': rowLevels + entry.start + 1,
    'aria-colspan': entry.span,
    'aria-rowspan': entry.cell.rowSpan,
    'aria-label': pivotHeaderAccessibleName(
      entry.cell,
      axisFields,
      grandTotalLabel,
    ),
    'data-pivot-kind': entry.cell.kind,
    'data-field-id': entry.cell.fieldId,
    'data-depth': entry.cell.depth,
    'data-clipped-before': entry.clippedBefore ? 'true' : undefined,
    'data-clipped-after': entry.clippedAfter ? 'true' : undefined,
  });
  applyExpansionAttributes(header, entry.cell, 'column', context);
  if (columnShift !== 0)
    header.style.transform = `translateX(${columnShift}px)`;
  applyColumnWidth(header, columnWidths, entry.start);
  return header;
}

interface RowHeaderCellContext extends ExpansionHeaderContext {
  readonly level: number;
  readonly grandTotalLabel: string;
  /** Field poros baris untuk label hierarki; `undefined` = layout eksplisit. */
  readonly axisFields: readonly PivotA11yField[] | undefined;
}

/**
 * Sel header poros baris. Sumbu entri window adalah `rowSpan`, sehingga span
 * hasil klip dipasang di `aria-rowspan`; `colSpan` (sumbu level header) tetap.
 * Header baris sticky di kiri dengan offset sesuai levelnya.
 */
function createRowHeaderCell(
  entry: PivotHeaderWindowCell,
  context: RowHeaderCellContext,
): HTMLElement {
  const { level, grandTotalLabel, axisFields } = context;
  const header = createElement('div', {
    className: totalHeaderClassName(entry.cell),
    text: headerText(entry.cell, grandTotalLabel),
  });
  setAttributes(header, {
    role: 'rowheader',
    'aria-colindex': level + 1,
    'aria-colspan': entry.cell.colSpan,
    'aria-rowspan': entry.span,
    'aria-label': pivotHeaderAccessibleName(
      entry.cell,
      axisFields,
      grandTotalLabel,
    ),
    'data-pivot-kind': entry.cell.kind,
    'data-field-id': entry.cell.fieldId,
    'data-depth': entry.cell.depth,
    'data-clipped-before': entry.clippedBefore ? 'true' : undefined,
    'data-clipped-after': entry.clippedAfter ? 'true' : undefined,
  });
  applyExpansionAttributes(header, entry.cell, 'row', context);
  applyStickyRowHeaderCell(header, level);
  return header;
}

/** Sel header per level, diindeks berdasarkan indeks absolut anchor-nya. */
function indexHeaderCells(
  levels: readonly PivotHeaderWindowLevel[],
): readonly Map<number, PivotHeaderWindowCell>[] {
  return levels.map((level) => {
    const byStart = new Map<number, PivotHeaderWindowCell>();
    for (const cell of level.cells) byStart.set(cell.start, cell);
    return byStart;
  });
}

interface ColumnHeaderBandContext extends ColumnHeaderCellContext {
  readonly layout: PivotLayout;
  readonly headerWindow: PivotHeaderWindow;
}

/** Band header kolom: satu `role="row"` per level, sel mengikuti window. */
function buildColumnHeaderBand(
  context: ColumnHeaderBandContext,
): HTMLElement | undefined {
  const { layout, rowLevels, headerWindow } = context;
  const levels = layout.columnHeaders.levelCount;
  // Cube kosong tetap punya `levelCount` dari jumlah field, tetapi tidak ada
  // entri maupun sel header; baris kosong tidak dirender.
  if (levels === 0 || layout.columns.length === 0) return undefined;

  const band = createRowGroup('header');
  applyStickyColumnHeaderBand(band);
  for (let level = 0; level < levels; level += 1) {
    const row = createRow(level + 1);
    if (level === 0 && rowLevels > 0) {
      row.append(createCorner(levels, rowLevels));
    }
    const cells = headerWindow.columnHeaders.levels[level]?.cells ?? [];
    for (const cell of cells) {
      row.append(createColumnHeaderCell(cell, context));
    }
    band.append(row);
  }
  return band;
}

interface BodyBandContext<T>
  extends DataCellContext<T>, ExpansionHeaderContext {
  readonly layout: PivotLayout;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
  readonly window: PivotWindow;
  readonly headerWindow: PivotHeaderWindow;
  readonly rowShift: number;
  /** Field poros baris untuk label hierarki; `undefined` = layout eksplisit. */
  readonly axisFields: readonly PivotA11yField[] | undefined;
}

/** Band body: header baris bertingkat + sel data untuk baris/kolom window. */
function buildBodyBand<T>(
  context: BodyBandContext<T>,
): HTMLElement | undefined {
  const {
    layout,
    rowLevels,
    columnLevels,
    grandTotalLabel,
    window,
    headerWindow,
    rowShift,
  } = context;
  if (layout.rows.length === 0) return undefined;

  const band = createRowGroup('body');
  if (rowShift !== 0) band.style.transform = `translateY(${rowShift}px)`;
  const rowHeaderCells = indexHeaderCells(headerWindow.rowHeaders.levels);
  let rowIndex = window.rowStart;
  for (const rowNode of window.rows) {
    const row = createRow(columnLevels + rowIndex + 1, rowNode.kind);
    const rowContext: RowCellContext<T> = {
      ...context,
      rowData:
        context.cellTemplate === undefined
          ? []
          : collectRowData(context.data, context.fields, rowNode.path),
    };
    for (let level = 0; level < rowLevels; level += 1) {
      const cell = rowHeaderCells[level]?.get(rowIndex);
      // Hanya anchor yang dirender; baris lain ditutupi `rowSpan` sel ini.
      if (cell === undefined) continue;
      row.append(
        createRowHeaderCell(cell, {
          level,
          grandTotalLabel,
          groups: context.groups,
          expansion: context.expansion,
          axisFields: context.axisFields,
        }),
      );
    }
    let columnIndex = window.columnStart;
    for (const columnNode of window.columns) {
      row.append(
        createDataCell(rowContext, rowNode, columnNode, {
          row: rowIndex,
          column: columnIndex,
        }),
      );
      columnIndex += 1;
    }
    band.append(row);
    rowIndex += 1;
  }
  return band;
}

interface BandContext<T> {
  readonly layout: PivotLayout;
  readonly options: ResolvedPivotGridViewOptions<T>;
  readonly measureId: string | undefined;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly grandTotalLabel: string;
  readonly window: PivotWindow;
  readonly headerWindow: PivotHeaderWindow;
  readonly instanceId: number;
  readonly activeCell: PivotActiveCell | null;
  readonly expansion: PivotExpansionState;
  readonly rowGroups: PivotGroupIndex;
  readonly columnGroups: PivotGroupIndex;
  readonly cellTemplates: PivotCellTemplateManager;
  /** Field poros untuk label hierarki; kosong untuk layout eksplisit. */
  readonly rowAxisFields: readonly PivotA11yField[] | undefined;
  readonly columnAxisFields: readonly PivotA11yField[] | undefined;
}

/** Bangun kedua band; band kosong tidak dipasang. */
function buildBands<T>(context: BandContext<T>): HTMLElement[] {
  const bands: HTMLElement[] = [];
  const columnShift = context.window.columnOffset - context.window.scrollLeft;
  const header = buildColumnHeaderBand({
    layout: context.layout,
    rowLevels: context.rowLevels,
    grandTotalLabel: context.grandTotalLabel,
    headerWindow: context.headerWindow,
    columnShift,
    columnWidths: context.options.columnWidths,
    groups: context.columnGroups,
    expansion: context.expansion,
    axisFields: context.columnAxisFields,
  });
  if (header !== undefined) bands.push(header);
  const measureField =
    context.measureId === undefined
      ? undefined
      : context.options.cube.measures.find(
          (field) => field.id === context.measureId,
        );
  const body = buildBodyBand({
    layout: context.layout,
    cube: context.options.cube,
    measureId: context.measureId,
    measureFormat: measureField?.format,
    locale: context.options.locale,
    rowLevels: context.rowLevels,
    columnLevels: context.columnLevels,
    grandTotalLabel: context.grandTotalLabel,
    window: context.window,
    headerWindow: context.headerWindow,
    rowShift: context.window.rowOffset - context.window.scrollTop,
    columnShift,
    columnWidths: context.options.columnWidths,
    instanceId: context.instanceId,
    activeCell: context.activeCell,
    onCellPrepared: context.options.onCellPrepared,
    cellTemplate: context.options.cellTemplate,
    cellTemplates: context.cellTemplates,
    data: context.options.data,
    fields: context.options.fields,
    groups: context.rowGroups,
    expansion: context.expansion,
    axisFields: context.rowAxisFields,
  });
  if (body !== undefined) bands.push(body);
  return bands;
}

/** Elemen scroll aktif + mode scroll yang dipilih lifecycle renderer. */
export interface PivotRenderContext {
  /** Elemen yang benar-benar digulir: root (managed) atau container (2b). */
  readonly scrollElement: HTMLElement;
  /** `true` bila root grid adalah scrollport milik renderer. */
  readonly managedScroll: boolean;
  /** Nomor instance renderer; bagian dari id sel yang stabil. */
  readonly instanceId: number;
  /** Sel aktif saat ini (indeks data absolut); dijepit di dalam render. */
  readonly activeCell: PivotActiveCell | null;
  /**
   * Anchor sel aktif dari toggle ekspansi (PV-011). Bila diisi, render mencari
   * path anchor pada layout baru dan memindahkan sel aktif ke entri terdekat
   * yang masih valid; `null` = pakai penjepitan indeks biasa.
   */
  readonly anchor: PivotCellAnchor | null;
  /** State ekspansi yang dipakai membangun layout + `aria-expanded`. */
  readonly expansion: PivotExpansionState;
  /** Id elemen instruksi keyboard untuk `aria-describedby` root. */
  readonly describedBy: string;
  /** Manajer lifecycle template sel; dipakai lintas render. */
  readonly cellTemplates: PivotCellTemplateManager;
}

/** Atribut/size root + geometri navigasi + sel aktif efektif satu render. */
type RootModel = {
  readonly navigation: PivotGridNavigationGeometry;
  readonly activeCell: PivotActiveCell | null;
};

/**
 * Sel aktif efektif satu render. Tanpa anchor, indeks lama dijepit ke batas
 * grid baru. Dengan anchor (setelah toggle ekspansi), path sel aktif dicari di
 * layout baru; bila hilang karena kolaps, dipakai prefix terpanjang yang masih
 * tampil (mis. grup induk yang kini menjadi baris member).
 */
function resolveActiveCell(
  layout: PivotLayout,
  context: PivotRenderContext,
  navigation: PivotGridNavigationGeometry,
): PivotActiveCell | null {
  const anchor = context.anchor;
  if (anchor === null) return clampActiveCell(context.activeCell, navigation);
  if (layout.rows.length === 0 || layout.columns.length === 0) return null;
  return {
    row: closestEntryIndex(layout.rows, anchor.rowPath, anchor.row),
    column: closestEntryIndex(layout.columns, anchor.columnPath, anchor.column),
  };
}

/**
 * Pasang atribut ARIA + CSS variable geometri pada root, lalu kembalikan
 * geometri navigasi dan sel aktif yang sudah dijepit ke batas grid.
 */
function applyRootGeometry<T>(
  element: HTMLElement,
  options: ResolvedPivotGridViewOptions<T>,
  context: PivotRenderContext,
  geometry: GridGeometry,
): RootModel {
  const {
    layout,
    rowLevels,
    columnLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
    resolved,
  } = geometry;
  const { window, hasColumnMetrics } = resolved;
  const navigation = buildNavigationGeometry({
    options,
    geometry,
    scrollElement: context.scrollElement,
  });
  const activeCell = resolveActiveCell(layout, context, navigation);
  applyGridAttributes(element, options, {
    layout,
    window,
    rowLevels,
    columnLevels,
    instanceId: context.instanceId,
    activeCell,
    describedBy: context.describedBy,
  });
  applyGridSizes(element, {
    options,
    window,
    hasColumnMetrics,
    rowLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
  });
  return { navigation, activeCell };
}

/** Render penuh root grid: window, band, ukuran, dan permukaan scroll. */
export function renderGrid<T>(
  element: HTMLElement,
  options: ResolvedPivotGridViewOptions<T>,
  context: PivotRenderContext,
): PivotGridRenderResult {
  context.cellTemplates.beginRender();
  try {
    return renderGridNow(element, options, context);
  } finally {
    context.cellTemplates.endRender();
  }
}

function renderGridNow<T>(
  element: HTMLElement,
  options: ResolvedPivotGridViewOptions<T>,
  context: PivotRenderContext,
): PivotGridRenderResult {
  const geometry = resolveGridGeometry(options, context);
  const {
    layout,
    rowLevels,
    columnLevels,
    resolved,
    headerWindow,
    rowGroups,
    columnGroups,
  } = geometry;
  const { window } = resolved;
  const { navigation, activeCell } = applyRootGeometry(
    element,
    options,
    context,
    geometry,
  );
  applyScrollSurface(element, {
    resolved,
    bands: buildBands({
      layout,
      options,
      measureId: options.measure ?? options.cube.measures[0]?.id,
      rowLevels,
      columnLevels,
      grandTotalLabel: options.grandTotalLabel ?? DEFAULT_GRAND_TOTAL_LABEL,
      window,
      headerWindow,
      instanceId: context.instanceId,
      activeCell,
      expansion: context.expansion,
      rowGroups,
      columnGroups,
      cellTemplates: context.cellTemplates,
      // Layout eksplisit milik pemanggil tidak dijamin field-nya sejajar dengan
      // cube, jadi konteks hierarki hanya dipakai untuk layout yang dibangun
      // renderer sendiri.
      rowAxisFields:
        options.layout === undefined ? options.cube.rowFields : undefined,
      columnAxisFields:
        options.layout === undefined ? options.cube.columnFields : undefined,
    }),
    managedScroll: context.managedScroll,
    rowHeaderWidth: geometry.rowHeaderWidth,
  });
  return {
    rowWindowed: resolved.rowWindowed,
    columnWindowed: resolved.columnWindowed,
    navigation,
    activeCell,
    layout,
    rowGroups,
    columnGroups,
    rowHeaderWidth: geometry.rowHeaderWidth,
    columnHeaderHeight: geometry.headerHeight,
  };
}

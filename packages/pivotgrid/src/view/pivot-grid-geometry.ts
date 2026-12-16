import {
  computePivotHeaderWindow,
  type PivotHeaderWindow,
} from '../model/header-window.js';
import { buildPivotLayout, type PivotLayout } from '../model/layout.js';

import {
  collectPivotGroups,
  effectiveLayoutOptions,
  type PivotExpansionState,
  type PivotGroupIndex,
} from './pivot-grid-expand.js';
import type { PivotGridNavigationGeometry } from './pivot-grid-keyboard.js';
import type { ResolvedPivotGridViewOptions } from './pivot-grid-view.js';
import {
  DEFAULT_ROW_HEIGHT,
  resolvePivotWindow,
  type ResolvedPivotWindow,
} from './pivot-window.js';

/**
 * Resolusi geometri renderer PivotGrid (PV-010 + PV-011 bagian 1) — internal.
 *
 * Modul ini memisahkan perhitungan murni (layout, level header, ukuran band,
 * window body/header, geometri navigasi) dari pembangunan DOM di
 * `pivot-grid-render.ts`. Semua masukan berasal dari opsi renderer + state
 * ekspansi + elemen scroll aktif; tidak ada DOM yang dibaca selain ukuran
 * scrollport lewat `resolvePivotWindow`.
 */

const DEFAULT_HEADER_ROW_HEIGHT = 24;
const DEFAULT_HEADER_COLUMN_WIDTH = 120;

/**
 * Indeks grup kosong untuk layout eksplisit: renderer tidak membangun ulang
 * layout pemanggil, jadi interaksi ekspansi tidak boleh menjanjikan perubahan
 * yang tidak bisa dilakukan (tidak ada `aria-expanded`/header interaktif).
 */
const NO_GROUPS: PivotGroupIndex = new Map();

/** Bagian konteks render yang dibutuhkan resolusi geometri. */
export interface PivotGeometryContext {
  /** Elemen yang benar-benar digulir: root (managed) atau container (2b). */
  readonly scrollElement: HTMLElement;
  /** State ekspansi runtime yang dipakai membangun layout efektif. */
  readonly expansion: PivotExpansionState;
}

/** Semua geometri yang dihitung sekali per render. */
export interface GridGeometry {
  readonly layout: PivotLayout;
  readonly rowLevels: number;
  readonly columnLevels: number;
  readonly rowHeight: number;
  readonly headerRowHeight: number;
  readonly headerColumnWidth: number;
  readonly headerHeight: number;
  readonly rowHeaderWidth: number;
  readonly resolved: ResolvedPivotWindow;
  readonly headerWindow: PivotHeaderWindow;
  readonly rowGroups: PivotGroupIndex;
  readonly columnGroups: PivotGroupIndex;
}

/** Resolusi layout, geometri header, dan window body untuk satu render. */
export function resolveGridGeometry<T>(
  options: ResolvedPivotGridViewOptions<T>,
  context: PivotGeometryContext,
): GridGeometry {
  // State ekspansi runtime (PV-011) menimpa `expandedRows`/`expandedColumns`
  // efektif, termasuk pada render ulang setelah `update()`.
  const layout =
    options.layout ??
    buildPivotLayout(
      options.cube,
      effectiveLayoutOptions(options.layoutOptions, context.expansion),
    );
  // Level header hanya dihitung bila porosnya punya entri; poros kosong tidak
  // merender band header sama sekali (mis. cube kosong tanpa grand total).
  const rowLevels = layout.rows.length === 0 ? 0 : layout.rowHeaders.levelCount;
  const columnLevels =
    layout.columns.length === 0 ? 0 : layout.columnHeaders.levelCount;
  const rowHeight = options.rowHeight ?? DEFAULT_ROW_HEIGHT;
  const headerRowHeight = options.headerRowHeight ?? DEFAULT_HEADER_ROW_HEIGHT;
  const headerColumnWidth =
    options.headerColumnWidth ?? DEFAULT_HEADER_COLUMN_WIDTH;
  // Tinggi band header kolom yang menutupi atas scrollport ikut dikurangkan
  // dari viewport saat menghitung window baris (perbaikan utang bagian 3a).
  const headerHeight =
    columnLevels === 0
      ? 0
      : (options.columnHeaderHeight ?? columnLevels * headerRowHeight);
  // Lebar band header baris yang sticky menutupi tepi kiri; sekaligus ruang
  // scroll tambahan poros kolom (lihat `pivot-window.ts`).
  const rowHeaderWidth =
    options.rowHeaderWidth ?? rowLevels * headerColumnWidth;
  const resolved = resolvePivotWindow(layout, context.scrollElement, {
    ...options,
    columnHeaderHeight: headerHeight,
    rowHeaderWidth,
  });
  const headerWindow = computePivotHeaderWindow(layout, resolved.window, {
    headerRowHeight,
    headerColumnWidth,
  });
  return {
    layout,
    rowLevels,
    columnLevels,
    rowHeight,
    headerRowHeight,
    headerColumnWidth,
    headerHeight,
    rowHeaderWidth,
    resolved,
    headerWindow,
    rowGroups:
      options.layout === undefined
        ? collectPivotGroups(layout.rowTree)
        : NO_GROUPS,
    columnGroups:
      options.layout === undefined
        ? collectPivotGroups(layout.columnTree)
        : NO_GROUPS,
  };
}

/** Masukan pembangunan geometri navigasi dari satu render. */
export interface PivotNavigationGeometryContext<T> {
  readonly options: ResolvedPivotGridViewOptions<T>;
  readonly geometry: GridGeometry;
  readonly scrollElement: HTMLElement;
}

/**
 * Geometri navigasi keyboard. Posisi scroll yang dipakai adalah yang benar-benar
 * menentukan posisi layar: nilai window (sudah terjepit) untuk poros yang
 * di-window, dan posisi scroll native untuk poros yang dirender penuh.
 */
export function buildNavigationGeometry<T>(
  context: PivotNavigationGeometryContext<T>,
): PivotGridNavigationGeometry {
  const { options, geometry, scrollElement } = context;
  const { layout, rowLevels, columnLevels, rowHeight, headerHeight } = geometry;
  const { resolved } = geometry;
  const { window, hasColumnMetrics } = resolved;
  return {
    rowCount: layout.rows.length,
    columnCount: layout.columns.length,
    rowLevels,
    columnLevels,
    rowHeight,
    columnWidth: options.columnWidth,
    columnWidths: options.columnWidths,
    totalWidth: hasColumnMetrics ? window.totalWidth : 0,
    headerHeight,
    rowHeaderWidth: geometry.rowHeaderWidth,
    viewportHeight: resolved.viewportHeight,
    viewportWidth: resolved.viewportWidth,
    scrollTop: resolved.rowWindowed
      ? window.scrollTop
      : scrollElement.scrollTop,
    scrollLeft: resolved.columnWindowed
      ? window.scrollLeft
      : scrollElement.scrollLeft,
  };
}

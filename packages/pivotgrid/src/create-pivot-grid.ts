import type {
  PivotDataSourceInput,
  PivotGridApi,
  PivotGridOptions,
  PivotStore,
} from './api/types.js';
import {
  createPivotGridView,
  type PivotGridView,
  type PivotGridViewOptions,
} from './view/pivot-grid-view.js';

/**
 * Factory publik PivotGrid (langkah 3 ekspor API publik).
 *
 * `createPivotGrid(options, container?)` memetakan `PivotGridOptions` publik
 * ke opsi renderer internal dan mengembalikan `PivotGridApi` bertipe.
 *
 * Pemetaan opsi:
 * - `dataSource` wajib array dan dipetakan ke `data` renderer;
 *   `DataStore`/`PivotStore` remote MELEMPAR error saat konstruksi maupun saat
 *   diganti lewat `option('dataSource', ...)` karena belum didukung.
 * - `fields`, `showGrandTotals`, `grandTotalsPosition`, `showSubtotals`,
 *   `expandAll`, `rowHeaderWidth`, `columnHeaderHeight`, `fieldChooser`,
 *   `stateStoring`, `cellTemplate`, dan seluruh callback `on*` diteruskan ke
 *   renderer. `cellTemplate` dirender ke sel data lewat template bridge core.
 * - `rtlEnabled`, `locale`, `export`, dan `onExported` ikut disimpan dan
 *   dikembalikan getter `option()` tanpa efek; implementasi RTL/locale/export
 *   belum tersedia.
 *
 * `container` opsional: bila diberikan, root grid, toolbar field chooser, dan
 * bantuan aksesibilitas dipasang di dalamnya. Bila tidak diberikan, factory
 * memakai host yang tidak terpasang ke DOM; `api.element` adalah root grid
 * yang dapat di-append pemanggil, sedangkan toolbar/bantuan tetap berada di
 * host tersebut. Berikan `container` agar field chooser dan live region ikut
 * terpasang.
 *
 * Method yang belum diimplementasikan tetap disediakan agar tipe
 * `PivotGridApi` terpenuhi, tetapi MELEMPAR error eksplisit (bukan no-op):
 * `drillDown` (PV-014), `exportToCsv` (PV-019), dan `exportToExcel` (PV-020).
 * `onExported` tidak pernah dipanggil.
 */
export function createPivotGrid<T>(
  options: PivotGridOptions<T>,
  container?: HTMLElement,
): PivotGridApi<T> {
  const dataSource = requireArrayDataSource(options.dataSource);
  const host = container ?? document.createElement('div');
  const view = createPivotGridView<T>(toViewOptions(options, host, dataSource));
  return createPublicApi(view, dataSource);
}

/** Validasi bentuk `dataSource` yang didukung factory saat ini. */
function requireArrayDataSource<T>(
  dataSource: PivotDataSourceInput<T> | PivotStore,
): readonly T[] {
  if (!Array.isArray(dataSource)) {
    throw new Error(
      'createPivotGrid: dataSource harus berupa array data; DataStore/PivotStore remote belum didukung.',
    );
  }
  return dataSource as readonly T[];
}

/**
 * Petakan opsi publik ke opsi renderer internal. Opsi yang belum berefek
 * tetap diteruskan agar tersimpan dan dapat dibaca kembali lewat `option()`.
 */
function toViewOptions<T>(
  options: PivotGridOptions<T>,
  container: HTMLElement,
  dataSource: readonly T[],
): PivotGridViewOptions<T> {
  return {
    container,
    data: dataSource,
    dataSource,
    fields: options.fields,
    showGrandTotals: options.showGrandTotals,
    grandTotalsPosition: options.grandTotalsPosition,
    showSubtotals: options.showSubtotals,
    expandAll: options.expandAll,
    rowHeaderWidth: options.rowHeaderWidth,
    columnHeaderHeight: options.columnHeaderHeight,
    fieldChooser: options.fieldChooser,
    stateStoring: options.stateStoring,
    rtlEnabled: options.rtlEnabled,
    locale: options.locale,
    cellTemplate: options.cellTemplate,
    export: options.export,
    onCellClick: options.onCellClick,
    onCellPrepared: options.onCellPrepared,
    onFieldValueExpanded: options.onFieldValueExpanded,
    onFieldValueCollapsed: options.onFieldValueCollapsed,
    onExported: options.onExported,
    onStateChanged: options.onStateChanged,
    onDisposing: options.onDisposing,
  };
}

/** Bungkus renderer internal menjadi objek `PivotGridApi` publik. */
function createPublicApi<T>(
  view: PivotGridView<T>,
  fallbackDataSource: PivotDataSourceInput<T>,
): PivotGridApi<T> {
  function option<K extends keyof PivotGridOptions<T>>(
    name: K,
  ): PivotGridOptions<T>[K];
  function option<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): void;
  function option<K extends keyof PivotGridOptions<T>>(
    name: K,
    ...rest: [value?: PivotGridOptions<T>[K]]
  ): PivotGridOptions<T>[K] | void {
    if (rest.length > 0) {
      const value = rest[0] as PivotGridOptions<T>[K];
      // Jaga kontrak factory yang sama saat `dataSource` diganti lewat
      // `option()`: remote store non-array tetap ditolak, bukan disimpan diam.
      if (name === 'dataSource') {
        requireArrayDataSource(value as PivotDataSourceInput<T> | PivotStore);
      }
      view.option(name, value);
      return;
    }
    return view.option(name);
  }

  return {
    get isDisposed(): boolean {
      return view.isDisposed;
    },
    element: view.element,
    option,
    beginUpdate: () => view.beginUpdate(),
    endUpdate: () => view.endUpdate(),
    refresh: () => view.refresh(),
    repaint: () => view.repaint(),
    // Opsi publik `dataSource` wajib array di factory, jadi fallback ini
    // memastikan `getDataSource()` tidak pernah mengembalikan `undefined`.
    getDataSource: () => view.getDataSource() ?? fallbackDataSource,
    getFieldValues: (fieldId) => view.getFieldValues(fieldId),
    getFieldArea: (fieldId) => view.getFieldArea(fieldId),
    expandAll: () => view.expandAll(),
    collapseAll: () => view.collapseAll(),
    expandRow: (path) => view.expandRow(path),
    collapseRow: (path) => view.collapseRow(path),
    expandColumn: (path) => view.expandColumn(path),
    collapseColumn: (path) => view.collapseColumn(path),
    drillDown: () => notImplemented('drillDown', 'PV-014'),
    exportToCsv: async () => notImplemented('exportToCsv', 'PV-019'),
    exportToExcel: async () => notImplemented('exportToExcel', 'PV-020'),
    getState: () => view.getState(),
    state: (next) => view.state(next),
    resetState: () => view.resetState(),
    dispose: () => view.destroy(),
  };
}

/** Error eksplisit untuk method `PivotGridApi` yang belum diimplementasikan. */
function notImplemented(method: string, ticket: string): never {
  throw new Error(`${method} belum diimplementasikan (${ticket})`);
}

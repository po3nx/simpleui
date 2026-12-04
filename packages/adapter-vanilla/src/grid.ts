import type { Key, SortDescriptor } from '@simpleuijs/core';
import {
  createFocusModel,
  createGridView,
  createGridStateStore,
  createRowRenderer,
  normalizeColumnModel,
  type ColumnOptions,
  type ColumnState,
  type GridView,
  type RowRenderer,
  type EditingUiOptions,
  type SummaryItem,
  type MasterDetailOptions,
  type GroupNode,
} from '@simpleuijs/datagrid';

/**
 * Adapter vanilla DataGrid (DG-053): API framework-agnostic + plugin jQuery
 * opsional.
 */

type RowRecord = Record<string, unknown>;

export interface VanillaDataGridOptions {
  readonly columns: readonly ColumnOptions<RowRecord>[];
  readonly rows: readonly RowRecord[];
  readonly keyExpr?: string | ((row: RowRecord) => Key) | undefined;
  readonly rowHeight?: number | undefined;
  readonly pageIndex?: number | undefined;
  readonly pageSize?: number | undefined;
  readonly totalCount?: number | undefined;
  readonly sortBy?: readonly SortDescriptor[] | undefined;
  readonly selectionMode?: 'none' | 'single' | 'multiple' | undefined;
  readonly selectedKeys?: readonly Key[] | undefined;
  readonly onSortChange?:
    ((sortBy: readonly SortDescriptor[]) => void) | undefined;
  readonly onPageChange?:
    ((state: { pageIndex: number; pageSize: number }) => void) | undefined;
  readonly onSelectionChange?: ((keys: readonly Key[]) => void) | undefined;
  readonly onSearchChange?: ((query: string) => void) | undefined;
  readonly viewOptions?: Readonly<Record<string, unknown>> | undefined;
  readonly rtl?: boolean | undefined;
  readonly editing?: EditingUiOptions<Record<string, unknown>> | undefined;
  readonly groupBy?: readonly string[] | undefined;
  readonly rowTemplate?:
    | ((
        container: HTMLElement,
        context: { row: RowRecord; key: Key; index: number },
      ) => void)
    | undefined;
  readonly groupTemplate?:
    | ((
        container: HTMLElement,
        context: { node: GroupNode<RowRecord>; expanded: boolean },
      ) => void)
    | undefined;
  readonly masterDetail?: MasterDetailOptions<RowRecord> | undefined;
  readonly groupSummaryItems?: readonly SummaryItem<RowRecord>[] | undefined;
  readonly expandedGroups?: readonly string[] | undefined;
  readonly onGroupToggle?:
    ((groupKey: string, expanded: boolean) => void) | undefined;
  readonly locale?: string | undefined;
  readonly status?:
    'loading' | 'empty' | 'no-data' | 'error' | null | undefined;
  readonly statusMessage?: string | undefined;
}

export interface VanillaDataGrid {
  readonly element: HTMLElement;
  update(options: VanillaDataGridOptions): void;
  destroy(): void;
}

function keyResolver(
  keyExpr: VanillaDataGridOptions['keyExpr'],
): (row: RowRecord) => Key {
  if (typeof keyExpr === 'function') return keyExpr;
  if (typeof keyExpr === 'string') return (row) => row[keyExpr] as Key;
  return (row) => row['id'] as Key;
}

function syncLocale(
  next: string | undefined,
  previous: string | undefined,
  renderer: { setLocale(locale: string | undefined): void } | undefined,
): void {
  if (next !== previous) renderer?.setLocale(next);
}

function syncStatus(
  next: string | null | undefined,
  previous: string | null | undefined,
  apply: () => void,
): void {
  if (next !== previous) apply();
}

/** Teruskan perubahan visibilitas ke handler `viewOptions` bila ada. */
function forwardVisibility(
  options: VanillaDataGridOptions,
  hidden: readonly string[],
): void {
  const fromView = options.viewOptions?.['onVisibilityChange'];
  if (typeof fromView === 'function') {
    (fromView as (h: readonly string[]) => void)(hidden);
  }
}

/**
 * Handler yang tidak dikirim ulang tetap aktif: `update` parsial tidak boleh
 * mematikan interaksi yang sudah tersambung.
 */
function withPreservedHandlers(
  next: VanillaDataGridOptions,
  previous: VanillaDataGridOptions,
): VanillaDataGridOptions {
  const keep = <K extends keyof VanillaDataGridOptions>(
    key: K,
  ): VanillaDataGridOptions[K] => next[key] ?? previous[key];
  return {
    ...next,
    onSortChange: keep('onSortChange'),
    onPageChange: keep('onPageChange'),
    onSelectionChange: keep('onSelectionChange'),
    onSearchChange: keep('onSearchChange'),
  };
}

class VanillaDataGridImpl implements VanillaDataGrid {
  readonly element: HTMLElement;
  #options: VanillaDataGridOptions;
  #columns: readonly ColumnState<RowRecord>[];
  #rows: readonly RowRecord[];
  #keyOf: (row: RowRecord) => Key;
  #hidden: readonly string[] = [];
  #state = createGridStateStore();
  #view: GridView<RowRecord>;
  #renderer: RowRenderer<RowRecord>;

  constructor(container: HTMLElement, options: VanillaDataGridOptions) {
    this.#options = options;
    this.#columns = normalizeColumnModel(options.columns);
    this.#rows = options.rows;
    this.#keyOf = keyResolver(options.keyExpr);
    this.#view = this.#createView(container);
    this.element = this.#view.host;
    this.#renderer = createRowRenderer<RowRecord>({
      gridElement: this.#view.element,
      viewportElement: this.#view.viewportElement,
      spacerElement: this.#view.spacerElement,
      rowsElement: this.#view.rowsElement,
      columns: this.#rendererColumns(),
      rows: this.#rows,
      keyOf: this.#keyOf,
      ...(options.rowHeight !== undefined
        ? { rowHeight: options.rowHeight }
        : {}),
      ...(options.locale !== undefined ? { locale: options.locale } : {}),
      isSelected: (row) => this.#view.isSelectedKey(this.#keyOf(row)),
      selectionChanges: (listener) => this.#view.subscribeSelection(listener),
      liveElement: this.#view.liveElement,
      rtl: this.#options.rtl === true,
      ...(this.#options.editing ? { editing: this.#options.editing } : {}),
      ...(this.#options.groupBy ? { groupBy: this.#options.groupBy } : {}),
      ...(this.#options.expandedGroups
        ? { expandedGroups: this.#options.expandedGroups }
        : {}),
      ...(this.#options.onGroupToggle
        ? { onGroupToggle: this.#options.onGroupToggle }
        : {}),
      ...(this.#options.masterDetail
        ? { masterDetail: this.#options.masterDetail }
        : {}),
      ...(this.#options.rowTemplate
        ? { rowTemplate: this.#options.rowTemplate }
        : {}),
      ...(this.#options.groupTemplate
        ? { groupTemplate: this.#options.groupTemplate }
        : {}),
      ...(this.#options.groupSummaryItems
        ? { groupSummaryItems: this.#options.groupSummaryItems }
        : {}),
      focus: createFocusModel<RowRecord>({
        state: this.#state,
        columns: this.#columns,
        getRowKeys: () => this.#rows.map(this.#keyOf),
      }),
    });
    this.#applyStatus();
  }

  #applyStatus(): void {
    this.#view.setStatus(this.#options.status ?? null, {
      ...(this.#options.statusMessage !== undefined
        ? { message: this.#options.statusMessage }
        : {}),
      retryable: false,
    });
  }

  #createView(container: HTMLElement): GridView<RowRecord> {
    const options = this.#options;
    const keyOf = this.#keyOf;
    return createGridView<RowRecord>({
      container,
      columns: this.#columns,
      rowCount: this.#rows.length,
      rtl: options.rtl === true,
      ...(options.viewOptions ?? {}),
      ...(options.rowHeight !== undefined
        ? { rowHeight: options.rowHeight }
        : {}),
      ...(options.sortBy !== undefined ? { sortBy: options.sortBy } : {}),
      pageIndex: options.pageIndex ?? 0,
      pageSize: options.pageSize ?? 20,
      totalCount: options.totalCount ?? this.#rows.length,
      pager: true,
      ...(options.selectionMode !== undefined
        ? { selectionMode: options.selectionMode }
        : {}),
      rowKey: keyOf,
      getVisibleKeys: () => this.#rows.map(keyOf),
      ...(options.selectedKeys !== undefined
        ? { selectedKeys: options.selectedKeys }
        : {}),
      // Callback memakai opsi TERKINI (`this.#options`), bukan hasil tangkapan
      // saat grid dibuat: konsumen yang memanggil `update()` di dalam handler
      // tidak boleh ditimpa balik dengan nilai lama.
      onSortChange: (next) => {
        this.#options.onSortChange?.(next);
        const controlled = this.#options.sortBy;
        if (controlled) this.#view.setSorting(controlled);
      },
      onPageChange: (state) => this.#options.onPageChange?.(state),
      onSelectionChange: (keys) => {
        this.#options.onSelectionChange?.(keys);
        const controlled = this.#options.selectedKeys;
        if (controlled) {
          this.#view.setSelection(controlled);
          this.#renderer.setRows(this.#rows);
        }
      },
      onVisibilityChange: (hidden) => {
        // Kolom tersembunyi harus ikut dicabut dari baris; view hanya
        // merender ulang header.
        this.#hidden = hidden;
        this.#renderer?.setColumns(this.#rendererColumns());
        forwardVisibility(this.#options, hidden);
      },
      onSearchChange: (query, fields) => {
        const current = this.#options;
        if (current.onSearchChange) {
          current.onSearchChange(query);
          return;
        }
        // Handler boleh datang dari `viewOptions` (dipakai parity harness).
        const fromView = current.viewOptions?.['onSearchChange'];
        if (typeof fromView === 'function') {
          (fromView as (q: string, f: readonly string[]) => void)(
            query,
            fields,
          );
        }
      },
    });
  }

  #rendererColumns(): readonly ColumnState<RowRecord>[] {
    const hidden = new Set(this.#hidden);
    const columns = this.#columns.filter((column) => !hidden.has(column.id));
    const selection = this.#view?.selectionColumn;
    return selection
      ? [selection as ColumnState<RowRecord>, ...columns]
      : columns;
  }

  update(options: VanillaDataGridOptions): void {
    if (options.columns !== this.#options.columns) {
      this.#columns = normalizeColumnModel(options.columns);
      this.#view.setColumns(this.#columns);
      this.#renderer.setColumns(this.#rendererColumns());
    }
    if (options.rows !== this.#rows) {
      this.#rows = options.rows;
      this.#renderer.setRows(this.#rows);
      this.#view.setRowCount(this.#rows.length);
    }
    if (options.sortBy) this.#view.setSorting(options.sortBy);
    if (options.selectedKeys) {
      this.#view.setSelection(options.selectedKeys);
      this.#renderer.setRows(this.#rows);
    }
    this.#view.setPaging({
      pageIndex: options.pageIndex ?? 0,
      pageSize: options.pageSize ?? 20,
      totalCount: options.totalCount ?? this.#rows.length,
      itemCount: this.#rows.length,
    });
    const previous = this.#options;
    this.#options = withPreservedHandlers(options, previous);
    syncLocale(options.locale, previous.locale, this.#renderer);
    syncStatus(options.status, previous.status, () => this.#applyStatus());
    if (
      options.groupBy !== previous.groupBy ||
      options.expandedGroups !== previous.expandedGroups
    ) {
      this.#renderer.setGrouping(
        options.groupBy ?? [],
        options.expandedGroups ?? [],
      );
    }
  }

  destroy(): void {
    this.#renderer.dispose();
    this.#view.dispose();
  }
}

export function createDataGrid(
  container: HTMLElement,
  options: VanillaDataGridOptions,
): VanillaDataGrid {
  return new VanillaDataGridImpl(container, options);
}

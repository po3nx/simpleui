import { createElement, useEffect, useRef, type ReactElement } from 'react';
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
 * Adapter React DataGrid (DG-050): StrictMode-safe, controlled props untuk
 * sort/page/selection, dan update data tanpa re-mount.
 */

export interface DataGridProps<T extends object> {
  readonly columns: readonly ColumnOptions<T>[];
  readonly rows: readonly T[];
  readonly keyExpr?: keyof T | ((row: T) => Key);
  readonly rowHeight?: number;
  readonly pageIndex?: number;
  readonly pageSize?: number;
  readonly totalCount?: number | null;
  readonly sortBy?: readonly SortDescriptor[];
  readonly selectionMode?: 'none' | 'single' | 'multiple';
  readonly selectedKeys?: readonly Key[];
  readonly onSortChange?: (
    sortBy: readonly { selector: string; desc?: boolean }[],
  ) => void;
  readonly onSearchChange?: (query: string) => void;
  readonly onPageChange?: (state: {
    pageIndex: number;
    pageSize: number;
  }) => void;
  readonly onSelectionChange?: (keys: readonly Key[]) => void;
  readonly viewOptions?: Readonly<Record<string, unknown>> | undefined;
  readonly rtl?: boolean | undefined;
  readonly editing?: EditingUiOptions<T> | undefined;
  readonly groupBy?: readonly string[] | undefined;
  readonly rowTemplate?:
    | ((
        container: HTMLElement,
        context: { row: T; key: Key; index: number },
      ) => void)
    | undefined;
  readonly groupTemplate?:
    | ((
        container: HTMLElement,
        context: { node: GroupNode<T>; expanded: boolean },
      ) => void)
    | undefined;
  readonly masterDetail?: MasterDetailOptions<T> | undefined;
  readonly groupSummaryItems?: readonly SummaryItem<T>[] | undefined;
  readonly expandedGroups?: readonly string[] | undefined;
  readonly onGroupToggle?:
    ((groupKey: string, expanded: boolean) => void) | undefined;
  readonly locale?: string | undefined;
  readonly status?:
    'loading' | 'empty' | 'no-data' | 'error' | null | undefined;
  readonly statusMessage?: string | undefined;
}

function keyResolver<T extends object>(
  keyExpr: DataGridProps<T>['keyExpr'],
): (row: T) => Key {
  if (typeof keyExpr === 'function') return keyExpr;
  if (typeof keyExpr === 'string') {
    return (row) => (row as Record<string, unknown>)[keyExpr] as Key;
  }
  return (row) => (row as Record<string, unknown>)['id'] as Key;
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

function hiddenColumnsFrom(
  viewOptions: Readonly<Record<string, unknown>> | undefined,
): readonly string[] {
  const hidden = viewOptions?.['hiddenColumns'];
  return Array.isArray(hidden)
    ? hidden.filter(
        (columnId): columnId is string => typeof columnId === 'string',
      )
    : [];
}

interface GridUpdateContext<T extends object> {
  readonly next: DataGridProps<T>;
  readonly previous: DataGridProps<T>;
  readonly rows: readonly T[];
  readonly view: GridView<T>;
  readonly setColumns: (columns: readonly ColumnState<T>[]) => void;
  readonly setRows: (rows: readonly T[]) => void;
}

function syncGridUpdate<T extends object>({
  next,
  previous,
  rows,
  view,
  setColumns,
  setRows,
}: GridUpdateContext<T>): void {
  const columnsChanged = next.columns !== previous.columns;
  if (columnsChanged) setColumns(normalizeColumnModel(next.columns));
  if (next.rows !== rows) {
    setRows(next.rows);
    view.setRowCount(next.rows.length);
  } else if (columnsChanged) {
    setRows(next.rows);
  }
  if (next.sortBy) view.setSorting(next.sortBy);
  if (next.selectedKeys) {
    view.setSelection(next.selectedKeys);
    setRows(next.rows);
  }
  view.setPaging({
    pageIndex: next.pageIndex ?? 0,
    pageSize: next.pageSize ?? 20,
    totalCount: next.totalCount ?? next.rows.length,
    itemCount: next.rows.length,
  });
}

function syncHiddenColumns<T extends object>(
  next: DataGridProps<T>,
  previous: DataGridProps<T>,
  view: GridView<T>,
  setHidden: (hidden: readonly string[]) => void,
): boolean {
  if (
    next.viewOptions?.['hiddenColumns'] ===
    previous.viewOptions?.['hiddenColumns']
  ) {
    return false;
  }
  const hidden = hiddenColumnsFrom(next.viewOptions);
  view.setHiddenColumns(hidden);
  setHidden(hidden);
  return true;
}

class ReactGridController<T extends object> {
  readonly #host: HTMLElement;
  #props: DataGridProps<T>;
  #columns: readonly ColumnState<T>[];
  #hidden: readonly string[] = [];
  #rows: readonly T[];
  #keyOf: (row: T) => Key;
  #state = createGridStateStore();
  #view: GridView<T> | undefined;
  #renderer: RowRenderer<T> | undefined;

  constructor(host: HTMLElement, props: DataGridProps<T>) {
    this.#host = host;
    this.#props = props;
    this.#columns = normalizeColumnModel(props.columns);
    this.#hidden = hiddenColumnsFrom(props.viewOptions);
    this.#rows = props.rows;
    this.#keyOf = keyResolver(props.keyExpr);
    this.#mount();
  }

  #mount(): void {
    const props = this.#props;
    const keyOf = this.#keyOf;
    this.#view = createGridView<T>({
      container: this.#host,
      columns: this.#columns,
      rowCount: this.#rows.length,
      rtl: props.rtl === true,
      ...(props.viewOptions ?? {}),
      ...(props.rowHeight !== undefined ? { rowHeight: props.rowHeight } : {}),
      ...(props.sortBy !== undefined ? { sortBy: props.sortBy } : {}),
      pageIndex: props.pageIndex ?? 0,
      pageSize: props.pageSize ?? 20,
      totalCount: props.totalCount ?? this.#rows.length,
      pager: true,
      ...(props.selectionMode !== undefined
        ? { selectionMode: props.selectionMode }
        : {}),
      rowKey: keyOf,
      getVisibleKeys: () => this.#rows.map(keyOf),
      ...(props.selectedKeys !== undefined
        ? { selectedKeys: props.selectedKeys }
        : {}),
      onSortChange: (next) => {
        props.onSortChange?.(next);
        // Controlled read-only: kembali ke props bila parent tidak mengubahnya.
        if (props.sortBy) this.#view?.setSorting(props.sortBy);
      },
      onPageChange: (state) => props.onPageChange?.(state),
      ...(this.#props.onSearchChange !== undefined
        ? {
            onSearchChange: (query: string) =>
              this.#props.onSearchChange?.(query),
          }
        : {}),
      onVisibilityChange: (hidden) => {
        // Header dirender ulang oleh view; baris harus ikut disaring.
        this.#hidden = hidden;
        this.#renderer?.setColumns(this.#rendererColumns());
        const fromView = this.#props.viewOptions?.['onVisibilityChange'];
        if (typeof fromView === 'function') {
          (fromView as (h: readonly string[]) => void)(hidden);
        }
      },
      onSelectionChange: (keys) => {
        props.onSelectionChange?.(keys);
        if (props.selectedKeys) {
          this.#view?.setSelection(props.selectedKeys);
          this.#renderer?.setRows(this.#rows);
        }
      },
    });

    this.#renderer = this.#createRenderer(keyOf);
    this.#applyStatus();
  }

  #applyStatus(): void {
    this.#view?.setStatus(this.#props.status ?? null, {
      ...(this.#props.statusMessage !== undefined
        ? { message: this.#props.statusMessage }
        : {}),
      retryable: false,
    });
  }

  #rendererColumns(): readonly ColumnState<T>[] {
    const hidden = new Set(this.#hidden);
    const columns = this.#columns.filter((column) => !hidden.has(column.id));
    const selection = this.#view?.selectionColumn;
    return selection ? [selection as ColumnState<T>, ...columns] : columns;
  }

  #createRenderer(keyOf: (row: T) => Key): RowRenderer<T> {
    const view = this.#view;
    if (!view) throw new Error('view belum dibuat');
    const focus = createFocusModel<Record<string, unknown>>({
      state: this.#state,
      columns: this.#columns as never,
      getRowKeys: () => this.#rows.map(keyOf),
    });
    return createRowRenderer<T>({
      gridElement: view.element,
      viewportElement: view.viewportElement,
      spacerElement: view.spacerElement,
      rowsElement: view.rowsElement,
      columns: this.#rendererColumns(),
      rows: this.#rows,
      keyOf,
      ...(this.#props.rowHeight !== undefined
        ? { rowHeight: this.#props.rowHeight }
        : {}),
      ...(this.#props.locale !== undefined
        ? { locale: this.#props.locale }
        : {}),
      isSelected: (row) => view.isSelectedKey(keyOf(row)) ?? false,
      selectionChanges: (listener) =>
        view.subscribeSelection(listener) ?? (() => {}),
      ...(this.#props.editing ? { editing: this.#props.editing } : {}),
      ...(this.#props.groupBy ? { groupBy: this.#props.groupBy } : {}),
      ...(this.#props.expandedGroups
        ? { expandedGroups: this.#props.expandedGroups }
        : {}),
      ...(this.#props.onGroupToggle
        ? { onGroupToggle: this.#props.onGroupToggle }
        : {}),
      ...(this.#props.masterDetail
        ? { masterDetail: this.#props.masterDetail }
        : {}),
      ...(this.#props.rowTemplate
        ? { rowTemplate: this.#props.rowTemplate }
        : {}),
      ...(this.#props.groupTemplate
        ? { groupTemplate: this.#props.groupTemplate }
        : {}),
      ...(this.#props.groupSummaryItems
        ? { groupSummaryItems: this.#props.groupSummaryItems }
        : {}),
      focus: focus as never,
      liveElement: view.liveElement,
      rtl: this.#props.rtl === true,
    });
  }

  update(props: DataGridProps<T>): void {
    const view = this.#view;
    if (!view) return;
    if (
      syncHiddenColumns(props, this.#props, view, (hidden) => {
        this.#hidden = hidden;
      })
    ) {
      this.#renderer?.setColumns(this.#rendererColumns());
    }

    const previous = this.#props;
    syncGridUpdate({
      next: props,
      previous,
      rows: this.#rows,
      view,
      setColumns: (columns) => {
        this.#columns = columns;
        view.setColumns(columns);
        this.#renderer?.setColumns(this.#rendererColumns());
      },
      setRows: (rows) => {
        this.#rows = rows;
        this.#renderer?.setRows(rows);
      },
    });
    this.#props = props;
    syncLocale(props.locale, previous.locale, this.#renderer);
    syncStatus(props.status, previous.status, () => this.#applyStatus());
  }

  dispose(): void {
    this.#renderer?.dispose();
    this.#view?.dispose();
    this.#renderer = undefined;
    this.#view = undefined;
  }
}

export function DataGrid<T extends object>(
  props: DataGridProps<T>,
): ReactElement {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ReactGridController<T> | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const controller = new ReactGridController(host, propsRef.current);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.update(props);
  });

  return createElement('div', {
    ref: hostRef,
    className: 'simpleui-react-grid',
    style: { height: '100%' },
  });
}

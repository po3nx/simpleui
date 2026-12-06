import {
  defineComponent,
  Fragment,
  h,
  onMounted,
  onUnmounted,
  ref,
  render,
  watch,
  type PropType,
  type Slots,
  type VNode,
} from 'vue';
import type { Key, SortDescriptor, TemplateRenderer } from '@simpleuijs/core';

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
 * Adapter Vue DataGrid (DG-051): v-model untuk sort/page/selection dan slot
 * cell/header. Mount/unmount bersih, update data tanpa re-mount.
 */

type RowRecord = Record<string, unknown>;

type GridStatusProp = 'loading' | 'empty' | 'no-data' | 'error' | null;
type SelectionModeProp = 'none' | 'single' | 'multiple';

export interface VueDataGridProps {
  readonly columns: readonly ColumnOptions<RowRecord>[];
  readonly rows: readonly RowRecord[];
  readonly keyExpr?: string | ((row: RowRecord) => Key);
  readonly rowHeight?: number;
  readonly pageIndex?: number;
  readonly pageSize?: number;
  readonly totalCount?: number;
  readonly sortBy?: readonly SortDescriptor[];
  readonly selectionMode?: 'none' | 'single' | 'multiple';
  readonly selectedKeys?: readonly Key[];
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

function keyResolver(
  keyExpr: VueDataGridProps['keyExpr'],
): (row: RowRecord) => Key {
  if (typeof keyExpr === 'function') return keyExpr;
  if (typeof keyExpr === 'string') return (row) => row[keyExpr] as Key;
  return (row) => row['id'] as Key;
}

type SlotFn = NonNullable<Slots[string]>;

function slotTemplate(slot: SlotFn): TemplateRenderer {
  return (container, context) => {
    let current = context;
    const draw = (): void => {
      const nodes = slot({
        value: current.value,
        row: current.row,
        column: current.column,
        index: current.index,
      }) as VNode[] | undefined;
      render(h(Fragment, null, nodes ?? []), container);
    };
    draw();
    return {
      update(next) {
        current = next;
        draw();
      },
      dispose() {
        render(null, container);
      },
    };
  };
}

function decorateColumns(
  columns: readonly ColumnOptions<RowRecord>[],
  slots: Slots,
): readonly ColumnOptions<RowRecord>[] {
  const cell = slots['cell']
    ? slotTemplate(slots['cell'] as SlotFn)
    : undefined;
  const header = slots['header']
    ? slotTemplate(slots['header'] as SlotFn)
    : undefined;
  if (!cell && !header) return columns;
  return columns.map((column) => ({
    ...column,
    ...(cell && !column.cellTemplate ? { cellTemplate: cell } : {}),
    ...(header && !column.headerCellTemplate
      ? { headerCellTemplate: header }
      : {}),
  }));
}

type EmitFn = (event: string, ...args: unknown[]) => void;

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

interface GridUpdateContext {
  readonly next: VueDataGridProps;
  readonly previous: VueDataGridProps;
  readonly rows: readonly RowRecord[];
  readonly slots: Slots;
  readonly view: GridView<RowRecord>;
  readonly renderer: RowRenderer<RowRecord> | undefined;
  readonly setColumns: (columns: readonly ColumnState<RowRecord>[]) => void;
  readonly setRows: (rows: readonly RowRecord[]) => void;
}

function syncGridUpdate({
  next,
  previous,
  rows,
  slots,
  view,
  renderer,
  setColumns,
  setRows,
}: GridUpdateContext): void {
  const columnsChanged = next.columns !== previous.columns;
  if (columnsChanged) {
    setColumns(normalizeColumnModel(decorateColumns(next.columns, slots)));
  }
  if (next.rows !== rows) {
    setRows(next.rows);
    view.setRowCount(next.rows.length);
  } else if (columnsChanged) {
    renderer?.setRows(next.rows);
  }
  if (next.sortBy) view.setSorting(next.sortBy);
  if (next.selectedKeys) {
    view.setSelection(next.selectedKeys);
    renderer?.setRows(next.rows);
  }
  view.setPaging({
    pageIndex: next.pageIndex ?? 0,
    pageSize: next.pageSize ?? 20,
    totalCount: next.totalCount ?? next.rows.length,
    itemCount: next.rows.length,
  });
}

function syncHiddenColumns(
  next: VueDataGridProps,
  previous: VueDataGridProps,
  view: GridView<RowRecord>,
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

class VueGridController {
  readonly #host: HTMLElement;
  readonly #slots: Slots;
  readonly #emit: EmitFn;
  #props: VueDataGridProps;
  #columns: readonly ColumnState<RowRecord>[];
  #hidden: readonly string[] = [];
  #rows: readonly RowRecord[];
  #keyOf: (row: RowRecord) => Key;
  #state = createGridStateStore();
  #view: GridView<RowRecord> | undefined;
  #renderer: RowRenderer<RowRecord> | undefined;

  constructor(
    host: HTMLElement,
    props: VueDataGridProps,
    slots: Slots,
    emit: EmitFn,
  ) {
    this.#host = host;
    this.#props = { ...props };
    this.#slots = slots;
    this.#emit = emit;
    this.#columns = normalizeColumnModel(decorateColumns(props.columns, slots));
    this.#hidden = hiddenColumnsFrom(props.viewOptions);
    this.#rows = props.rows;
    this.#keyOf = keyResolver(props.keyExpr);
    this.#mount();
    this.#applyStatus();
  }

  #rendererColumns(): readonly ColumnState<RowRecord>[] {
    const hidden = new Set(this.#hidden);
    const columns = this.#columns.filter((column) => !hidden.has(column.id));
    const selection = this.#view?.selectionColumn;
    return selection
      ? [selection as ColumnState<RowRecord>, ...columns]
      : columns;
  }

  #mount(): void {
    const props = this.#props;
    const keyOf = this.#keyOf;
    this.#view = createGridView<RowRecord>({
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
        this.#emit('update:sortBy', next);
        this.#emit('sortChange', next);
        if (props.sortBy) this.#view?.setSorting(props.sortBy);
      },
      onPageChange: (state) => {
        this.#emit('update:pageIndex', state.pageIndex);
        this.#emit('update:pageSize', state.pageSize);
        this.#emit('pageChange', state);
      },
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
        this.#emit('update:selectedKeys', keys);
        this.#emit('selectionChange', keys);
        if (props.selectedKeys) {
          this.#view?.setSelection(props.selectedKeys);
          this.#renderer?.setRows(this.#rows);
        }
      },
    });

    this.#renderer = this.#createRenderer(keyOf);
  }

  #applyStatus(): void {
    this.#view?.setStatus(this.#props.status ?? null, {
      ...(this.#props.statusMessage !== undefined
        ? { message: this.#props.statusMessage }
        : {}),
      retryable: false,
    });
  }

  #createRenderer(keyOf: (row: RowRecord) => Key): RowRenderer<RowRecord> {
    const view = this.#view;
    if (!view) throw new Error('view belum dibuat');
    const focus = createFocusModel<RowRecord>({
      state: this.#state,
      columns: this.#columns,
      getRowKeys: () => this.#rows.map(keyOf),
    });
    return createRowRenderer<RowRecord>({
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
      focus,
      liveElement: view.liveElement,
      rtl: this.#props.rtl === true,
      ...(this.#props.editing ? { editing: this.#props.editing } : {}),
      ...(this.#props.groupBy ? { groupBy: this.#props.groupBy } : {}),
      ...(this.#props.expandedGroups
        ? { expandedGroups: this.#props.expandedGroups }
        : {}),
      ...(this.#props.onGroupToggle
        ? { onGroupToggle: this.#props.onGroupToggle }
        : {}),
    });
  }

  update(props: VueDataGridProps): void {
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
      slots: this.#slots,
      view,
      renderer: this.#renderer,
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
    this.#props = { ...props };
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

export const DataGrid = defineComponent({
  name: 'SimpleUIDataGrid',
  props: {
    columns: {
      type: Array as PropType<readonly ColumnOptions<RowRecord>[]>,
      required: true,
    },
    rows: { type: Array as PropType<readonly RowRecord[]>, required: true },
    keyExpr: [String, Function] as PropType<string | ((row: RowRecord) => Key)>,
    rowHeight: { type: Number, default: undefined },
    pageIndex: { type: Number, default: undefined },
    pageSize: { type: Number, default: undefined },
    totalCount: { type: Number, default: undefined },
    sortBy: Array as PropType<readonly SortDescriptor[]>,
    selectionMode: {
      type: String as PropType<SelectionModeProp>,
      default: undefined,
    },
    selectedKeys: {
      type: Array as PropType<readonly Key[]>,
      default: undefined,
    },
    viewOptions: {
      type: Object as PropType<Readonly<Record<string, unknown>>>,
      default: undefined,
    },
    rtl: { type: Boolean, default: false },
    groupBy: {
      type: Array as PropType<readonly string[]>,
      default: undefined,
    },
    groupSummaryItems: {
      type: Array as PropType<readonly SummaryItem<RowRecord>[]>,
      default: undefined,
    },
    masterDetail: {
      type: Object as PropType<MasterDetailOptions<RowRecord>>,
      default: undefined,
    },
    rowTemplate: { type: Function, default: undefined },
    groupTemplate: { type: Function, default: undefined },
    expandedGroups: {
      type: Array as PropType<readonly string[]>,
      default: undefined,
    },
    onGroupToggle: { type: Function, default: undefined },
    locale: { type: String, default: undefined },
    status: { type: String as PropType<GridStatusProp>, default: undefined },
    statusMessage: { type: String, default: undefined },
  },
  emits: [
    'update:sortBy',
    'update:pageIndex',
    'update:pageSize',
    'update:selectedKeys',
    'sortChange',
    'pageChange',
    'selectionChange',
  ],
  setup(props, { emit, slots }) {
    const host = ref<HTMLElement | null>(null);
    let controller: VueGridController | null = null;

    onMounted(() => {
      if (host.value) {
        controller = new VueGridController(
          host.value,
          props as VueDataGridProps,
          slots,
          emit as EmitFn,
        );
      }
    });
    onUnmounted(() => {
      controller?.dispose();
      controller = null;
    });
    const updateController = (): void =>
      controller?.update(props as VueDataGridProps);
    watch(
      () => [
        props.columns,
        props.rows,
        props.sortBy,
        props.pageIndex,
        props.pageSize,
        props.totalCount,
        props.selectedKeys,
        props.viewOptions,
      ],
      updateController,
    );

    return () =>
      h('div', {
        ref: host,
        class: 'simpleui-vue-grid',
        style: { height: '100%' },
      });
  },
});

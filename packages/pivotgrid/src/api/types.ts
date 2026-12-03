import type {
  DataStore,
  FilterExpression,
  Key,
  TemplateRenderer,
} from '@simpleuijs/core';

/**
 * Tipe publik PivotGrid (PV-002). Kontrak: docs/components/pivotgrid/README.md
 * §4–6. Tipe read-only; semua nama opsi/event identik lintas framework.
 */

export type PivotErrorCode =
  'SUI-PV-001' | 'SUI-PV-002' | 'SUI-PV-003' | 'SUI-PV-004' | 'SUI-PV-005';

export type PivotFieldArea = 'row' | 'column' | 'data' | 'filter' | 'hidden';

export type PivotDataType = 'string' | 'number' | 'date' | 'boolean';

export type PivotSummaryType =
  'sum' | 'count' | 'min' | 'max' | 'avg' | 'custom';

export interface PivotFormat {
  readonly type?: 'number' | 'currency' | 'percent' | 'date' | 'decimal';
  readonly precision?: number;
  readonly currency?: string;
  readonly dateStyle?: 'short' | 'medium' | 'long';
}

export interface PivotField<T = unknown> {
  readonly id: string;
  readonly dataField?:
    Extract<keyof T, string> | (string & Record<never, never>);
  readonly caption: string;
  readonly area: PivotFieldArea;
  readonly dataType?: PivotDataType;
  readonly summaryType?: PivotSummaryType;
  readonly calculateSummary?: (values: readonly unknown[]) => number | null;
  readonly format?: PivotFormat;
  readonly sortOrder?: 'asc' | 'desc';
  readonly filterValues?: readonly unknown[];
  readonly allowSorting?: boolean;
  readonly allowFiltering?: boolean;
  readonly allowExpanding?: boolean;
  readonly visible?: boolean;
}

export type PivotDataSourceInput<T> = readonly T[] | DataStore<T>;

export interface PivotLoadOptions {
  readonly rows: readonly string[];
  readonly columns: readonly string[];
  readonly measures: readonly string[];
  readonly filter?: FilterExpression;
  readonly signal?: AbortSignal;
}

export interface PivotLoadCell {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly values: Readonly<Record<string, number | null>>;
}

export interface PivotLoadResult {
  readonly cells: readonly PivotLoadCell[];
  readonly rowMembers?: Readonly<Record<string, readonly string[]>>;
  readonly columnMembers?: Readonly<Record<string, readonly string[]>>;
}

/** Kontrak remote pivot; validasi path/filter menjadi tanggung jawab store. */
export interface PivotStore {
  load(options: PivotLoadOptions): Promise<PivotLoadResult>;
}

export interface PivotStateStoringOptions {
  readonly enabled: boolean;
  readonly storageKey?: string;
  readonly type?: 'localStorage' | 'sessionStorage' | 'memory';
  readonly savingTimeout?: number;
}

export interface PivotFieldState {
  readonly id: string;
  readonly area: PivotFieldArea;
  readonly sortOrder?: 'asc' | 'desc';
  readonly filterValues?: readonly unknown[];
}

export interface PivotState {
  readonly version: 1;
  readonly fields: readonly PivotFieldState[];
  readonly expandedRows: readonly (readonly string[])[];
  readonly expandedColumns: readonly (readonly string[])[];
}

export interface PivotCellClickEvent<T = unknown> {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly value: number | null;
  readonly rowData: readonly T[];
  cancel(): void;
}

export interface PivotCellPreparedEvent {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly value: number | null;
  readonly element: HTMLElement;
}

export interface PivotExpandEvent {
  readonly axis: 'row' | 'column';
  readonly path: readonly string[];
  readonly expanded: boolean;
  cancel(): void;
}

export interface PivotExportedEvent {
  readonly format: 'csv' | 'xlsx';
  readonly fileName: string;
}

export interface PivotStateChangedEvent {
  readonly state: PivotState;
}

export interface PivotDisposingEvent {
  readonly element: HTMLElement;
}

export interface PivotGridOptions<T = unknown> {
  readonly dataSource: PivotDataSourceInput<T> | PivotStore;
  readonly fields: readonly PivotField<T>[];
  readonly showGrandTotals?: 'both' | 'rows' | 'columns' | 'none';
  readonly grandTotalsPosition?: 'start' | 'end';
  readonly showSubtotals?: boolean;
  readonly expandAll?: boolean;
  readonly rowHeaderWidth?: number;
  readonly columnHeaderHeight?: number;
  readonly fieldChooser?: { readonly enabled: boolean };
  readonly export?: {
    readonly enabled: boolean;
    readonly formats: readonly ('csv' | 'xlsx')[];
  };
  readonly stateStoring?: PivotStateStoringOptions;
  readonly rtlEnabled?: boolean;
  readonly locale?: string;
  readonly cellTemplate?: TemplateRenderer;
  readonly onCellClick?: (event: PivotCellClickEvent<T>) => void;
  readonly onCellPrepared?: (event: PivotCellPreparedEvent) => void;
  readonly onFieldValueExpanded?: (event: PivotExpandEvent) => void;
  readonly onFieldValueCollapsed?: (event: PivotExpandEvent) => void;
  readonly onExported?: (event: PivotExportedEvent) => void;
  readonly onStateChanged?: (event: PivotStateChangedEvent) => void;
  readonly onDisposing?: (event: PivotDisposingEvent) => void;
}

export interface PivotGridApi<T = unknown> {
  readonly isDisposed: boolean;
  readonly element: HTMLElement;
  option<K extends keyof PivotGridOptions<T>>(name: K): PivotGridOptions<T>[K];
  option<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): void;
  beginUpdate(): void;
  endUpdate(): void;
  refresh(): void;
  repaint(): void;
  getDataSource(): PivotDataSourceInput<T> | PivotStore;
  getFieldValues(fieldId: string): Promise<readonly unknown[]>;
  getFieldArea(fieldId: string): PivotFieldArea | undefined;
  expandAll(): void;
  collapseAll(): void;
  expandRow(path: readonly string[]): void;
  collapseRow(path: readonly string[]): void;
  expandColumn(path: readonly string[]): void;
  collapseColumn(path: readonly string[]): void;
  drillDown(
    rowPath: readonly string[],
    columnPath: readonly string[],
  ): readonly T[];
  exportToCsv(): Promise<string>;
  exportToExcel(): Promise<Uint8Array>;
  getState(): PivotState;
  state(next: PivotState): void;
  resetState(): void;
  dispose(): void;
}

export interface PivotCellReference {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly key: Key;
}

import {
  ChangeDetectionStrategy,
  Component,
  Input,
  NgZone,
  PLATFORM_ID,
  ViewChild,
  inject,
  type AfterViewInit,
  type ElementRef,
  type OnChanges,
  type OnDestroy,
} from '@angular/core';
import {
  createPivotGrid,
  type PivotGridApi,
  type PivotGridOptions,
} from '@simpleuijs/pivotgrid';
import { isBrowserEnvironment } from './grid.component.js';

/**
 * Adapter Angular PivotGrid (PV-023 bagian 1): standalone, OnPush,
 * zoneless-friendly, SSR guard. Membungkus `createPivotGrid` dengan host
 * `div` nyata, update opsi lewat API tanpa re-mount, callback selalu membaca
 * input terkini, dan cleanup idempoten.
 *
 * Input meneruskan seluruh opsi publik `PivotGridOptions` (tanpa `container`;
 * host disediakan adapter). Event memakai opsi callback (`onCellClick`, dst.),
 * bukan `@Output`, agar `cancel()` dapat dipanggil sinkron.
 */

export interface AngularPivotGridProps<T = unknown> {
  readonly dataSource: PivotGridOptions<T>['dataSource'];
  readonly fields: PivotGridOptions<T>['fields'];
  readonly showGrandTotals?: PivotGridOptions<T>['showGrandTotals'] | undefined;
  readonly grandTotalsPosition?:
    PivotGridOptions<T>['grandTotalsPosition'] | undefined;
  readonly showSubtotals?: PivotGridOptions<T>['showSubtotals'] | undefined;
  readonly expandAll?: PivotGridOptions<T>['expandAll'] | undefined;
  readonly rowHeaderWidth?: PivotGridOptions<T>['rowHeaderWidth'] | undefined;
  readonly columnHeaderHeight?:
    PivotGridOptions<T>['columnHeaderHeight'] | undefined;
  readonly fieldChooser?: PivotGridOptions<T>['fieldChooser'] | undefined;
  readonly stateStoring?: PivotGridOptions<T>['stateStoring'] | undefined;
  readonly rtlEnabled?: PivotGridOptions<T>['rtlEnabled'] | undefined;
  readonly locale?: PivotGridOptions<T>['locale'] | undefined;
  readonly cellTemplate?: PivotGridOptions<T>['cellTemplate'] | undefined;
  readonly export?: PivotGridOptions<T>['export'] | undefined;
  readonly onCellClick?: PivotGridOptions<T>['onCellClick'] | undefined;
  readonly onCellPrepared?: PivotGridOptions<T>['onCellPrepared'] | undefined;
  readonly onFieldValueExpanded?:
    PivotGridOptions<T>['onFieldValueExpanded'] | undefined;
  readonly onFieldValueCollapsed?:
    PivotGridOptions<T>['onFieldValueCollapsed'] | undefined;
  readonly onExported?: PivotGridOptions<T>['onExported'] | undefined;
  readonly onStateChanged?: PivotGridOptions<T>['onStateChanged'] | undefined;
  readonly onDisposing?: PivotGridOptions<T>['onDisposing'] | undefined;
}

type PivotOptions = PivotGridOptions<unknown>;
type PivotProps = AngularPivotGridProps<unknown>;

const PIVOT_OPTION_KEYS = [
  'dataSource',
  'fields',
  'showGrandTotals',
  'grandTotalsPosition',
  'showSubtotals',
  'expandAll',
  'rowHeaderWidth',
  'columnHeaderHeight',
  'fieldChooser',
  'stateStoring',
  'rtlEnabled',
  'locale',
  'cellTemplate',
  'export',
] as const;

type PivotOptionKey = (typeof PIVOT_OPTION_KEYS)[number];

/** Nilai opsi non-callback yang dibandingkan berdasarkan identitas (shallow). */
type PivotOptionValues = {
  readonly [K in PivotOptionKey]: PivotProps[K];
};

type DisplayOptionKey = Exclude<
  PivotOptionKey,
  | 'dataSource'
  | 'fields'
  | 'fieldChooser'
  | 'stateStoring'
  | 'rtlEnabled'
  | 'locale'
  | 'cellTemplate'
  | 'export'
>;

type BehaviorOptionKey = Exclude<
  PivotOptionKey,
  | 'dataSource'
  | 'fields'
  | 'showGrandTotals'
  | 'grandTotalsPosition'
  | 'showSubtotals'
  | 'expandAll'
  | 'rowHeaderWidth'
  | 'columnHeaderHeight'
>;

type CallbackOptionKey =
  | 'onCellClick'
  | 'onCellPrepared'
  | 'onFieldValueExpanded'
  | 'onFieldValueCollapsed'
  | 'onExported'
  | 'onStateChanged'
  | 'onDisposing';

/** Pembaca input komponen; dipanggil saat event agar handler selalu terkini. */
type PropsReader = () => AngularPivotGridProps<unknown>;

/** Opsi tampilan/layout yang hanya disalin saat terdefinisi. */
function displayOptions(
  props: AngularPivotGridProps<unknown>,
): Pick<PivotOptions, DisplayOptionKey> {
  return {
    ...(props.showGrandTotals !== undefined
      ? { showGrandTotals: props.showGrandTotals }
      : {}),
    ...(props.grandTotalsPosition !== undefined
      ? { grandTotalsPosition: props.grandTotalsPosition }
      : {}),
    ...(props.showSubtotals !== undefined
      ? { showSubtotals: props.showSubtotals }
      : {}),
    ...(props.expandAll !== undefined ? { expandAll: props.expandAll } : {}),
    ...(props.rowHeaderWidth !== undefined
      ? { rowHeaderWidth: props.rowHeaderWidth }
      : {}),
    ...(props.columnHeaderHeight !== undefined
      ? { columnHeaderHeight: props.columnHeaderHeight }
      : {}),
  };
}

/** Opsi perilaku/lifecycle yang hanya disalin saat terdefinisi. */
function behaviorOptions(
  props: AngularPivotGridProps<unknown>,
): Pick<PivotOptions, BehaviorOptionKey> {
  return {
    ...(props.fieldChooser !== undefined
      ? { fieldChooser: props.fieldChooser }
      : {}),
    ...(props.stateStoring !== undefined
      ? { stateStoring: props.stateStoring }
      : {}),
    ...(props.rtlEnabled !== undefined ? { rtlEnabled: props.rtlEnabled } : {}),
    ...(props.locale !== undefined ? { locale: props.locale } : {}),
    ...(props.cellTemplate !== undefined
      ? { cellTemplate: props.cellTemplate }
      : {}),
    ...(props.export !== undefined ? { export: props.export } : {}),
  };
}

/**
 * Wrapper callback stabil yang membaca input terkini saat event terjadi,
 * sehingga handler terbaru dipakai tanpa mendaftar ulang listener dan
 * `cancel()` tetap bekerja sinkron.
 */
function callbackOptions(
  read: PropsReader,
): Pick<PivotOptions, CallbackOptionKey> {
  return {
    onCellClick: (event) => read().onCellClick?.(event),
    onCellPrepared: (event) => read().onCellPrepared?.(event),
    onFieldValueExpanded: (event) => read().onFieldValueExpanded?.(event),
    onFieldValueCollapsed: (event) => read().onFieldValueCollapsed?.(event),
    onExported: (event) => read().onExported?.(event),
    onStateChanged: (event) => read().onStateChanged?.(event),
    onDisposing: (event) => read().onDisposing?.(event),
  };
}

/** Opsi awal untuk `createPivotGrid`: opsi terdefinisi + wrapper callback. */
function buildOptions(
  props: AngularPivotGridProps<unknown>,
  read: PropsReader,
): PivotOptions {
  return {
    dataSource: props.dataSource,
    fields: props.fields,
    ...displayOptions(props),
    ...behaviorOptions(props),
    ...callbackOptions(read),
  };
}

/** Salin seluruh opsi non-callback untuk dibandingkan antar-perubahan input. */
function snapshotOptions(
  props: AngularPivotGridProps<unknown>,
): PivotOptionValues {
  return {
    dataSource: props.dataSource,
    fields: props.fields,
    showGrandTotals: props.showGrandTotals,
    grandTotalsPosition: props.grandTotalsPosition,
    showSubtotals: props.showSubtotals,
    expandAll: props.expandAll,
    rowHeaderWidth: props.rowHeaderWidth,
    columnHeaderHeight: props.columnHeaderHeight,
    fieldChooser: props.fieldChooser,
    stateStoring: props.stateStoring,
    rtlEnabled: props.rtlEnabled,
    locale: props.locale,
    cellTemplate: props.cellTemplate,
    export: props.export,
  };
}

/**
 * Signature non-generic untuk penulisan opsi dinamis. `PivotGridApi.option`
 * generik mengikat nilai ke nama opsi; saat nama berasal dari union
 * `PivotOptionKey`, korelasi itu tidak dapat dibuktikan TypeScript. Aman di
 * sini karena nama dan nilai selalu diambil dari snapshot yang sama.
 */
type PivotOptionWriter = (
  name: PivotOptionKey,
  value: PivotProps[PivotOptionKey],
) => void;

/**
 * Terapkan satu opsi yang berubah. `fields`/`dataSource` wajib ada sehingga
 * penghapusan input (undefined) diabaikan; opsi lain diteruskan apa adanya
 * agar grid kembali ke default renderer (mis. `rowHeaderWidth` undefined).
 */
function applyOption(
  api: PivotGridApi<unknown>,
  next: PivotOptionValues,
  previous: PivotOptionValues,
  key: PivotOptionKey,
): void {
  if (next[key] === previous[key]) return;
  const value = next[key];
  if (value === undefined && (key === 'dataSource' || key === 'fields')) {
    return;
  }
  const write = api.option as unknown as PivotOptionWriter;
  write(key, value);
}

class AngularPivotGridController {
  readonly #api: PivotGridApi<unknown>;
  #options: PivotOptionValues;

  constructor(
    host: HTMLElement,
    props: AngularPivotGridProps<unknown>,
    read: PropsReader,
  ) {
    this.#options = snapshotOptions(props);
    this.#api = createPivotGrid<unknown>(buildOptions(props, read), host);
  }

  /**
   * Sinkronkan input ke API yang sudah ada. Semua opsi yang berubah diterapkan
   * dalam satu batch `beginUpdate`/`endUpdate`. `fields`/`dataSource` yang
   * berubah membangun ulang cube/layout lewat `option()` tanpa membuat factory
   * baru, sehingga elemen grid dan ekspansi yang masih valid dipertahankan.
   */
  update(next: AngularPivotGridProps<unknown>): void {
    if (this.#api.isDisposed) return;
    const previous = this.#options;
    const current = snapshotOptions(next);
    const changed = PIVOT_OPTION_KEYS.filter(
      (key) => current[key] !== previous[key],
    );
    if (changed.length > 0) {
      this.#api.beginUpdate();
      try {
        for (const key of changed) {
          applyOption(this.#api, current, previous, key);
        }
      } finally {
        this.#api.endUpdate();
      }
    }
    this.#options = current;
  }

  dispose(): void {
    // `PivotGridApi.dispose()` idempoten, jadi cleanup ganda aman.
    this.#api.dispose();
  }
}

@Component({
  selector: 'sui-pivot-grid',
  standalone: true,
  template:
    '<div #host class="simpleui-angular-pivotgrid" style="height: 100%"></div>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PivotGridComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) dataSource!: PivotOptions['dataSource'];
  @Input({ required: true }) fields!: PivotOptions['fields'];
  @Input() showGrandTotals: PivotOptions['showGrandTotals'] | undefined;
  @Input() grandTotalsPosition: PivotOptions['grandTotalsPosition'] | undefined;
  @Input() showSubtotals: PivotOptions['showSubtotals'] | undefined;
  @Input() expandAll: PivotOptions['expandAll'] | undefined;
  @Input() rowHeaderWidth: PivotOptions['rowHeaderWidth'] | undefined;
  @Input() columnHeaderHeight: PivotOptions['columnHeaderHeight'] | undefined;
  @Input() fieldChooser: PivotOptions['fieldChooser'] | undefined;
  @Input() stateStoring: PivotOptions['stateStoring'] | undefined;
  @Input() rtlEnabled: PivotOptions['rtlEnabled'] | undefined;
  @Input() locale: PivotOptions['locale'] | undefined;
  @Input() cellTemplate: PivotOptions['cellTemplate'] | undefined;
  @Input() export: PivotOptions['export'] | undefined;
  @Input() onCellClick: PivotOptions['onCellClick'] | undefined;
  @Input() onCellPrepared: PivotOptions['onCellPrepared'] | undefined;
  @Input() onFieldValueExpanded:
    PivotOptions['onFieldValueExpanded'] | undefined;
  @Input() onFieldValueCollapsed:
    PivotOptions['onFieldValueCollapsed'] | undefined;
  @Input() onExported: PivotOptions['onExported'] | undefined;
  @Input() onStateChanged: PivotOptions['onStateChanged'] | undefined;
  @Input() onDisposing: PivotOptions['onDisposing'] | undefined;

  @ViewChild('host', { static: true }) hostRef!: ElementRef<HTMLElement>;

  readonly #zone = inject(NgZone, { optional: true });
  readonly #platformId = inject(PLATFORM_ID, { optional: true });
  #controller: AngularPivotGridController | null = null;
  readonly #readProps = (): AngularPivotGridProps<unknown> => this.#props();

  #props(): AngularPivotGridProps<unknown> {
    return {
      dataSource: this.dataSource,
      fields: this.fields,
      showGrandTotals: this.showGrandTotals,
      grandTotalsPosition: this.grandTotalsPosition,
      showSubtotals: this.showSubtotals,
      expandAll: this.expandAll,
      rowHeaderWidth: this.rowHeaderWidth,
      columnHeaderHeight: this.columnHeaderHeight,
      fieldChooser: this.fieldChooser,
      stateStoring: this.stateStoring,
      rtlEnabled: this.rtlEnabled,
      locale: this.locale,
      cellTemplate: this.cellTemplate,
      export: this.export,
      onCellClick: this.onCellClick,
      onCellPrepared: this.onCellPrepared,
      onFieldValueExpanded: this.onFieldValueExpanded,
      onFieldValueCollapsed: this.onFieldValueCollapsed,
      onExported: this.onExported,
      onStateChanged: this.onStateChanged,
      onDisposing: this.onDisposing,
    };
  }

  #runOutsideZone(task: () => void): void {
    if (this.#zone) this.#zone.runOutsideAngular(task);
    else task();
  }

  #isBrowser(): boolean {
    if (!isBrowserEnvironment()) return false;
    // Platform server memberi PLATFORM_ID 'server'; tanpa platform (mis. unit
    // test manual) tetap dianggap browser selama document tersedia.
    return this.#platformId !== 'server';
  }

  ngAfterViewInit(): void {
    if (!this.#isBrowser()) return;
    this.#runOutsideZone(() => {
      this.#controller = new AngularPivotGridController(
        this.hostRef.nativeElement,
        this.#props(),
        this.#readProps,
      );
    });
  }

  ngOnChanges(): void {
    const controller = this.#controller;
    if (!controller) return;
    this.#runOutsideZone(() => controller.update(this.#props()));
  }

  ngOnDestroy(): void {
    const controller = this.#controller;
    this.#controller = null;
    if (controller) this.#runOutsideZone(() => controller.dispose());
  }
}

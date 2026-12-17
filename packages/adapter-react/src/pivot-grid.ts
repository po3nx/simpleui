import {
  createElement,
  useEffect,
  useRef,
  type CSSProperties,
  type ReactElement,
} from 'react';
import {
  createPivotGrid,
  type PivotGridApi,
  type PivotGridOptions,
} from '@simpleuijs/pivotgrid';

/**
 * Adapter React PivotGrid (PV-022 bagian 1): membungkus `createPivotGrid`
 * dengan host `div` nyata, update opsi lewat API tanpa re-mount, callback
 * selalu membaca props terkini, dan cleanup idempoten (StrictMode/SSR aman).
 *
 * Props meneruskan seluruh opsi publik `PivotGridOptions` (tanpa `container`;
 * host disediakan adapter) ditambah `className`/`style` untuk host.
 */

export interface PivotGridProps<T = unknown> extends PivotGridOptions<T> {
  readonly className?: string | undefined;
  readonly style?: CSSProperties | undefined;
}

/**
 * Opsi publik non-callback yang disinkronkan lewat `PivotGridApi.option()`
 * saat props berubah. Callback tidak termasuk: wrapper stabil di bawah selalu
 * membaca `propsRef.current`, jadi tidak pernah stale dan `cancel()` sinkron.
 */
type PivotOptionKey =
  | 'dataSource'
  | 'fields'
  | 'showGrandTotals'
  | 'grandTotalsPosition'
  | 'showSubtotals'
  | 'expandAll'
  | 'rowHeaderWidth'
  | 'columnHeaderHeight'
  | 'fieldChooser'
  | 'stateStoring'
  | 'rtlEnabled'
  | 'locale'
  | 'cellTemplate'
  | 'export';

const PIVOT_OPTION_KEYS: readonly PivotOptionKey[] = [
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
];

/** Ref props stabil yang dibaca callback wrapper dan effect update. */
interface PropsRef<T> {
  readonly current: PivotGridProps<T>;
}

type DisplayOptionKey =
  | 'showGrandTotals'
  | 'grandTotalsPosition'
  | 'showSubtotals'
  | 'expandAll'
  | 'rowHeaderWidth'
  | 'columnHeaderHeight';

type BehaviorOptionKey =
  | 'fieldChooser'
  | 'stateStoring'
  | 'rtlEnabled'
  | 'locale'
  | 'cellTemplate'
  | 'export';

type CallbackOptionKey =
  | 'onCellClick'
  | 'onCellPrepared'
  | 'onFieldValueExpanded'
  | 'onFieldValueCollapsed'
  | 'onExported'
  | 'onStateChanged'
  | 'onDisposing';

/** Opsi tampilan/layout yang hanya disalin saat terdefinisi. */
function displayOptions<T>(
  props: PivotGridProps<T>,
): Pick<PivotGridOptions<T>, DisplayOptionKey> {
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
function behaviorOptions<T>(
  props: PivotGridProps<T>,
): Pick<PivotGridOptions<T>, BehaviorOptionKey> {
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
 * Wrapper callback stabil yang membaca props terbaru saat event terjadi,
 * sehingga event yang sama (termasuk `cancel()`) memakai handler hasil render
 * terkini tanpa perlu mendaftar ulang listener.
 */
function callbackOptions<T>(
  propsRef: PropsRef<T>,
): Pick<PivotGridOptions<T>, CallbackOptionKey> {
  return {
    onCellClick: (event) => propsRef.current.onCellClick?.(event),
    onCellPrepared: (event) => propsRef.current.onCellPrepared?.(event),
    onFieldValueExpanded: (event) =>
      propsRef.current.onFieldValueExpanded?.(event),
    onFieldValueCollapsed: (event) =>
      propsRef.current.onFieldValueCollapsed?.(event),
    onExported: (event) => propsRef.current.onExported?.(event),
    onStateChanged: (event) => propsRef.current.onStateChanged?.(event),
    onDisposing: (event) => propsRef.current.onDisposing?.(event),
  };
}

/**
 * Opsi awal untuk `createPivotGrid`: salin opsi publik yang terdefinisi dan
 * pasang wrapper callback stabil.
 */
function buildOptions<T>(
  props: PivotGridProps<T>,
  propsRef: PropsRef<T>,
): PivotGridOptions<T> {
  return {
    dataSource: props.dataSource,
    fields: props.fields,
    ...displayOptions(props),
    ...behaviorOptions(props),
    ...callbackOptions(propsRef),
  };
}

function changedOptionKeys<T>(
  next: PivotGridProps<T>,
  previous: PivotGridProps<T>,
): PivotOptionKey[] {
  return PIVOT_OPTION_KEYS.filter((key) => next[key] !== previous[key]);
}

/**
 * Signature non-generic untuk penulisan opsi dinamis. `PivotGridApi.option`
 * generik mengikat tipe nilai ke nama opsi; saat nama opsi berasal dari union
 * `PivotOptionKey`, korelasi itu tidak bisa dibuktikan TypeScript. Pemanggilan
 * di bawah aman karena `key` dan `value` selalu diambil dari pasangan props
 * yang sama.
 */
type PivotOptionWriter<T> = (
  name: PivotOptionKey,
  value: PivotGridOptions<T>[PivotOptionKey],
) => void;

/**
 * Terapkan satu opsi yang berubah. `fields`/`dataSource` wajib ada sehingga
 * penghapusan props (undefined) diabaikan; opsi lain diteruskan apa adanya
 * agar grid kembali ke default renderer (mis. `rowHeaderWidth` undefined).
 */
function applyOption<T>(
  api: PivotGridApi<T>,
  next: PivotGridProps<T>,
  previous: PivotGridProps<T>,
  key: PivotOptionKey,
): void {
  if (next[key] === previous[key]) return;
  const value = next[key] as PivotGridOptions<T>[PivotOptionKey];
  if (value === undefined && (key === 'dataSource' || key === 'fields')) {
    return;
  }
  const write = api.option as unknown as PivotOptionWriter<T>;
  write(key, value);
}

class ReactPivotGridController<T> {
  readonly #api: PivotGridApi<T>;
  #props: PivotGridProps<T>;

  constructor(host: HTMLElement, propsRef: PropsRef<T>) {
    this.#props = propsRef.current;
    this.#api = createPivotGrid<T>(
      buildOptions(propsRef.current, propsRef),
      host,
    );
  }

  /**
   * Sinkronkan props ke API yang sudah ada. Semua opsi yang berubah diterapkan
   * dalam satu batch `beginUpdate`/`endUpdate` supaya render dan event state
   * hanya terjadi sekali. `fields`/`dataSource` yang berubah membangun ulang
   * cube/layout lewat `option()` (bukan membuat factory baru), sehingga state
   * ekspansi yang masih valid dipertahankan.
   */
  update(next: PivotGridProps<T>): void {
    const previous = this.#props;
    if (next === previous || this.#api.isDisposed) return;
    const changed = changedOptionKeys(next, previous);
    if (changed.length > 0) {
      this.#api.beginUpdate();
      try {
        for (const key of changed) {
          applyOption(this.#api, next, previous, key);
        }
      } finally {
        this.#api.endUpdate();
      }
    }
    this.#props = next;
  }

  dispose(): void {
    // `PivotGridApi.dispose()` idempoten, jadi cleanup ganda StrictMode aman.
    this.#api.dispose();
  }
}

export function PivotGrid<T = unknown>(props: PivotGridProps<T>): ReactElement {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ReactPivotGridController<T> | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const controller = new ReactPivotGridController<T>(host, propsRef);
    controllerRef.current = controller;
    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.update(propsRef.current);
  });

  const className =
    props.className === undefined || props.className === ''
      ? 'simpleui-react-pivotgrid'
      : `simpleui-react-pivotgrid ${props.className}`;

  return createElement('div', {
    ref: hostRef,
    className,
    style: { height: '100%', ...props.style },
  });
}

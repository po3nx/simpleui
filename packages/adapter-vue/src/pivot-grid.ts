import {
  defineComponent,
  h,
  onMounted,
  onUnmounted,
  ref,
  watch,
  type PropType,
  type StyleValue,
} from 'vue';
import {
  createPivotGrid,
  type PivotGridApi,
  type PivotGridOptions,
} from '@simpleuijs/pivotgrid';

/**
 * Adapter Vue PivotGrid (PV-022 bagian 2): membungkus `createPivotGrid`
 * dengan host `div` nyata, update opsi lewat API tanpa re-mount, callback
 * selalu membaca props terkini, dan cleanup idempoten (SSR aman).
 *
 * Props meneruskan seluruh opsi publik `PivotGridOptions` (tanpa `container`;
 * host disediakan adapter) ditambah `class`/`style` untuk host. Keduanya
 * mengikuti konvensi Vue sebagai atribut fallthrough ke root `div`.
 */

export interface VuePivotGridProps<T = unknown> extends PivotGridOptions<T> {
  readonly class?: string | undefined;
  readonly style?: StyleValue | undefined;
}

/**
 * Opsi publik non-callback yang disinkronkan lewat `PivotGridApi.option()`
 * saat props berubah. Callback tidak termasuk: wrapper stabil di bawah selalu
 * membaca props reaktif terkini, jadi tidak pernah stale dan `cancel()` sinkron.
 */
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

/** Nilai opsi yang berubah, dibandingkan berdasarkan identitas (shallow). */
type PivotOptionValues<T> = {
  readonly [K in PivotOptionKey]: PivotGridOptions<T>[K];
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

/** Pembaca props reaktif; dipanggil saat event agar handler selalu terkini. */
type PropsReader<T> = () => VuePivotGridProps<T>;

/** Opsi tampilan/layout yang hanya disalin saat terdefinisi. */
function displayOptions<T>(
  props: VuePivotGridProps<T>,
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
  props: VuePivotGridProps<T>,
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
 * Wrapper callback stabil yang membaca props reaktif terkini saat event
 * terjadi, sehingga event yang sama (termasuk `cancel()`) memakai handler hasil
 * render terkini tanpa perlu mendaftar ulang listener.
 */
function callbackOptions<T>(
  read: PropsReader<T>,
): Pick<PivotGridOptions<T>, CallbackOptionKey> {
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

/**
 * Opsi awal untuk `createPivotGrid`: salin opsi publik yang terdefinisi dan
 * pasang wrapper callback stabil.
 */
function buildOptions<T>(
  props: VuePivotGridProps<T>,
  read: PropsReader<T>,
): PivotGridOptions<T> {
  return {
    dataSource: props.dataSource,
    fields: props.fields,
    ...displayOptions(props),
    ...behaviorOptions(props),
    ...callbackOptions(read),
  };
}

/** Salin seluruh opsi non-callback untuk dibandingkan antar-render. */
function snapshotOptions<T>(props: VuePivotGridProps<T>): PivotOptionValues<T> {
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
 * generik mengikat tipe nilai ke nama opsi; saat nama opsi berasal dari union
 * `PivotOptionKey`, korelasi itu tidak bisa dibuktikan TypeScript. Pemanggilan
 * di bawah aman karena `key` dan `value` selalu diambil dari snapshot yang sama.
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
  next: PivotOptionValues<T>,
  previous: PivotOptionValues<T>,
  key: PivotOptionKey,
): void {
  if (next[key] === previous[key]) return;
  const value = next[key];
  if (value === undefined && (key === 'dataSource' || key === 'fields')) {
    return;
  }
  const write = api.option as unknown as PivotOptionWriter<T>;
  write(key, value);
}

class VuePivotGridController<T> {
  readonly #api: PivotGridApi<T>;
  #options: PivotOptionValues<T>;

  constructor(
    host: HTMLElement,
    props: VuePivotGridProps<T>,
    read: PropsReader<T>,
  ) {
    this.#options = snapshotOptions(props);
    this.#api = createPivotGrid<T>(buildOptions(props, read), host);
  }

  /**
   * Sinkronkan props ke API yang sudah ada. Semua opsi yang berubah diterapkan
   * dalam satu batch `beginUpdate`/`endUpdate` supaya render dan event state
   * hanya terjadi sekali. `fields`/`dataSource` yang berubah membangun ulang
   * cube/layout lewat `option()` (bukan membuat factory baru), sehingga state
   * ekspansi yang masih valid dipertahankan.
   */
  update(next: VuePivotGridProps<T>): void {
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

export const PivotGrid = defineComponent({
  name: 'SimpleUIPivotGrid',
  props: {
    dataSource: {
      type: [Array, Object] as PropType<
        PivotGridOptions<unknown>['dataSource']
      >,
      required: true,
    },
    fields: {
      type: Array as PropType<PivotGridOptions<unknown>['fields']>,
      required: true,
    },
    showGrandTotals: {
      type: String as PropType<PivotGridOptions<unknown>['showGrandTotals']>,
      default: undefined,
    },
    grandTotalsPosition: {
      type: String as PropType<
        PivotGridOptions<unknown>['grandTotalsPosition']
      >,
      default: undefined,
    },
    showSubtotals: { type: Boolean, default: undefined },
    expandAll: { type: Boolean, default: undefined },
    rowHeaderWidth: { type: Number, default: undefined },
    columnHeaderHeight: { type: Number, default: undefined },
    fieldChooser: {
      type: Object as PropType<PivotGridOptions<unknown>['fieldChooser']>,
      default: undefined,
    },
    stateStoring: {
      type: Object as PropType<PivotGridOptions<unknown>['stateStoring']>,
      default: undefined,
    },
    rtlEnabled: { type: Boolean, default: undefined },
    locale: { type: String, default: undefined },
    cellTemplate: {
      type: Function as PropType<PivotGridOptions<unknown>['cellTemplate']>,
      default: undefined,
    },
    export: {
      type: Object as PropType<PivotGridOptions<unknown>['export']>,
      default: undefined,
    },
    onCellClick: {
      type: Function as PropType<PivotGridOptions<unknown>['onCellClick']>,
      default: undefined,
    },
    onCellPrepared: {
      type: Function as PropType<PivotGridOptions<unknown>['onCellPrepared']>,
      default: undefined,
    },
    onFieldValueExpanded: {
      type: Function as PropType<
        PivotGridOptions<unknown>['onFieldValueExpanded']
      >,
      default: undefined,
    },
    onFieldValueCollapsed: {
      type: Function as PropType<
        PivotGridOptions<unknown>['onFieldValueCollapsed']
      >,
      default: undefined,
    },
    onExported: {
      type: Function as PropType<PivotGridOptions<unknown>['onExported']>,
      default: undefined,
    },
    onStateChanged: {
      type: Function as PropType<PivotGridOptions<unknown>['onStateChanged']>,
      default: undefined,
    },
    onDisposing: {
      type: Function as PropType<PivotGridOptions<unknown>['onDisposing']>,
      default: undefined,
    },
  },
  setup(props) {
    const host = ref<HTMLElement | null>(null);
    let controller: VuePivotGridController<unknown> | null = null;
    const readProps = (): VuePivotGridProps<unknown> =>
      props as unknown as VuePivotGridProps<unknown>;

    onMounted(() => {
      const element = host.value;
      if (!element) return;
      controller = new VuePivotGridController<unknown>(
        element,
        readProps(),
        readProps,
      );
    });
    onUnmounted(() => {
      controller?.dispose();
      controller = null;
    });
    watch(
      () => PIVOT_OPTION_KEYS.map((key) => readProps()[key]),
      () => {
        controller?.update(readProps());
      },
    );

    return () =>
      h('div', {
        ref: host,
        class: 'simpleui-vue-pivotgrid',
        style: { height: '100%' },
      });
  },
});

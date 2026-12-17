import {
  createPivotGrid,
  type PivotGridApi,
  type PivotGridOptions,
} from '@simpleuijs/pivotgrid';

/**
 * Adapter vanilla PivotGrid (PV-023 bagian 2): membungkus `createPivotGrid`
 * dengan factory sekali pakai, update opsi parsial lewat
 * `PivotGridApi.option()` tanpa re-mount, callback yang selalu membaca opsi
 * terkini, dan cleanup idempoten.
 *
 * Nama `createVanillaPivotGrid` dipilih agar tidak bentrok dengan
 * `createPivotGrid` milik `@simpleuijs/pivotgrid` dan konsisten dengan
 * `createDataGrid` di adapter ini. `element` adalah root grid
 * (`api.element`, elemen `.sui-pivot__grid`); toolbar field chooser dan live
 * region tetap berada di container host yang diberikan pemanggil.
 */

export type VanillaPivotGridOptions<T = unknown> = PivotGridOptions<T>;

/**
 * Opsi publik non-callback yang disinkronkan lewat `PivotGridApi.option()`.
 * Callback tidak termasuk: wrapper stabil di bawah selalu membaca opsi terkini
 * sehingga handler tidak pernah stale dan `cancel()` sinkron.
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

const CALLBACK_OPTION_KEYS = [
  'onCellClick',
  'onCellPrepared',
  'onFieldValueExpanded',
  'onFieldValueCollapsed',
  'onExported',
  'onStateChanged',
  'onDisposing',
] as const;

type CallbackOptionKey = (typeof CALLBACK_OPTION_KEYS)[number];

/**
 * Opsi yang dipertahankan saat patch tidak menyebutkannya (atau menyebut
 * `undefined`): `dataSource`/`fields` wajib tetap ada dan callback tidak boleh
 * terhapus oleh update parsial.
 */
const PRESERVED_OPTION_KEYS: ReadonlySet<string> = new Set([
  'dataSource',
  'fields',
  ...CALLBACK_OPTION_KEYS,
]);

/**
 * Patch `update()`: seluruh opsi publik opsional. `undefined` eksplisit pada
 * opsi non-wajib mengembalikan opsi ke default renderer; `dataSource`/`fields`
 * dan callback yang `undefined` diabaikan (nilai sebelumnya dipertahankan).
 */
export type VanillaPivotGridPatch<T = unknown> = {
  readonly [K in keyof VanillaPivotGridOptions<T>]?:
    VanillaPivotGridOptions<T>[K] | undefined;
};

/** Pembaca opsi terkini; dipanggil saat event agar handler tidak stale. */
type OptionsReader<T> = () => VanillaPivotGridOptions<T>;

/**
 * Signature non-generic untuk penulisan opsi dinamis. `PivotGridApi.option`
 * generik mengikat tipe nilai ke nama opsi; saat nama opsi berasal dari union
 * `PivotOptionKey`, korelasi itu tidak bisa dibuktikan TypeScript. Pemanggilan
 * di bawah aman karena `key` dan `value` selalu diambil dari opsi yang sama.
 */
type PivotOptionWriter<T> = (
  name: PivotOptionKey,
  value: PivotGridOptions<T>[PivotOptionKey],
) => void;

export interface VanillaPivotGrid<T = unknown> {
  /** Root grid (`.sui-pivot__grid`), sama dengan `api.element`. */
  readonly element: HTMLElement;
  readonly api: PivotGridApi<T>;
  /**
   * Gabungkan patch ke opsi terkini lalu terapkan lewat `api.option()` dalam
   * satu batch. Grid tidak dibuat ulang; callback yang tidak disebut tetap
   * aktif.
   */
  update(options: VanillaPivotGridPatch<T>): void;
  /** Lepas grid, listener, timer, dan persistensi state; idempoten. */
  destroy(): void;
  /** Alias idempoten `destroy()`. */
  dispose(): void;
}

/**
 * Wrapper callback stabil yang membaca opsi terbaru saat event terjadi,
 * sehingga event yang sama (termasuk `cancel()`) memakai handler terkini tanpa
 * perlu mendaftar ulang listener.
 */
function callbackOptions<T>(
  read: OptionsReader<T>,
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
  options: VanillaPivotGridOptions<T>,
  read: OptionsReader<T>,
): PivotGridOptions<T> {
  const initial: Record<string, unknown> = {};
  for (const key of PIVOT_OPTION_KEYS) {
    if (options[key] !== undefined) initial[key] = options[key];
  }
  return {
    ...initial,
    ...callbackOptions(read),
  } as unknown as PivotGridOptions<T>;
}

/** Gabungkan patch ke opsi sebelumnya; wajib/callback tidak bisa dihapus. */
function mergeOptions<T>(
  previous: VanillaPivotGridOptions<T>,
  patch: VanillaPivotGridPatch<T>,
): VanillaPivotGridOptions<T> {
  const next = { ...previous } as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined && PRESERVED_OPTION_KEYS.has(key)) continue;
    next[key] = value;
  }
  return next as unknown as VanillaPivotGridOptions<T>;
}

function changedOptionKeys<T>(
  next: VanillaPivotGridOptions<T>,
  previous: VanillaPivotGridOptions<T>,
): PivotOptionKey[] {
  return PIVOT_OPTION_KEYS.filter((key) => next[key] !== previous[key]);
}

function applyOption<T>(
  api: PivotGridApi<T>,
  next: VanillaPivotGridOptions<T>,
  key: PivotOptionKey,
): void {
  const write = api.option as unknown as PivotOptionWriter<T>;
  write(key, next[key]);
}

class VanillaPivotGridImpl<T> implements VanillaPivotGrid<T> {
  readonly element: HTMLElement;
  readonly api: PivotGridApi<T>;
  #options: VanillaPivotGridOptions<T>;

  constructor(container: HTMLElement, options: VanillaPivotGridOptions<T>) {
    this.#options = options;
    this.api = createPivotGrid<T>(
      buildOptions(options, () => this.#options),
      container,
    );
    this.element = this.api.element;
  }

  update(options: VanillaPivotGridPatch<T>): void {
    if (this.api.isDisposed) return;
    const previous = this.#options;
    const next = mergeOptions(previous, options);
    const changed = changedOptionKeys(next, previous);
    // Simpan opsi baru sebelum batch: render yang dipicu `endUpdate()` (mis.
    // `onCellPrepared` saat opsi layout berubah) harus membaca handler terkini.
    this.#options = next;
    try {
      if (changed.length > 0) {
        this.api.beginUpdate();
        try {
          for (const key of changed) applyOption(this.api, next, key);
        } finally {
          this.api.endUpdate();
        }
      }
    } catch (error) {
      this.#options = previous;
      throw error;
    }
  }

  destroy(): void {
    // `PivotGridApi.dispose()` idempoten dan mem-flush stateStoring tertunda
    // satu kali, jadi pemanggilan berulang aman.
    this.api.dispose();
  }

  dispose(): void {
    this.destroy();
  }
}

export function createVanillaPivotGrid<T = unknown>(
  container: HTMLElement,
  options: VanillaPivotGridOptions<T>,
): VanillaPivotGrid<T> {
  return new VanillaPivotGridImpl(container, options);
}

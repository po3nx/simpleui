import { DataError, isDataError } from './errors.js';
import type {
  Key,
  LoadOptions,
  LoadResult,
  Store,
  StoreCapabilities,
} from './types.js';

/** Cache LRU + TTL + dedupe untuk store apa pun (docs/03-data-layer.md §6). */
export interface CachedStoreOptions {
  /** Batas entri LRU; default 20. */
  maxEntries?: number;
  /** Umur entri; default 5 menit. */
  ttlMs?: number;
  /** Sumber waktu; dapat di-inject untuk test. */
  now?: () => number;
  /** Tandai hasil sebagai sensitif. */
  sensitiveData?: boolean;
  /** Harus opt-in untuk meng-cache data sensitif; default false. */
  cacheSensitiveData?: boolean;
}

interface Entry<T> {
  result: LoadResult<T>;
  expiresAt: number;
}

/**
 * Permintaan yang sedang berjalan untuk satu kunci.
 *
 * `controller` adalah satu-satunya signal yang diteruskan ke store dalam;
 * signal milik caller tidak pernah diteruskan langsung. Karena itu abort satu
 * caller tidak membatalkan permintaan yang sedang dipakai bersama. `subscribers`
 * menghitung caller yang masih menunggu hasil; permintaan dalam baru dibatalkan
 * ketika angka itu mencapai nol.
 */
interface Inflight<T> {
  readonly key: string;
  readonly promise: Promise<LoadResult<T>>;
  readonly controller: AbortController;
  subscribers: number;
  /** Permintaan dalam sudah selesai; signal-nya tidak perlu dibatalkan lagi. */
  settled: boolean;
}

const DEFAULT_MAX_ENTRIES = 20;
const DEFAULT_TTL_MS = 5 * 60 * 1000;

/**
 * Error pembatalan mengikuti konvensi data layer: alasan `DataError` dari
 * signal diteruskan apa adanya (mis. timeout `SUI-DATA-004`), selain itu
 * dibungkus `SUI-DATA-005`.
 */
function abortFailure(signal: AbortSignal): unknown {
  if (isDataError(signal.reason)) return signal.reason;
  return new DataError('SUI-DATA-005', 'Permintaan dibatalkan.', {
    cause: signal.reason,
  });
}

/** Kunci deterministik dari opsi yang memengaruhi hasil (signal diabaikan). */
export function cacheKeyFor(options: LoadOptions): string {
  return JSON.stringify({
    skip: options.skip ?? 0,
    take: options.take ?? null,
    sort: options.sort ?? [],
    filter: options.filter ?? null,
    group: options.group ?? [],
  });
}

export class CachedStore<T extends object> implements Store<T> {
  readonly key: KeyExprOf<T>;
  readonly capabilities: StoreCapabilities;

  readonly #inner: Store<T>;
  readonly #cache = new Map<string, Entry<T>>();
  readonly #inflight = new Map<string, Inflight<T>>();
  readonly #maxEntries: number;
  readonly #ttlMs: number;
  readonly #now: () => number;
  readonly #sensitive: boolean;
  readonly #cacheSensitive: boolean;

  constructor(inner: Store<T>, options: CachedStoreOptions = {}) {
    this.#inner = inner;
    this.key = inner.key;
    this.capabilities = inner.capabilities;
    this.#maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.#ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.#now = options.now ?? (() => Date.now());
    this.#sensitive = options.sensitiveData ?? false;
    this.#cacheSensitive = options.cacheSensitiveData ?? false;
  }

  get size(): number {
    return this.#cache.size;
  }

  /**
   * Muat data dengan cache + dedupe.
   *
   * Semantik pembatalan:
   * - Setiap caller memegang promise sendiri. Abort satu caller hanya menolak
   *   promise caller itu (dengan `SUI-DATA-005`) dan tidak pernah menolak
   *   promise caller lain yang masih hidup.
   * - Permintaan bersama ke store dalam dibatalkan hanya ketika tidak ada lagi
   *   caller yang menunggu, sehingga kerja yang masih dibutuhkan tidak terbuang.
   * - Signal yang sudah dibatalkan menolak segera tanpa memulai permintaan dan
   *   tanpa melayani cache: caller tersebut sudah tidak menginginkan hasilnya.
   */
  load(options: LoadOptions = {}): Promise<LoadResult<T>> {
    if (this.#sensitive && !this.#cacheSensitive) {
      return this.#inner.load(options);
    }

    const signal = options.signal;
    if (signal?.aborted) {
      return Promise.reject(abortFailure(signal));
    }

    const key = cacheKeyFor(options);
    const cached = this.#cache.get(key);

    if (cached && cached.expiresAt > this.#now()) {
      // Sentuh agar menjadi entri terbaru (LRU).
      this.#cache.delete(key);
      this.#cache.set(key, cached);
      return Promise.resolve(cached.result);
    }
    if (cached) this.#cache.delete(key);

    let entry = this.#inflight.get(key);
    if (!entry) {
      entry = this.#start(key, options);
      this.#inflight.set(key, entry);
    }

    return this.#follow(entry, signal);
  }

  async byKey(key: Key, signal?: AbortSignal): Promise<T | undefined> {
    return this.#inner.byKey(key, signal);
  }

  async insert(values: Partial<T>): Promise<T> {
    this.#requireCrud('insert');
    const row = await this.#inner.insert?.(values);
    this.clear();
    return row as T;
  }

  async update(key: Key, values: Partial<T>): Promise<T> {
    this.#requireCrud('update');
    const row = await this.#inner.update?.(key, values);
    this.clear();
    return row as T;
  }

  async remove(key: Key): Promise<void> {
    this.#requireCrud('remove');
    await this.#inner.remove?.(key);
    this.clear();
  }

  /** Kosongkan cache; dedupe yang sedang berjalan dibiarkan selesai. */
  clear(): void {
    this.#cache.clear();
  }

  /** Mulai satu permintaan bersama untuk `key` dengan signal internal sendiri. */
  #start(key: string, options: LoadOptions): Inflight<T> {
    const controller = new AbortController();

    // `Promise.resolve` menormalkan thenable yang menyelesaikan sinkron agar
    // `entry` (dideklarasikan di bawah) sudah terinisialisasi saat handler
    // berjalan.
    const promise = Promise.resolve(
      this.#inner.load({ ...options, signal: controller.signal }),
    ).then(
      (result) => {
        entry.settled = true;
        this.#forget(entry);
        this.#remember(key, result);
        return result;
      },
      (error: unknown) => {
        entry.settled = true;
        this.#forget(entry);
        throw error;
      },
    );

    const entry: Inflight<T> = {
      key,
      promise,
      controller,
      subscribers: 0,
      settled: false,
    };

    // Penolakan tetap tertangani ketika semua caller sudah membatalkan dan
    // tidak ada lagi yang menunggu promise ini.
    void promise.catch(() => {});

    return entry;
  }

  /**
   * Kembalikan promise milik satu caller. Caller tanpa signal memakai promise
   * bersama; caller dengan signal mendapat pembungkus yang menghormati abort
   * miliknya sendiri tanpa menyentuh caller lain.
   */
  #follow(entry: Inflight<T>, signal?: AbortSignal): Promise<LoadResult<T>> {
    entry.subscribers += 1;

    if (!signal) return entry.promise;

    return new Promise<LoadResult<T>>((resolve, reject) => {
      let settled = false;

      const onSettled = (): void => {
        settled = true;
        signal.removeEventListener('abort', onAbort);
      };

      const onAbort = (): void => {
        if (settled) return;
        settled = true;
        signal.removeEventListener('abort', onAbort);
        entry.subscribers -= 1;

        // Caller terakhir yang membatalkan: tidak ada lagi yang membutuhkan
        // permintaan ini, jadi hentikan dan lepaskan kuncinya agar permintaan
        // berikutnya tidak ikut menunggu permintaan yang sudah dibatalkan.
        if (entry.subscribers === 0) this.#release(entry);

        reject(abortFailure(signal));
      };

      signal.addEventListener('abort', onAbort, { once: true });
      entry.promise.then(
        (result) => {
          if (settled) return;
          onSettled();
          resolve(result);
        },
        (error: unknown) => {
          if (settled) return;
          onSettled();
          reject(error);
        },
      );
    });
  }

  /** Lepas permintaan bersama dan batalkan kerja store dalam bila belum selesai. */
  #release(entry: Inflight<T>): void {
    this.#forget(entry);
    if (entry.settled || entry.controller.signal.aborted) return;
    entry.controller.abort(
      new DataError('SUI-DATA-005', 'Permintaan dibatalkan.'),
    );
  }

  #forget(entry: Inflight<T>): void {
    // Jangan hapus entri pengganti bila kunci ini sudah dipakai permintaan lain.
    if (this.#inflight.get(entry.key) === entry) {
      this.#inflight.delete(entry.key);
    }
  }

  #remember(key: string, result: LoadResult<T>): void {
    this.#cache.delete(key);
    this.#cache.set(key, { result, expiresAt: this.#now() + this.#ttlMs });

    while (this.#cache.size > this.#maxEntries) {
      const oldest = this.#cache.keys().next().value;
      if (oldest === undefined) break;
      this.#cache.delete(oldest);
    }
  }

  #requireCrud(operation: string): void {
    if (!this.#inner.capabilities.crud) {
      throw new DataError(
        'SUI-DATA-008',
        `Store tidak mendukung ${operation}.`,
      );
    }
  }
}

type KeyExprOf<T> = Store<T>['key'];

import type { PivotState, PivotStateStoringOptions } from '../api/types.js';

/**
 * Persistensi state ekspansi renderer PivotGrid (PV-011 bagian 2) — internal.
 *
 * Modul ini hanya mengurus format state tersimpan, pemilihan backend, dan
 * penjadwalan penulisan. Semantik ekspansi (path mana yang terbuka, presedensi
 * terhadap opsi layout) tetap di `pivot-grid-expand.ts`; lifecycle renderer
 * tetap di `pivot-grid-view.ts`.
 *
 * Format serialisasi:
 * - Satu nilai JSON per `storageKey`, berisi subset `PivotState`:
 *   `{ version: 1, expandedRows: string[][], expandedColumns: string[][] }`.
 * - Yang disimpan adalah PATH GRUP, bukan baris hasil flatten layout. Baris
 *   hasil flatten bergantung pada data dan opsi (`showSubtotals`,
 *   `showGrandTotals`, dst.), sehingga tidak boleh menjadi kontrak persisten.
 * - `version` adalah pembeda format. Versi lain dianggap state asing dan
 *   diabaikan, bukan dimigrasi diam-diam.
 *
 * Backend:
 * - `localStorage` (default) dan `sessionStorage` memakai Web Storage; akses
 *   properti maupun `getItem`/`setItem` dibungkus `try/catch` karena keduanya
 *   bisa melempar `SecurityError`/`QuotaExceededError` (mode privat, cookie
 *   diblokir, kuota penuh).
 * - `memory` memakai peta in-process tingkat modul: bertahan lintas instance
 *   di halaman yang sama, tidak menyentuh Web Storage. Berguna untuk tes dan
 *   SSR (tidak ada `window`).
 * - Storage yang tidak tersedia berarti persistensi nonaktif: state default
 *   dipakai dan penulisan menjadi no-op, tanpa throw.
 *
 * Penulisan memakai debounce `savingTimeout` (default 150 ms): hanya nilai
 * terakhir yang ditulis setelah toggle berhenti. `flush()` menulis nilai
 * tertunda segera (dipakai `destroy()`), sehingga tidak ada state hilang saat
 * grid dilepas.
 */

/** Versi format state tersimpan; hanya versi ini yang dipulihkan. */
export const PIVOT_STATE_VERSION = 1 as const;

/** Kunci penyimpanan default saat `stateStoring.storageKey` tidak diisi. */
export const DEFAULT_PIVOT_STATE_STORAGE_KEY = 'simpleui-pivot-expanded';

/** Jeda debounce default penulisan state (ms). */
export const DEFAULT_PIVOT_STATE_SAVING_TIMEOUT = 150;

/**
 * Bentuk state ekspansi yang disimpan. Subset `PivotState` tanpa `fields`
 * (renderer tidak memiliki state field) dan tanpa baris hasil flatten.
 */
export type PivotStoredExpansion = Pick<
  PivotState,
  'version' | 'expandedRows' | 'expandedColumns'
>;

/** Kontrak penyimpanan minimal; subset `Storage` yang benar-benar dipakai. */
interface PivotKeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * Peta in-process untuk `type: 'memory'`. Tingkat modul supaya dua instance
 * dengan `storageKey` yang sama (mis. grid lama dan grid baru saat tes) saling
 * melihat state yang sama, meniru Web Storage.
 */
const memoryStorage = new Map<string, string>();

const MEMORY_STORAGE: PivotKeyValueStorage = {
  getItem: (key) => memoryStorage.get(key) ?? null,
  setItem: (key, value) => {
    memoryStorage.set(key, value);
  },
};

/**
 * Web Storage sesuai `type`; `null` bila tidak ada (SSR) atau akses properti
 * melempar (mis. storage diblokir kebijakan browser).
 */
function webStorage(
  type: 'localStorage' | 'sessionStorage',
): PivotKeyValueStorage | null {
  try {
    return type === 'localStorage'
      ? globalThis.localStorage
      : globalThis.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Bungkus storage agar kegagalan per operasi (kuota/keamanan) tidak pernah
 * menjadi throw: baca gagal berarti "tidak ada state", tulis gagal diabaikan.
 */
function safeStorage(storage: PivotKeyValueStorage): PivotKeyValueStorage {
  return {
    getItem: (key) => {
      try {
        return storage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem: (key, value) => {
      try {
        storage.setItem(key, value);
      } catch {
        // State tetap berfungsi di memori renderer; hanya persistensinya lewat.
      }
    },
  };
}

/** Backend penyimpanan efektif; `null` = persistensi tidak bisa dipakai. */
function resolveStorage(
  type: 'localStorage' | 'sessionStorage' | 'memory',
): PivotKeyValueStorage | null {
  if (type === 'memory') return MEMORY_STORAGE;
  const storage = webStorage(type);
  return storage === null ? null : safeStorage(storage);
}

/** Satu path = array string; dipakai memvalidasi bentuk JSON mentah. */
function isPathArray(value: unknown): value is readonly string[] {
  if (!Array.isArray(value)) return false;
  for (const segment of value) {
    if (typeof segment !== 'string') return false;
  }
  return true;
}

/** Daftar path yang valid; `null` bila bentuknya salah. */
function parsePaths(value: unknown): readonly (readonly string[])[] | null {
  if (!Array.isArray(value)) return null;
  const paths: (readonly string[])[] = [];
  for (const path of value) {
    if (!isPathArray(path)) return null;
    paths.push([...path]);
  }
  return paths;
}

/**
 * Baca state tersimpan dengan validasi penuh. `null` berarti data tidak ada,
 * JSON rusak, versi berbeda, atau bentuknya salah — semuanya jatuh ke state
 * default tanpa throw. Path disalin agar hasil parse tidak bisa memutasi input.
 */
export function parsePivotStoredExpansion(
  raw: string | null,
): PivotStoredExpansion | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (record['version'] !== PIVOT_STATE_VERSION) return null;
  const expandedRows = parsePaths(record['expandedRows']);
  const expandedColumns = parsePaths(record['expandedColumns']);
  if (expandedRows === null || expandedColumns === null) return null;
  return {
    version: PIVOT_STATE_VERSION,
    expandedRows,
    expandedColumns,
  };
}

/** Serialisasi state ke JSON; selalu memakai versi format saat ini. */
export function serializePivotStoredExpansion(
  state: PivotStoredExpansion,
): string {
  return JSON.stringify({
    version: PIVOT_STATE_VERSION,
    expandedRows: state.expandedRows.map((path) => [...path]),
    expandedColumns: state.expandedColumns.map((path) => [...path]),
  });
}

/**
 * Pegangan persistensi satu instance renderer. `restore()` dipanggil sebelum
 * render pertama; `schedule()` setelah toggle; `flush()`/`dispose()` saat
 * renderer dilepas.
 */
export interface PivotExpansionPersistence {
  /** State tersimpan yang sudah divalidasi; `null` = pakai state default. */
  restore(): PivotStoredExpansion | null;
  /** Jadwalkan penulisan (debounce); panggilan berikutnya menunda yang lama. */
  schedule(state: PivotStoredExpansion): void;
  /** Tulis state tertunda segera; tidak melakukan apa pun bila tidak ada. */
  flush(): void;
  /** Flush lalu nonaktifkan pegangan (panggilan lanjutan menjadi no-op). */
  dispose(): void;
}

/**
 * Buat pegangan persistensi. `null` bila `stateStoring` tidak diisi, tidak
 * diaktifkan, atau backend-nya tidak tersedia — renderer tetap berfungsi penuh
 * tanpa persistensi.
 */
export function createExpansionPersistence(
  options: PivotStateStoringOptions | undefined,
): PivotExpansionPersistence | null {
  if (options === undefined || !options.enabled) return null;
  const storage = resolveStorage(options.type ?? 'localStorage');
  if (storage === null) return null;
  const key = options.storageKey ?? DEFAULT_PIVOT_STATE_STORAGE_KEY;
  const timeout = Math.max(
    0,
    options.savingTimeout ?? DEFAULT_PIVOT_STATE_SAVING_TIMEOUT,
  );
  let pending: PivotStoredExpansion | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const cancelTimer = (): void => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
  };

  const write = (): void => {
    const state = pending;
    pending = null;
    if (state === null || disposed) return;
    storage.setItem(key, serializePivotStoredExpansion(state));
  };

  const flush = (): void => {
    cancelTimer();
    write();
  };

  return {
    restore: () => parsePivotStoredExpansion(storage.getItem(key)),
    schedule: (state) => {
      if (disposed) return;
      pending = state;
      // Debounce trailing: setiap toggle menunda penulisan, jadi rangkaian
      // toggle cepat hanya menghasilkan satu penulisan nilai terakhir.
      cancelTimer();
      timer = setTimeout(() => {
        timer = null;
        write();
      }, timeout);
    },
    flush,
    dispose: () => {
      flush();
      disposed = true;
    },
  };
}

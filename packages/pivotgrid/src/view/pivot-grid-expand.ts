import type { PivotExpandEvent } from '../api/types.js';
import type { PivotLayoutNode, PivotLayoutOptions } from '../model/layout.js';

/**
 * State ekspansi runtime renderer PivotGrid (PV-011 bagian 1) — modul internal.
 *
 * Renderer memelihara himpunan path grup yang terbuka untuk poros baris dan
 * kolom. Himpunan itu immutable: setiap perubahan menghasilkan objek baru,
 * sehingga render bisa membandingkan/meneruskan state tanpa risiko mutasi dari
 * luar. Kunci path memakai JSON (`pivotPathKey`) karena segmen member boleh
 * memuat karakter pemisah apa pun; JSON tidak ambigu untuk itu.
 *
 * Aturan state awal (dipilih agar kompatibel dengan PV-010):
 * - `layoutOptions.expandedRows`/`expandedColumns` diberikan → daftar itu
 *   menjadi state awal poros tersebut. Daftar kosong berarti semua grup poros
 *   itu kolaps (perilaku `buildPivotLayout`).
 * - `expandAll` true → semua grup expandable terbuka. Nilai itu TIDAK perlu
 *   daftar konkret: state `undefined` sudah berarti "semua grup terbuka",
 *   persis seperti default kompatibilitas PV-010. `expandAll` false juga
 *   mengikuti default itu (bukan "kolaps semua") karena PV-010 selalu merender
 *   semua grup terbuka; perubahan default akan mematahkan tes lama.
 * - Tanpa keduanya → `undefined` = semua grup terbuka.
 *
 * Semantik toggle (dipakai `pivot-grid-view.ts`):
 * - Hanya path yang benar-benar grup expandable (ada di tree dan punya
 *   `children`) yang boleh di-toggle; leaf, subtotal, grand total, dan path
 *   tak dikenal adalah no-op.
 * - Menutup induk TIDAK menghapus path turunan dari himpunan. Turunan tetap
 *   tersimpan dan otomatis muncul lagi saat induk dibuka (lihat tes nested).
 *   Ini juga alasan state awal `undefined` dimaterialisasi menjadi seluruh grup
 *   saat toggle pertama: supaya "tutup satu grup" tidak mengubah grup lain.
 * - `aria-expanded` membaca `isExpanded`: state `undefined` berarti seluruh
 *   grup expandable terbuka.
 */

/** Poros ekspansi; sama dengan `PivotLayoutAxis` tetapi khusus toggle. */
export type PivotExpansionAxis = 'row' | 'column';

/**
 * Indeks grup expandable: kunci path → path lengkap. Hanya node yang punya
 * `children` yang masuk; subtotal tidak pernah masuk karena bukan anak tree.
 */
export type PivotGroupIndex = ReadonlyMap<string, readonly string[]>;

/** State ekspansi kedua poros; `undefined` = semua grup terbuka. */
export interface PivotExpansionState {
  readonly rows: PivotGroupIndex | undefined;
  readonly columns: PivotGroupIndex | undefined;
}

/**
 * Anchor sel aktif sebelum render ulang. `row`/`column` adalah indeks lama yang
 * dipakai sebagai fallback bila path-nya hilang karena kolaps.
 */
export interface PivotCellAnchor {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly row: number;
  readonly column: number;
}

/** Kunci path yang tidak ambigu terhadap segmen yang memuat JSON/pemisah. */
export function pivotPathKey(path: readonly string[]): string {
  return JSON.stringify(path);
}

/** Ubah kunci path kembali menjadi path; `null` bila bukan array string. */
export function parsePivotPath(value: string | undefined): string[] | null {
  if (value === undefined) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const path: string[] = [];
  for (const segment of parsed) {
    if (typeof segment !== 'string') return null;
    path.push(segment);
  }
  return path;
}

function toGroupIndex(
  paths: readonly (readonly string[])[] | undefined,
): PivotGroupIndex | undefined {
  if (paths === undefined) return undefined;
  const index = new Map<string, readonly string[]>();
  for (const path of paths) index.set(pivotPathKey(path), [...path]);
  return index;
}

/** State awal dari opsi layout; masing-masing poros berdiri sendiri. */
export function createExpansionState(
  layoutOptions?: PivotLayoutOptions,
): PivotExpansionState {
  return {
    rows: toGroupIndex(layoutOptions?.expandedRows),
    columns: toGroupIndex(layoutOptions?.expandedColumns),
  };
}

function collectInto(
  nodes: readonly PivotLayoutNode[],
  into: Map<string, readonly string[]>,
): void {
  for (const node of nodes) {
    if (node.children.length > 0) {
      into.set(pivotPathKey(node.path), [...node.path]);
    }
    collectInto(node.children, into);
  }
}

/**
 * Kumpulkan seluruh grup expandable dari tree poros (struktur penuh, bukan
 * entri visible). Dipakai untuk memvalidasi toggle dan mematerialisasi state.
 */
export function collectPivotGroups(
  tree: readonly PivotLayoutNode[],
): PivotGroupIndex {
  const index = new Map<string, readonly string[]>();
  collectInto(tree, index);
  return index;
}

/** Apakah grup dengan kunci ini terbuka pada state sekarang. */
export function isExpanded(
  state: PivotExpansionState,
  axis: PivotExpansionAxis,
  key: string,
): boolean {
  const index = axis === 'row' ? state.rows : state.columns;
  return index === undefined || index.has(key);
}

/**
 * State setelah toggle satu grup. Bila state poros masih `undefined` (semua
 * terbuka), seluruh grup dimaterialisasi lebih dulu lalu grup target dihapus;
 * grup lain tetap terbuka. Path yang bukan grup tidak mengubah state.
 */
export function toggleExpansion(
  state: PivotExpansionState,
  axis: PivotExpansionAxis,
  key: string,
  groups: PivotGroupIndex,
): PivotExpansionState {
  const groupPath = groups.get(key);
  if (groupPath === undefined) return state;
  const current = axis === 'row' ? state.rows : state.columns;
  // `undefined` = semua terbuka, jadi grup target sedang terbuka dan toggle
  // berarti menutupnya; materialisasi grup lain menjaga mereka tetap terbuka.
  const expanded = current === undefined || current.has(key);
  const next = new Map<string, readonly string[]>(current ?? groups);
  if (expanded) next.delete(key);
  else next.set(key, groupPath);
  return axis === 'row'
    ? { ...state, rows: next }
    : { ...state, columns: next };
}

/**
 * Opsi layout efektif: state ekspansi menimpa `expandedRows`/`expandedColumns`
 * pada poros yang sudah konkret. Poros yang masih `undefined` dibiarkan memakai
 * nilai dasar (yang juga `undefined` sesuai aturan state awal).
 */
export function effectiveLayoutOptions(
  base: PivotLayoutOptions | undefined,
  state: PivotExpansionState,
): PivotLayoutOptions | undefined {
  if (state.rows === undefined && state.columns === undefined) return base;
  return {
    ...base,
    ...(state.rows === undefined
      ? {}
      : { expandedRows: [...state.rows.values()] }),
    ...(state.columns === undefined
      ? {}
      : { expandedColumns: [...state.columns.values()] }),
  };
}

/**
 * Event ekspansi internal: bentuknya `PivotExpandEvent` + penanda `cancelled`
 * yang dibaca renderer setelah handler selesai. `cancel()` idempoten.
 */
export interface PivotExpandRuntimeEvent extends PivotExpandEvent {
  readonly cancelled: boolean;
}

/** Buat event ekspansi; `path` disalin agar handler tidak bisa memutasi state. */
export function createExpandEvent(
  axis: PivotExpansionAxis,
  path: readonly string[],
  expanded: boolean,
): PivotExpandRuntimeEvent {
  let cancelled = false;
  return {
    axis,
    path: [...path],
    expanded,
    cancel: () => {
      cancelled = true;
    },
    get cancelled() {
      return cancelled;
    },
  };
}

/**
 * Indeks entri visible terdekat untuk path anchor:
 * 1. path yang sama persis (sel aktif masih ada),
 * 2. prefix terpanjang yang masih tampil (mis. induk yang baru kolaps),
 * 3. indeks lama yang dijepit (fallback terakhir).
 * `-1` hanya untuk daftar entri kosong.
 */
export function closestEntryIndex(
  entries: readonly PivotLayoutNode[],
  path: readonly string[],
  fallback: number,
): number {
  if (entries.length === 0) return -1;
  const exact = entries.findIndex(
    (entry) => pivotPathKey(entry.path) === pivotPathKey(path),
  );
  if (exact >= 0) return exact;
  for (let length = path.length - 1; length >= 1; length -= 1) {
    const prefix = pivotPathKey(path.slice(0, length));
    const index = entries.findIndex(
      (entry) => pivotPathKey(entry.path) === prefix,
    );
    if (index >= 0) return index;
  }
  return Math.min(Math.max(fallback, 0), entries.length - 1);
}

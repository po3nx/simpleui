import type { PivotExpandEvent, PivotField, PivotState } from '../api/types.js';
import type {
  PivotLayout,
  PivotLayoutNode,
  PivotLayoutOptions,
} from '../model/layout.js';

import {
  PIVOT_STATE_VERSION,
  pruneExpandedPaths,
  toStoredPivotFields,
} from './pivot-grid-state-format.js';
import type { PivotStoredExpansion } from './pivot-grid-state.js';

/**
 * State ekspansi runtime renderer PivotGrid (PV-011 bagian 1 + 2) — internal.
 *
 * Renderer memelihara himpunan path grup yang terbuka untuk poros baris dan
 * kolom. Himpunan itu immutable: setiap perubahan menghasilkan objek baru,
 * sehingga render bisa membandingkan/meneruskan state tanpa risiko mutasi dari
 * luar. Kunci path memakai JSON (`pivotPathKey`) karena segmen member boleh
 * memuat karakter pemisah apa pun; JSON tidak ambigu untuk itu.
 *
 * Aturan state awal per poros, dari yang paling kuat:
 * 1. `layoutOptions.expandedRows`/`expandedColumns` diberikan eksplisit →
 *    daftar itu yang dipakai, termasuk daftar kosong (semua grup poros itu
 *    kolaps). Pemanggil selalu menang atas sumber lain.
 * 2. State tersimpan hasil persistensi (`createExpansionPersistence`) yang
 *    sudah lolos validasi → dipulihkan, tetapi hanya untuk poros yang tidak
 *    diberi daftar eksplisit di poin 1. Dengan begitu restore tidak pernah
 *    menimpa opsi pemanggil, sementara `expandAll` tetap menjadi fallback.
 * 3. `expandAll` false → state awal kosong: SEMUA grup poros itu kolaps.
 * 4. `expandAll` true atau tidak diisi (`undefined`) → `undefined` = semua grup
 *    terbuka, yaitu default kompatibilitas PV-010/`buildPivotLayout`. Nilai
 *    `true` tidak perlu daftar konkret karena `undefined` sudah berarti itu.
 *
 * Perubahan perilaku bagian 2: `expandAll: false` kini berarti "semua kolaps".
 * Bagian 1 memperlakukannya sama seperti `undefined` (semua terbuka), sehingga
 * opsi itu tidak pernah berpengaruh. Semantik baru inilah yang membuat opsi
 * tersebut berguna dan sesuai namanya; tes bagian 1 yang mengunci perilaku lama
 * sudah diperbarui.
 *
 * Semantik toggle (dipakai `pivot-grid-view.ts`):
 * - Hanya path yang benar-benar grup expandable (ada di tree dan punya
 *   `children`) yang boleh di-toggle; leaf, subtotal, grand total, dan path
 *   tak dikenal adalah no-op. Indeks grup dibangun dari `rowTree`/`columnTree`
 *   (struktur penuh), bukan dari entri visible, sehingga grup yang sedang
 *   terbuka tetap bisa ditutup meskipun entri visible-nya berupa `subtotal`.
 * - Toggle dari keyboard memakai `resolveGroupPath`: path sel aktif dicocokkan
 *   dengan prefix terpanjang yang menunjuk grup expandable. Ini yang membuat
 *   toggle dua arah — grup terbuka diwakili baris/kolom `subtotal` (atau tidak
 *   punya entri sendiri saat `showSubtotals` false), jadi tanpa pencarian
 *   prefix keyboard hanya bisa membuka dan tidak pernah menutup.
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

/**
 * State awal dari opsi layout, `expandAll`, dan state tersimpan; masing-masing
 * poros berdiri sendiri. Presedensi: daftar eksplisit > state tersimpan >
 * `expandAll` (`false` = semua kolaps, `true`/`undefined` = semua terbuka).
 */
export function createExpansionState(
  layoutOptions?: PivotLayoutOptions,
  expandAll?: boolean,
  restored?: PivotStoredExpansion | null,
): PivotExpansionState {
  // `expandAll: false` menghasilkan himpunan kosong (bukan `undefined`) karena
  // `undefined` berarti "semua grup terbuka". Himpunan kosong inilah yang
  // diteruskan ke `buildPivotLayout` sebagai `expandedRows: []`.
  const fallback = (): PivotGroupIndex | undefined =>
    expandAll === false ? new Map<string, readonly string[]>() : undefined;
  return {
    rows:
      toGroupIndex(layoutOptions?.expandedRows) ??
      toGroupIndex(restored?.expandedRows) ??
      fallback(),
    columns:
      toGroupIndex(layoutOptions?.expandedColumns) ??
      toGroupIndex(restored?.expandedColumns) ??
      fallback(),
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

/**
 * Grup expandable terdekat dari path sebuah entri visible: prefix terpanjang
 * (termasuk path penuh) yang ada di indeks grup. `null` bila tidak ada prefix
 * yang menunjuk grup — grand total (path kosong) dan leaf tanpa induk grup.
 *
 * Dipakai toggle keyboard (PV-011 bagian 2): grup yang terbuka diwakili entri
 * `subtotal` dan tidak punya entri `member` sendiri, sedangkan grup yang kolaps
 * tampil sebagai `member`. Mencari prefix, bukan hanya mencocokkan path penuh,
 * membuat satu sel aktif bisa membuka DAN menutup grup yang sama.
 */
export function resolveGroupPath(
  path: readonly string[],
  groups: PivotGroupIndex,
): readonly string[] | null {
  for (let length = path.length; length >= 1; length -= 1) {
    const groupPath = groups.get(pivotPathKey(path.slice(0, length)));
    if (groupPath !== undefined) return groupPath;
  }
  return null;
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

/** State semua grup terbuka kedua poros (representasi `undefined`). */
export function allExpandedExpansion(): PivotExpansionState {
  return { rows: undefined, columns: undefined };
}

/** State semua grup tertutup kedua poros (himpunan kosong konkret). */
export function collapsedExpansion(): PivotExpansionState {
  return {
    rows: new Map<string, readonly string[]>(),
    columns: new Map<string, readonly string[]>(),
  };
}

/** Path grup terbuka satu poros untuk state publik/persistensi. */
export function expandedGroupPaths(
  state: PivotExpansionState,
  axis: PivotExpansionAxis,
  index: PivotGroupIndex | null,
): readonly (readonly string[])[] {
  const current = axis === 'row' ? state.rows : state.columns;
  const paths = current === undefined ? index?.values() : current.values();
  if (paths === undefined) return [];
  return [...paths].map((path) => [...path]);
}

/** Permintaan ubah satu path grup pada poros tertentu. */
export interface PivotGroupExpansionRequest {
  readonly axis: PivotExpansionAxis;
  readonly path: readonly string[];
  readonly expanded: boolean;
}

/**
 * State ekspansi setelah menambah/menghapus satu path grup; `null` bila
 * path bukan grup expandable atau state sudah sesuai (no-op).
 */
export function setGroupExpanded(
  state: PivotExpansionState,
  groups: PivotGroupIndex | null,
  request: PivotGroupExpansionRequest,
): PivotExpansionState | null {
  if (groups === null) return null;
  const { axis, path, expanded } = request;
  const key = pivotPathKey(path);
  const groupPath = groups.get(key);
  if (groupPath === undefined) return null;
  if (isExpanded(state, axis, key) === expanded) return null;
  const current = axis === 'row' ? state.rows : state.columns;
  const next = new Map(current ?? groups);
  if (expanded) next.set(key, groupPath);
  else next.delete(key);
  return axis === 'row'
    ? { ...state, rows: next }
    : { ...state, columns: next };
}

/** Buang path ekspansi yang tidak lagi menunjuk grup di layout terakhir. */
export function pruneExpansionState(
  state: PivotExpansionState,
  layout: PivotLayout,
): PivotExpansionState {
  const pruneAxis = (
    index: PivotGroupIndex | undefined,
    validGroups: PivotGroupIndex,
  ): PivotGroupIndex | undefined => {
    if (index === undefined) return undefined;
    const kept = pruneExpandedPaths([...index.values()], validGroups.values());
    if (kept.length === index.size) return index;
    return new Map(kept.map((path) => [pivotPathKey(path), path] as const));
  };
  const rows = pruneAxis(state.rows, collectPivotGroups(layout.rowTree));
  const columns = pruneAxis(
    state.columns,
    collectPivotGroups(layout.columnTree),
  );
  if (rows === state.rows && columns === state.columns) return state;
  return { rows, columns };
}

/**
 * Anchor path sel aktif dari layout terakhir; `null` bila layout/sel belum ada
 * atau indeks sel di luar layout.
 */
export function captureCellAnchor(
  layout: PivotLayout | null,
  active: { readonly row: number; readonly column: number } | null,
): PivotCellAnchor | null {
  if (layout === null || active === null) return null;
  const row = layout.rows[active.row];
  const column = layout.columns[active.column];
  if (row === undefined || column === undefined) return null;
  return {
    row: active.row,
    column: active.column,
    rowPath: row.path,
    columnPath: column.path,
  };
}

/**
 * State publik/persistensi dari fields aktif + state ekspansi + indeks grup
 * layout terakhir. Poros yang masih `undefined` (semua terbuka) dimaterialisasi
 * menjadi daftar path konkret.
 */
export function buildPivotViewState<T>(
  fields: readonly PivotField<T>[],
  state: PivotExpansionState,
  rowGroups: PivotGroupIndex | null,
  columnGroups: PivotGroupIndex | null,
): PivotState {
  return {
    version: PIVOT_STATE_VERSION,
    fields: toStoredPivotFields(fields),
    expandedRows: expandedGroupPaths(state, 'row', rowGroups),
    expandedColumns: expandedGroupPaths(state, 'column', columnGroups),
  };
}

import type { PivotCube } from '../data/cube.js';

/**
 * Layout engine PivotGrid (PV-008 bagian 1) — modul internal.
 *
 * Modul ini mengubah cube sparse menjadi struktur siap-render:
 * - tree baris/kolom (satu node per member, anak rekursif),
 * - daftar rata (flattened) baris/kolom yang visible sesuai urutan tree,
 * - matriks header ber-span (`rowSpan`/`colSpan`) untuk kedua poros.
 *
 * Kontrak penting:
 * - Node TIDAK menyalin nilai agregasi. Setiap node hanya membawa `path`,
 *   sehingga konsumen memanggil `cube.getCell(row.path, column.path)`.
 * - Modul tidak mengekspor apa pun dari `src/index.ts` dan tidak mengubah
 *   `api/types.ts`; seluruh tipe di sini internal sampai renderer PV-010 ada.
 * - Input tidak dimutasi: tree, path, dan header selalu dibangun dari salinan
 *   baru.
 *
 * Keputusan default (didokumentasikan agar stabil):
 * - `showGrandTotals` default `true` (kedua poros tampil).
 * - `grandTotalsPosition` default `'end'` (grand total di kanan/bawah).
 * - `showSubtotals` default `true`; subtotal selalu diletakkan SESUDAH child
 *   grupnya (baris subtotal di bawah anak, kolom subtotal di kanan anak).
 * - Tree hanya memuat path yang benar-benar ada di cube. Irisan dengan
 *   `rowMembers`/`columnMembers` (yang sudah tersortir/terfilter, PV-007)
 *   menentukan urutan dan menyaring member yang difilter. Kombinasi yang tidak
 *   punya sel tidak pernah menghasilkan node palsu.
 * - Subtotal dibuat hanya untuk node yang punya child member. Node tanpa child
 *   (mis. seluruh child-nya terfilter) tampil sebagai member biasa, bukan
 *   diduplikasi menjadi subtotal.
 * - Blank member (`key === ''`) adalah member biasa dan node tersendiri.
 * - Poros tanpa field hanya menghasilkan grand total (bila diaktifkan); bila
 *   grand total disembunyikan, poros itu kosong.
 *
 * Ekspansi (PV-008 bagian 2):
 * - `expandedRows`/`expandedColumns` adalah daftar path grup yang dibuka,
 *   selaras dengan `PivotState.expandedRows`/`expandedColumns`.
 * - Opsi TIDAK diberikan berarti semua grup terbuka; perilakunya identik
 *   dengan bagian 1. Ini jaminan kompatibilitas, bukan sekadar default.
 * - Opsi diberikan berarti hanya grup yang path-nya ada di daftar yang
 *   terbuka. Grup lain tampil sebagai satu node tanpa child (seperti leaf),
 *   sehingga seluruh subtree-nya — termasuk grandchild — tidak muncul di
 *   `rows`/`columns` meskipun path turunannya tercantum di daftar.
 * - Subtotal hanya dipancarkan untuk grup terbuka yang child-nya tampil.
 *   Grup kolaps sudah diwakili node-nya sendiri, jadi tidak memancarkan
 *   subtotal; subtotal tidak pernah berganda saat sebagian child kolaps.
 * - `rowTree`/`columnTree` tetap memuat struktur penuh; opsi ekspansi hanya
 *   mengatur entri visible. Path yang tidak dikenal diabaikan tanpa error.
 * - Header dihitung ulang dari entri visible: `levelCount` menjadi kedalaman
 *   maksimum yang tampil, span menyesuaikan jumlah entri yang tampil, dan
 *   posisi yang tertutup span bernilai `null`. Pengecualian kompatibilitas:
 *   poros tanpa member sama sekali (mis. cube kosong) tetap memakai jumlah
 *   field agar header grand total sama seperti bagian 1.
 */

export type PivotLayoutAxis = 'row' | 'column';

/** Jenis node: member data, subtotal grup, atau grand total poros. */
export type PivotLayoutNodeKind = 'member' | 'subtotal' | 'grand-total';

/**
 * `showGrandTotals` menerima boolean (kedua poros) atau mode yang sama dengan
 * `PivotGridOptions.showGrandTotals` agar integrasi renderer tidak perlu
 * menerjemahkan opsi.
 */
export type PivotLayoutGrandTotals =
  boolean | 'both' | 'rows' | 'columns' | 'none';

export type PivotLayoutGrandTotalsPosition = 'start' | 'end';

export interface PivotLayoutOptions {
  /** Default `true` (kedua poros). */
  readonly showGrandTotals?: PivotLayoutGrandTotals;
  /** Default `'end'`. */
  readonly grandTotalsPosition?: PivotLayoutGrandTotalsPosition;
  /** Default `true`. */
  readonly showSubtotals?: boolean;
  /**
   * Path grup baris yang dibuka. Bila tidak diberikan, semua grup terbuka
   * (perilaku bagian 1). Bila diberikan, grup di luar daftar tampil kolaps.
   */
  readonly expandedRows?: readonly (readonly string[])[];
  /** Path grup kolom yang dibuka; semantiknya sama dengan `expandedRows`. */
  readonly expandedColumns?: readonly (readonly string[])[];
}

/**
 * Satu node layout. `depth` selalu sama dengan `path.length` (0 = grand total),
 * bukan kedalaman struktur tree. Node subtotal menempel pada grup yang
 * diringkasnya lewat properti `subtotal`, sehingga `children` selalu berisi
 * member level berikutnya dan tidak pernah berisi node subtotal.
 */
export interface PivotLayoutNode {
  readonly axis: PivotLayoutAxis;
  readonly kind: PivotLayoutNodeKind;
  /** Id field poros untuk segmen terakhir `path`; `''` untuk grand total. */
  readonly fieldId: string;
  /** Key member segmen terakhir; `''` untuk member blank dan grand total. */
  readonly memberKey: string;
  /** Prefix path; array kosong untuk grand total. */
  readonly path: readonly string[];
  /** Panjang `path`; 0 untuk grand total. */
  readonly depth: number;
  /** Member anak pada level berikutnya, urut sesuai daftar member cube. */
  readonly children: readonly PivotLayoutNode[];
  /** Ringkasan grup ini (kind `'subtotal'`), tampil sesudah `children`. */
  readonly subtotal?: PivotLayoutNode;
}

/**
 * Sel header yang sudah dihitung span-nya. `fieldId`/`memberKey` mengikuti
 * node yang diwakili: untuk sel grup, path prefix pada level tersebut; untuk
 * subtotal/grand total, sama dengan node ringkasannya.
 */
export interface PivotHeaderCell {
  readonly kind: PivotLayoutNodeKind;
  readonly fieldId: string;
  readonly memberKey: string;
  readonly path: readonly string[];
  readonly depth: number;
  readonly rowSpan: number;
  readonly colSpan: number;
}

/**
 * Matriks header: `cells[level][entryIndex]`.
 *
 * Untuk `columnHeaders`, level adalah baris header (0 = field kolom pertama)
 * dan indeks adalah posisi di `columns`; grup menutupi kolom (`colSpan`) dan
 * sel tanpa segmen level berikutnya menutupi baris header (`rowSpan`). Untuk
 * `rowHeaders`, level adalah kolom header dan indeks adalah posisi di `rows`;
 * arah span-nya bertukar: grup menutupi baris (`rowSpan`) dan sel tanpa segmen
 * level berikutnya menutupi kolom header (`colSpan`). Sel `null` berarti posisi
 * itu ditutupi span sel lain. `levelCount` sama dengan kedalaman maksimum yang
 * tampil (biasanya jumlah field poros; lebih kecil saat grup kolaps).
 */
export interface PivotHeaderGrid {
  readonly levelCount: number;
  readonly cells: readonly (readonly (PivotHeaderCell | null)[])[];
}

export interface PivotLayout {
  readonly rowFieldCount: number;
  readonly columnFieldCount: number;
  /** Tree member baris; tidak memuat grand total. */
  readonly rowTree: readonly PivotLayoutNode[];
  /** Tree member kolom; tidak memuat grand total. */
  readonly columnTree: readonly PivotLayoutNode[];
  /** Baris visible: leaf, grup kolaps, subtotal, dan grand total. */
  readonly rows: readonly PivotLayoutNode[];
  /** Kolom visible: leaf, grup kolaps, subtotal, dan grand total. */
  readonly columns: readonly PivotLayoutNode[];
  readonly rowHeaders: PivotHeaderGrid;
  readonly columnHeaders: PivotHeaderGrid;
  readonly showGrandTotals: {
    readonly row: boolean;
    readonly column: boolean;
  };
  readonly grandTotalsPosition: PivotLayoutGrandTotalsPosition;
  readonly showSubtotals: boolean;
}

/**
 * Bangun layout dari cube. Murni: tidak membaca DOM dan tidak memutasi cube.
 *
 * Path tree diturunkan dari sel dengan poros lain kosong (setiap prefix path
 * selalu punya sel semacam itu karena cube mengisi seluruh pasangan prefix),
 * lalu diurutkan dan disaring memakai daftar member cube.
 */
export function buildPivotLayout<T>(
  cube: PivotCube<T>,
  options: PivotLayoutOptions = {},
): PivotLayout {
  const showSubtotals = options.showSubtotals ?? true;
  const grandTotalsPosition = options.grandTotalsPosition ?? 'end';
  const showRowGrandTotal = wantsGrandTotal(options.showGrandTotals, 'row');
  const showColumnGrandTotal = wantsGrandTotal(
    options.showGrandTotals,
    'column',
  );
  const rowFieldIds = cube.rowFields.map((field) => field.id);
  const columnFieldIds = cube.columnFields.map((field) => field.id);
  const rowExpansion = createExpansion(options.expandedRows);
  const columnExpansion = createExpansion(options.expandedColumns);

  const rowTree = buildAxisTree(cube, 'row', rowFieldIds, showSubtotals);
  const columnTree = buildAxisTree(
    cube,
    'column',
    columnFieldIds,
    showSubtotals,
  );

  const rows = withGrandTotal(
    visibleEntries(rowTree, rowExpansion),
    'row',
    showRowGrandTotal,
    grandTotalsPosition,
  );
  const columns = withGrandTotal(
    visibleEntries(columnTree, columnExpansion),
    'column',
    showColumnGrandTotal,
    grandTotalsPosition,
  );

  return {
    rowFieldCount: rowFieldIds.length,
    columnFieldCount: columnFieldIds.length,
    rowTree,
    columnTree,
    rows,
    columns,
    rowHeaders: buildHeaderGrid(rows, rowFieldIds, 'row', rowExpansion),
    columnHeaders: buildHeaderGrid(
      columns,
      columnFieldIds,
      'column',
      columnExpansion,
    ),
    showGrandTotals: { row: showRowGrandTotal, column: showColumnGrandTotal },
    grandTotalsPosition,
    showSubtotals,
  };
}

interface PathTrie {
  readonly children: Map<string, PathTrie>;
}

interface BuildContext {
  readonly axis: PivotLayoutAxis;
  readonly fieldIds: readonly string[];
  readonly members: ReadonlyMap<string, readonly string[]>;
  readonly showSubtotals: boolean;
}

interface Candidate {
  readonly key: string;
  readonly trie: PathTrie;
  readonly index: number;
}

interface HeaderState {
  readonly axis: PivotLayoutAxis;
  readonly fieldIds: readonly string[];
  readonly levelCount: number;
  /** `true` saat opsi ekspansi diberikan; memakai aturan level eksplisit. */
  readonly explicitExpansion: boolean;
  readonly cells: (PivotHeaderCell | null)[][];
  readonly covered: Set<number>[];
}

interface HeaderConfig {
  readonly axis: PivotLayoutAxis;
  readonly fieldIds: readonly string[];
  readonly entryCount: number;
  readonly levelCount: number;
  readonly explicitExpansion: boolean;
}

interface HeaderSlot {
  readonly index: number;
  readonly level: number;
}

interface HeaderSpan extends HeaderSlot {
  readonly span: number;
}

function wantsGrandTotal(
  option: PivotLayoutGrandTotals | undefined,
  axis: PivotLayoutAxis,
): boolean {
  if (option === false || option === 'none') return false;
  if (option === 'rows') return axis === 'row';
  if (option === 'columns') return axis === 'column';
  return true;
}

function buildAxisTree<T>(
  cube: PivotCube<T>,
  axis: PivotLayoutAxis,
  fieldIds: readonly string[],
  showSubtotals: boolean,
): readonly PivotLayoutNode[] {
  const members = axis === 'row' ? cube.rowMembers : cube.columnMembers;
  return buildTree(
    { axis, fieldIds, members, showSubtotals },
    pathTrieFor(cube, axis),
    [],
    0,
  );
}

function pathTrieFor<T>(cube: PivotCube<T>, axis: PivotLayoutAxis): PathTrie {
  const root: PathTrie = { children: new Map() };
  for (const cell of cube.cells.values()) {
    const path = axis === 'row' ? cell.rowPath : cell.columnPath;
    const other = axis === 'row' ? cell.columnPath : cell.rowPath;
    // Sel grand total (path kosong) bukan node member.
    if (other.length > 0 || path.length === 0) continue;
    insertPath(root, path);
  }
  return root;
}

function insertPath(root: PathTrie, path: readonly string[]): void {
  let node = root;
  for (const segment of path) {
    let child = node.children.get(segment);
    if (child === undefined) {
      child = { children: new Map() };
      node.children.set(segment, child);
    }
    node = child;
  }
}

function buildTree(
  context: BuildContext,
  trie: PathTrie,
  parentPath: readonly string[],
  depth: number,
): readonly PivotLayoutNode[] {
  const fieldId = context.fieldIds[depth];
  if (fieldId === undefined) return [];
  const members = context.members.get(fieldId);
  if (members === undefined || members.length === 0) return [];
  const order = new Map(
    members.map((member, index) => [member, index] as const),
  );
  const candidates: Candidate[] = [];
  for (const [key, child] of trie.children) {
    const index = order.get(key);
    // Member yang difilter tidak boleh membawa subtree-nya.
    if (index !== undefined) candidates.push({ key, trie: child, index });
  }
  candidates.sort((left, right) => left.index - right.index);
  return candidates.map((candidate) =>
    createNode(context, candidate, parentPath, depth),
  );
}

function createNode(
  context: BuildContext,
  candidate: Candidate,
  parentPath: readonly string[],
  depth: number,
): PivotLayoutNode {
  const fieldId = context.fieldIds[depth] as string;
  const path = [...parentPath, candidate.key];
  const children = buildTree(context, candidate.trie, path, depth + 1);
  const node: PivotLayoutNode = {
    axis: context.axis,
    kind: 'member',
    fieldId,
    memberKey: candidate.key,
    path,
    depth: depth + 1,
    children,
  };
  return addSubtotal(context, node);
}

function addSubtotal(
  context: BuildContext,
  node: PivotLayoutNode,
): PivotLayoutNode {
  if (!context.showSubtotals) return node;
  if (node.depth >= context.fieldIds.length) return node;
  if (node.children.length === 0) return node;
  const subtotal: PivotLayoutNode = {
    axis: node.axis,
    kind: 'subtotal',
    fieldId: node.fieldId,
    memberKey: node.memberKey,
    path: node.path,
    depth: node.depth,
    children: [],
  };
  return { ...node, subtotal };
}

/**
 * `undefined` berarti semua grup terbuka (opsi ekspansi tidak diberikan).
 * Set kosong berarti semua grup kolaps.
 */
type Expansion = ReadonlySet<string> | undefined;

function createExpansion(
  paths: readonly (readonly string[])[] | undefined,
): Expansion {
  if (paths === undefined) return undefined;
  const expanded = new Set<string>();
  for (const path of paths) expanded.add(pathKey(path));
  return expanded;
}

/** Kunci path yang tidak ambigu terhadap segmen yang memuat pemisah. */
function pathKey(path: readonly string[]): string {
  return JSON.stringify(path);
}

/**
 * Kedalaman header yang tampil. Bila ekspansi eksplisit diberikan, level
 * mengikuti entri terdalam yang benar-benar tampil; poros tanpa member tetap
 * memakai jumlah field agar header grand total tidak berubah dari bagian 1.
 */
function headerLevelCount(
  entries: readonly PivotLayoutNode[],
  fieldIds: readonly string[],
  expansion: Expansion,
): number {
  if (expansion === undefined) return fieldIds.length;
  let maxDepth = 0;
  for (const entry of entries) {
    if (entry.kind === 'grand-total') continue;
    if (entry.path.length > maxDepth) maxDepth = entry.path.length;
  }
  return maxDepth === 0 ? fieldIds.length : maxDepth;
}

function visibleEntries(
  tree: readonly PivotLayoutNode[],
  expansion: Expansion,
): readonly PivotLayoutNode[] {
  const entries: PivotLayoutNode[] = [];
  for (const node of tree) collectVisible(node, expansion, entries);
  return entries;
}

function collectVisible(
  node: PivotLayoutNode,
  expansion: Expansion,
  output: PivotLayoutNode[],
): void {
  if (node.children.length === 0) {
    output.push(node);
    return;
  }
  if (expansion !== undefined && !expansion.has(pathKey(node.path))) {
    output.push(collapsedEntry(node));
    return;
  }
  for (const child of node.children) collectVisible(child, expansion, output);
  // Subtotal hanya untuk grup terbuka; grup kolaps sudah diwakili node-nya.
  if (node.subtotal !== undefined) output.push(node.subtotal);
}

/** Salinan grup kolaps tanpa child/subtotal, sehingga tampil seperti leaf. */
function collapsedEntry(node: PivotLayoutNode): PivotLayoutNode {
  return {
    axis: node.axis,
    kind: 'member',
    fieldId: node.fieldId,
    memberKey: node.memberKey,
    path: node.path,
    depth: node.depth,
    children: [],
  };
}

function withGrandTotal(
  entries: readonly PivotLayoutNode[],
  axis: PivotLayoutAxis,
  show: boolean,
  position: PivotLayoutGrandTotalsPosition,
): readonly PivotLayoutNode[] {
  if (!show) return entries;
  const node: PivotLayoutNode = {
    axis,
    kind: 'grand-total',
    fieldId: '',
    memberKey: '',
    path: [],
    depth: 0,
    children: [],
  };
  return position === 'start' ? [node, ...entries] : [...entries, node];
}

function buildHeaderGrid(
  entries: readonly PivotLayoutNode[],
  fieldIds: readonly string[],
  axis: PivotLayoutAxis,
  expansion: Expansion,
): PivotHeaderGrid {
  const state = createHeaderState({
    axis,
    fieldIds,
    entryCount: entries.length,
    levelCount: headerLevelCount(entries, fieldIds, expansion),
    explicitExpansion: expansion !== undefined,
  });
  for (let level = 0; level < state.levelCount; level += 1) {
    fillHeaderLevel(state, entries, level);
  }
  return { levelCount: state.levelCount, cells: state.cells };
}

function createHeaderState(config: HeaderConfig): HeaderState {
  const cells: (PivotHeaderCell | null)[][] = [];
  const covered: Set<number>[] = [];
  for (let level = 0; level < config.levelCount; level += 1) {
    cells.push(new Array<PivotHeaderCell | null>(config.entryCount).fill(null));
    covered.push(new Set<number>());
  }
  return { ...config, cells, covered };
}

function fillHeaderLevel(
  state: HeaderState,
  entries: readonly PivotLayoutNode[],
  level: number,
): void {
  let skipUntil = 0;
  for (const [index, entry] of entries.entries()) {
    if (index < skipUntil) continue;
    if (isCovered(state, level, index)) continue;
    if (isGroupCell(state, entry, level)) {
      const span = groupEnd(entries, index, level) - index;
      placeGroupCell(state, entry, { index, level, span });
      skipUntil = index + span;
      continue;
    }
    placeOwnCell(state, entry, { index, level });
  }
}

/**
 * Apakah entry memulai sel grup pada `level` atau memakai sel miliknya.
 *
 * Tanpa opsi ekspansi, aturan bagian 1 dipertahankan persis: entry sedalam
 * `levelCount` (leaf penuh) menjadi sel grup, sedangkan entry yang lebih
 * dangkal (subtotal/grand total/member terfilter) memakai sel sendiri.
 *
 * Dengan opsi ekspansi, `levelCount` bisa lebih pendek dari jumlah field dan
 * grup kolaps bisa berhenti di tengah, jadi keputusan memakai level pemilik
 * entry: member berhenti di `depth - 1`, subtotal/grand total di `depth`.
 */
function isGroupCell(
  state: HeaderState,
  entry: PivotLayoutNode,
  level: number,
): boolean {
  if (!state.explicitExpansion) {
    return entry.path.length >= state.levelCount;
  }
  return headerOwnLevel(entry) > level;
}

/**
 * Level header tempat sel milik entry dimulai: member memakai level segmen
 * terakhirnya (`depth - 1`), subtotal/grand total tepat di bawah grup yang
 * diringkas (`depth`). `placeOwnCell` lalu menutupi sisa level header sehingga
 * grup kolaps di tengah tidak meninggalkan lubang pada level di bawahnya.
 */
function headerOwnLevel(entry: PivotLayoutNode): number {
  return entry.kind === 'member' ? entry.depth - 1 : entry.depth;
}

/** `level` selalu < `levelCount` karena state dibuat dengan panjang itu. */
function isCovered(state: HeaderState, level: number, index: number): boolean {
  return (state.covered[level] as Set<number>).has(index);
}

/**
 * Sel milik satu entry (subtotal/grand total/member tanpa child). Pada poros
 * kolom sel menutupi level header di bawahnya (`rowSpan`); pada poros baris
 * sel menutupi kolom header berikutnya (`colSpan`).
 */
function placeOwnCell(
  state: HeaderState,
  entry: PivotLayoutNode,
  slot: HeaderSlot,
): void {
  const row = state.cells[slot.level] as (PivotHeaderCell | null)[];
  const span = state.levelCount - slot.level;
  row[slot.index] = {
    kind: entry.kind,
    fieldId: entry.fieldId,
    memberKey: entry.memberKey,
    path: entry.path,
    depth: entry.depth,
    rowSpan: state.axis === 'column' ? span : 1,
    colSpan: state.axis === 'column' ? 1 : span,
  };
  for (let level = slot.level + 1; level < state.levelCount; level += 1) {
    (state.covered[level] as Set<number>).add(slot.index);
  }
}

function placeGroupCell(
  state: HeaderState,
  entry: PivotLayoutNode,
  slot: HeaderSpan,
): void {
  const row = state.cells[slot.level] as (PivotHeaderCell | null)[];
  const path = entry.path.slice(0, slot.level + 1);
  row[slot.index] = {
    kind: 'member',
    fieldId: state.fieldIds[slot.level] as string,
    memberKey: path[slot.level] as string,
    path,
    depth: slot.level + 1,
    rowSpan: state.axis === 'column' ? 1 : slot.span,
    colSpan: state.axis === 'column' ? slot.span : 1,
  };
}

function groupEnd(
  entries: readonly PivotLayoutNode[],
  start: number,
  level: number,
): number {
  const first = entries[start] as PivotLayoutNode;
  const prefix = first.path.slice(0, level + 1);
  let end = start + 1;
  while (end < entries.length) {
    const next = entries[end] as PivotLayoutNode;
    if (next.path.length <= level || !samePrefix(next.path, prefix)) break;
    end += 1;
  }
  return end;
}

function samePrefix(
  path: readonly string[],
  prefix: readonly string[],
): boolean {
  for (let index = 0; index < prefix.length; index += 1) {
    if (path[index] !== prefix[index]) return false;
  }
  return true;
}

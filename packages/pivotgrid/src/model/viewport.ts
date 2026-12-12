import type { PivotLayout, PivotLayoutNode } from './layout.js';

/**
 * Matematika jendela virtual PivotGrid (PV-009 bagian 1) — modul internal.
 *
 * Modul ini menjawab satu pertanyaan tanpa menyentuh DOM: dari posisi scroll
 * dan ukuran viewport, baris/kolom mana (indeks absolut) yang perlu dirender?
 * Hasilnya hanya potongan daftar `layout.rows`/`layout.columns` ditambah
 * geometri yang dibutuhkan renderer (offset, total, jumlah logis).
 *
 * Kontrak penting:
 * - Rentang memakai batas ATAS EKSKLUSIF: `[rowStart, rowEnd)` dan
 *   `[columnStart, columnEnd)`, sama seperti `Array.prototype.slice` dan
 *   `VirtualRange` core. Panjang `rows`/`columns` selalu `end - start`.
 * - Indeks pada keluaran SELALU absolut terhadap `layout.rows`/`layout.columns`
 *   penuh, bukan relatif terhadap window. `rows[0]` adalah
 *   `layout.rows[rowStart]`, termasuk saat overscan aktif. Inilah yang dipakai
 *   ARIA (`aria-rowindex`/`aria-colindex`) dan pemetaan sel.
 * - Node TIDAK disalin: `rows`/`columns` adalah array baru hasil `slice`, tetapi
 *   setiap elemen adalah referensi node asli. Renderer boleh memakai identitas
 *   referensi untuk mengurutkan/mendaur ulang node.
 * - Input tidak dimutasi: `layout`, `layout.rows`, `layout.columns`, dan
 *   `options.columnWidths` hanya dibaca; prefix sum dibangun di array baru.
 * - Modul tidak diekspor dari `src/index.ts` dan tidak mengubah
 *   `api/types.ts`; seluruh tipe di sini internal sampai renderer PV-010 ada.
 *
 * Semantik angka:
 * - `scrollTop`/`scrollLeft` boleh pecahan; negatif dijepit ke 0, dan nilai di
 *   atas offset maksimum dijepit ke `total - viewport` (bukan ke `total`).
 *   Dengan begitu scroll berlebih menampilkan tepi akhir konten yang sejajar
 *   viewport, bukan window kosong di luar konten.
 * - `viewportWidth`/`viewportHeight` <= 0 aman dan menghasilkan window kosong
 *   (`start === end`) pada posisi scroll yang sudah dijepit; tidak ada error.
 * - `rowHeight` harus angka berhingga > 0 (dipakai sebagai pembagi).
 * - Lebar kolom: tepat SATU dari `columnWidth` (konstan) atau `columnWidths`
 *   (per kolom). `columnWidths` wajib berjumlah sama dengan
 *   `layout.columns.length` dan setiap lebarnya berhingga > 0. Memberikan
 *   keduanya, tidak memberikan keduanya, panjang yang salah, atau lebar tidak
 *   valid melempar `PivotViewportError`.
 * - `overscanRows`/`overscanColumns` default 2, dibulatkan ke bawah, negatif
 *   dijepit ke 0, dan hasil akhirnya selalu dijepit ke `[0, count]`.
 *
 * Kompleksitas: baris O(1) (tinggi konstan); kolom O(log n + jumlah terlihat)
 * memakai prefix sum + binary search, sehingga 100k kolom tetap murah.
 *
 * Di luar cakupan (PR kedua): span header yang menyeberang window dan metadata
 * sticky. Modul ini sengaja tidak menghitung geometri header.
 */

/** Kesalahan opsi jendela virtual; seluruhnya kesalahan pemrograman. */
export class PivotViewportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PivotViewportError';
  }
}

export interface PivotWindowOptions {
  /** Posisi scroll vertikal (px); negatif dijepit ke 0. */
  readonly scrollTop: number;
  /** Posisi scroll horizontal (px); negatif dijepit ke 0. */
  readonly scrollLeft: number;
  /** Tinggi viewport (px); <= 0 menghasilkan window baris kosong. */
  readonly viewportHeight: number;
  /** Lebar viewport (px); <= 0 menghasilkan window kolom kosong. */
  readonly viewportWidth: number;
  /** Tinggi konstan setiap baris (px); wajib > 0. */
  readonly rowHeight: number;
  /** Lebar konstan semua kolom (px); wajib > 0. Alternatif `columnWidths`. */
  readonly columnWidth?: number;
  /**
   * Lebar per kolom visible (px), panjangnya wajib `layout.columns.length`.
   * Alternatif `columnWidth`; tidak boleh diberikan bersamaan.
   */
  readonly columnWidths?: readonly number[];
  /** Baris tambahan di luar viewport; default 2. */
  readonly overscanRows?: number;
  /** Kolom tambahan di luar viewport; default 2. */
  readonly overscanColumns?: number;
  /**
   * Ruang scroll tambahan (px) di akhir konten kolom, mis. lebar band header
   * baris yang sticky menutupi tepi kiri. Tanpa tambahan ini kolom terakhir
   * tidak akan pernah dapat digulir penuh ke dalam viewport. Default 0
   * (perilaku lama). Hanya poros kolom; poros baris sudah memperhitungkan
   * tinggi band header lewat `viewportHeight` yang diperkecil.
   */
  readonly columnScrollPadding?: number;
}

/**
 * Hasil `computePivotWindow`. Rentang memakai batas eksklusif.
 *
 * `rowOffset`/`columnOffset` adalah ukuran semua item SEBELUM item pertama
 * window, sehingga posisi layar item pertama = `rowOffset - scrollTop`
 * (vertikal) dan `columnOffset - scrollLeft` (horizontal).
 */
export interface PivotWindow {
  /** Indeks baris pertama window (inklusif, absolut). */
  readonly rowStart: number;
  /** Indeks setelah baris terakhir window (eksklusif, absolut). */
  readonly rowEnd: number;
  /** Indeks kolom pertama window (inklusif, absolut). */
  readonly columnStart: number;
  /** Indeks setelah kolom terakhir window (eksklusif, absolut). */
  readonly columnEnd: number;
  /** `layout.rows.slice(rowStart, rowEnd)`; referensi node asli. */
  readonly rows: readonly PivotLayoutNode[];
  /** `layout.columns.slice(columnStart, columnEnd)`; referensi node asli. */
  readonly columns: readonly PivotLayoutNode[];
  /** Offset vertikal (px) item pertama window dari awal konten. */
  readonly rowOffset: number;
  /** Offset horizontal (px) item pertama window dari awal konten. */
  readonly columnOffset: number;
  /** `rowCount * rowHeight` (px). */
  readonly totalHeight: number;
  /** Jumlah seluruh lebar kolom (px). */
  readonly totalWidth: number;
  /** Jumlah logis absolut baris visible. */
  readonly rowCount: number;
  /** Jumlah logis absolut kolom visible. */
  readonly columnCount: number;
  /** `scrollTop` setelah dijepit ke rentang yang sah (px). */
  readonly scrollTop: number;
  /** `scrollLeft` setelah dijepit ke rentang yang sah (px). */
  readonly scrollLeft: number;
  /** Masih ada baris visible sebelum window (mis. karena overscan/clamp). */
  readonly hasMoreRowsBefore: boolean;
  /** Masih ada baris visible sesudah window. */
  readonly hasMoreRowsAfter: boolean;
  /** Masih ada kolom visible sebelum window. */
  readonly hasMoreColumnsBefore: boolean;
  /** Masih ada kolom visible sesudah window. */
  readonly hasMoreColumnsAfter: boolean;
}

/** Overscan default untuk kedua poros; cukup untuk satu item di luar tepi. */
const DEFAULT_OVERSCAN = 2;

interface AxisRange {
  readonly start: number;
  readonly end: number;
}

interface RowRangeContext {
  readonly rowCount: number;
  readonly rowHeight: number;
  readonly viewportHeight: number;
  readonly scrollTop: number;
  readonly overscanRows: number;
}

interface ColumnRangeContext {
  readonly columnCount: number;
  readonly viewportWidth: number;
  readonly scrollLeft: number;
  readonly overscanColumns: number;
  /** `prefix[index]` = offset awal kolom `index`; panjang `count + 1`. */
  readonly prefix: readonly number[];
}

interface ColumnMetrics {
  readonly prefix: readonly number[];
  readonly totalWidth: number;
}

interface ResolvedWindow {
  readonly rowCount: number;
  readonly columnCount: number;
  readonly rowHeight: number;
  readonly viewportHeight: number;
  readonly viewportWidth: number;
  readonly overscanRows: number;
  readonly overscanColumns: number;
  readonly totalHeight: number;
  readonly scrollTop: number;
  readonly scrollLeft: number;
  readonly metrics: ColumnMetrics;
}

/**
 * Hitung window baris/kolom untuk satu posisi scroll. Murni dan deterministik:
 * input yang sama selalu menghasilkan keluaran yang sama.
 */
export function computePivotWindow(
  layout: PivotLayout,
  options: PivotWindowOptions,
): PivotWindow {
  const resolved = resolveWindow(layout, options);
  const rowCount = resolved.rowCount;
  const columnCount = resolved.columnCount;
  const rowRange = computeRowRange(resolved);
  const columnRange = computeColumnRange({
    columnCount,
    viewportWidth: resolved.viewportWidth,
    scrollLeft: resolved.scrollLeft,
    overscanColumns: resolved.overscanColumns,
    prefix: resolved.metrics.prefix,
  });

  return {
    rowStart: rowRange.start,
    rowEnd: rowRange.end,
    columnStart: columnRange.start,
    columnEnd: columnRange.end,
    rows: layout.rows.slice(rowRange.start, rowRange.end),
    columns: layout.columns.slice(columnRange.start, columnRange.end),
    rowOffset: rowRange.start * resolved.rowHeight,
    columnOffset: resolved.metrics.prefix[columnRange.start] as number,
    totalHeight: resolved.totalHeight,
    totalWidth: resolved.metrics.totalWidth,
    rowCount,
    columnCount,
    scrollTop: resolved.scrollTop,
    scrollLeft: resolved.scrollLeft,
    hasMoreRowsBefore: rowRange.start > 0,
    hasMoreRowsAfter: rowRange.end < rowCount,
    hasMoreColumnsBefore: columnRange.start > 0,
    hasMoreColumnsAfter: columnRange.end < columnCount,
  };
}

/** Validasi seluruh opsi numerik dan siapkan geometri dasar. */
function resolveWindow(
  layout: PivotLayout,
  options: PivotWindowOptions,
): ResolvedWindow {
  const rowCount = layout.rows.length;
  const columnCount = layout.columns.length;
  const rowHeight = positiveOption(options.rowHeight, 'rowHeight');
  const viewportHeight = nonNegativeOption(
    options.viewportHeight,
    'viewportHeight',
  );
  const viewportWidth = nonNegativeOption(
    options.viewportWidth,
    'viewportWidth',
  );
  const overscanRows = overscanOption(options.overscanRows, 'overscanRows');
  const overscanColumns = overscanOption(
    options.overscanColumns,
    'overscanColumns',
  );
  const metrics = resolveColumnWidths(columnCount, options);
  const columnScrollPadding = nonNegativeOption(
    options.columnScrollPadding ?? 0,
    'columnScrollPadding',
  );
  const totalHeight = rowCount * rowHeight;
  const scrollTop = clampScroll(
    options.scrollTop,
    totalHeight,
    viewportHeight,
    'scrollTop',
  );
  const scrollLeft = clampScroll(
    options.scrollLeft,
    metrics.totalWidth + columnScrollPadding,
    viewportWidth,
    'scrollLeft',
  );

  return {
    rowCount,
    columnCount,
    rowHeight,
    viewportHeight,
    viewportWidth,
    overscanRows,
    overscanColumns,
    totalHeight,
    scrollTop,
    scrollLeft,
    metrics,
  };
}

/** Baris: tinggi konstan, jadi indeks murni aritmetika O(1). */
function computeRowRange(context: RowRangeContext): AxisRange {
  if (context.rowCount === 0) return { start: 0, end: 0 };

  const first = Math.floor(context.scrollTop / context.rowHeight);
  if (context.viewportHeight <= 0) {
    const index = Math.min(context.rowCount, first);
    return { start: index, end: index };
  }

  const start = Math.max(0, first - context.overscanRows);
  const last = Math.ceil(
    (context.scrollTop + context.viewportHeight) / context.rowHeight,
  );
  const end = Math.min(
    context.rowCount,
    Math.max(start, last + context.overscanRows),
  );
  return { start, end };
}

/** Kolom: lebar bebas, jadi binary search pada prefix sum lalu sapuan linear. */
function computeColumnRange(context: ColumnRangeContext): AxisRange {
  if (context.columnCount === 0) return { start: 0, end: 0 };

  const first = firstVisible(
    context.prefix,
    context.scrollLeft,
    context.columnCount,
  );
  if (context.viewportWidth <= 0) return { start: first, end: first };

  const start = Math.max(0, first - context.overscanColumns);
  const endOffset = context.scrollLeft + context.viewportWidth;
  let end = first;
  while (
    end < context.columnCount &&
    (context.prefix[end] as number) < endOffset
  ) {
    end += 1;
  }
  return {
    start,
    end: Math.min(
      context.columnCount,
      Math.max(start, end + context.overscanColumns),
    ),
  };
}

/**
 * Indeks kolom pertama yang tepi kanannya melewati `offset`.
 *
 * `prefix[index]` adalah offset awal kolom `index`; kolom `middle` masih
 * seluruhnya di kiri bila `prefix[middle + 1] <= offset`.
 */
function firstVisible(
  prefix: readonly number[],
  offset: number,
  count: number,
): number {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if ((prefix[middle + 1] as number) <= offset) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Validasi strategi lebar kolom dan bangun prefix sum.
 *
 * `columnWidth` konstan berarti `prefix[i] = i * width`; `columnWidths` berarti
 * jumlah berjalan per kolom. Keduanya menghasilkan `totalWidth` yang sama
 * dengan `prefix[columnCount]`.
 */
function resolveColumnWidths(
  columnCount: number,
  options: PivotWindowOptions,
): ColumnMetrics {
  if (options.columnWidth !== undefined && options.columnWidths !== undefined) {
    throw new PivotViewportError(
      'Gunakan salah satu columnWidth atau columnWidths, bukan keduanya.',
    );
  }
  if (options.columnWidths !== undefined) {
    return prefixFromWidths(columnCount, options.columnWidths);
  }
  if (options.columnWidth === undefined) {
    throw new PivotViewportError('columnWidth atau columnWidths wajib diisi.');
  }
  const width = positiveOption(options.columnWidth, 'columnWidth');
  return uniformPrefix(columnCount, width);
}

function prefixFromWidths(
  columnCount: number,
  widths: readonly number[],
): ColumnMetrics {
  if (widths.length !== columnCount) {
    throw new PivotViewportError(
      `columnWidths harus berisi ${columnCount} lebar (diterima: ${widths.length}).`,
    );
  }
  const prefix = new Array<number>(columnCount + 1).fill(0);
  for (let index = 0; index < columnCount; index += 1) {
    const width = positiveOption(
      widths[index] as number,
      `columnWidths[${index}]`,
    );
    prefix[index + 1] = (prefix[index] as number) + width;
  }
  return { prefix, totalWidth: prefix[columnCount] as number };
}

function uniformPrefix(columnCount: number, width: number): ColumnMetrics {
  const prefix = new Array<number>(columnCount + 1).fill(0);
  for (let index = 0; index < columnCount; index += 1) {
    prefix[index + 1] = (prefix[index] as number) + width;
  }
  return { prefix, totalWidth: prefix[columnCount] as number };
}

/**
 * Jepit scroll ke `[0, max(0, total - viewport)]`. Batas atas memakai ukuran
 * viewport agar scroll berlebih menampilkan tepi akhir konten, dan saat konten
 * lebih pendek dari viewport batasnya 0 (semua item tampil).
 */
function clampScroll(
  value: number,
  totalSize: number,
  viewportSize: number,
  name: string,
): number {
  const scroll = finiteNumber(value, name);
  const maxScroll = Math.max(0, totalSize - viewportSize);
  return Math.min(Math.max(scroll, 0), maxScroll);
}

function finiteNumber(value: number, name: string): number {
  if (!Number.isFinite(value)) {
    throw new PivotViewportError(
      `${name} harus angka berhingga (diterima: ${String(value)}).`,
    );
  }
  return value;
}

function positiveOption(value: number, name: string): number {
  const number = finiteNumber(value, name);
  if (number <= 0) {
    throw new PivotViewportError(
      `${name} harus angka > 0 (diterima: ${number}).`,
    );
  }
  return number;
}

function nonNegativeOption(value: number, name: string): number {
  return Math.max(0, finiteNumber(value, name));
}

function overscanOption(value: number | undefined, name: string): number {
  if (value === undefined) return DEFAULT_OVERSCAN;
  return Math.max(0, Math.floor(finiteNumber(value, name)));
}

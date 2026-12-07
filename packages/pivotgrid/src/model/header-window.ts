import type {
  PivotHeaderCell,
  PivotHeaderGrid,
  PivotLayout,
  PivotLayoutAxis,
} from './layout.js';
import type { PivotWindow } from './viewport.js';

/**
 * Windowing header PivotGrid (PV-009 bagian 2) — modul internal.
 *
 * Header penuh dari `layout.ts` memakai `rowSpan`/`colSpan`. Saat window hanya
 * memuat sebagian baris/kolom, span yang menyeberang tepi window tidak bisa
 * dipakai apa adanya: sel bisa hilang, span menjadi terlalu besar, atau posisi
 * `null` menggantung. Modul ini memotong span ke window dan hanya memancarkan
 * sel yang benar-benar terlihat, sehingga renderer tidak perlu menebak posisi
 * atau membuat placeholder `null`.
 *
 * Kontrak penting:
 * - Keluaran berupa sel BER-ANCHOR per level: `{ cell, start, span, ... }`.
 *   `cell` adalah referensi sel header penuh (tidak disalin).
 * - `start` SELALU indeks absolut terhadap `layout.rows`/`layout.columns`
 *   penuh, yaitu indeks entri pertama sel yang terlihat di window. Bila sel
 *   dimulai sebelum window, `start` dijepit ke awal window dan
 *   `clippedBefore` bernilai `true`; indeks aslinya ada di `originalStart`.
 * - `span` sudah diklip ke window dan selalu > 0; `originalSpan` adalah span
 *   asli. Sel yang seluruhnya di luar window tidak pernah dipancarkan.
 * - `rowSpan`/`colSpan` pada `cell` TIDAK diubah: sumbu span itu adalah level
 *   header, bukan sumbu entri window. Untuk poros kolom sumbu entri adalah
 *   `colSpan`, untuk poros baris sumbu entri adalah `rowSpan`; properti `span`
 *   adalah hasil klip yang harus dipakai renderer.
 * - Sel yang menutupi level header di bawah anchor-nya (mis. grand total
 *   dengan `rowSpan` penuh) hanya muncul pada level anchor-nya; daftar level
 *   di bawahnya boleh kosong. Renderer menutupnya lewat `rowSpan`/`colSpan`,
 *   jadi tidak ada posisi yang butuh `null`.
 * - Window kosong (`start === end`) tidak melempar error dan tidak
 *   menghasilkan sel; metadata sticky tetap dihitung karena bersifat
 *   struktural (tidak bergantung pada scroll).
 * - Rentang window yang di luar batas entri dijepit ke `[0, jumlah entri]`.
 *   `PivotWindow` dari `computePivotWindow` sudah valid; penjepitan ini hanya
 *   jaring aman untuk pemanggil internal.
 * - Input tidak dimutasi: `layout`, grid header, dan `window` hanya dibaca.
 * - Modul tidak diekspor dari `src/index.ts` dan tidak mengubah
 *   `api/types.ts`; seluruh tipe di sini internal sampai renderer PV-010 ada.
 *
 * Asumsi bentuk header (didokumentasikan agar stabil):
 * - SELURUH level header sticky. Header kolom (baris-baris header di atas)
 *   menempel secara vertikal setinggi `levelCount` baris header; header baris
 *   (kolom-kolom header di kiri) menempel secara horizontal selebar
 *   `levelCount` kolom header. Baseline dokumen hanya menyebut header dan
 *   corner sticky, tanpa menyebut level parsial, sehingga default "semua
 *   level" adalah pilihan paling sederhana yang tidak mengarang perilaku.
 * - `stickyTop` = `columnHeaders.levelCount * headerRowHeight` (tinggi total
 *   prefiks header di atas). `stickyLeft` = `rowHeaders.levelCount *
 *   headerColumnWidth` (lebar total prefiks header di kiri). Corner tampil
 *   bila kedua ukuran itu > 0; `cornerWidth`/`cornerHeight` mengikuti
 *   `stickyLeft`/`stickyTop`.
 * - Ukuran header tidak berasal dari layout/viewport (keduanya tidak membawa
 *   geometri header), jadi tinggi baris header default 24 px dan lebar kolom
 *   header default 120 px. Opsi dapat menimpanya; nilai 0 berarti band itu
 *   tidak memakan ruang. `stickyRowLevels`/`stickyColumnLevels` dapat
 *   membatasi level yang sticky (default semua level, dijepit ke levelCount).
 *
 * Kompleksitas: O(level * sel terlihat + mundur melewati posisi `null` di tepi
 * kiri). Tidak menyalin seluruh grid header; pada layout 100k baris x 1k kolom
 * biayanya mengikuti window, bukan ukuran konten.
 */

/** Opsi geometri/sticky; semuanya internal dan opsional. */
export interface PivotHeaderWindowOptions {
  /** Tinggi satu baris header kolom (px); default 24. */
  readonly headerRowHeight?: number;
  /** Lebar satu kolom header baris (px); default 120. */
  readonly headerColumnWidth?: number;
  /** Jumlah level header baris yang sticky; default semua level. */
  readonly stickyRowLevels?: number;
  /** Jumlah level header kolom yang sticky; default semua level. */
  readonly stickyColumnLevels?: number;
}

/**
 * Metadata band header yang menempel. Ukuran berupa prefiks dari total
 * tinggi/lebar header, bukan offset scroll.
 */
export interface PivotStickyHeader {
  /** Tinggi band header kolom yang menempel di atas (px). */
  readonly stickyTop: number;
  /** Lebar band header baris yang menempel di kiri (px). */
  readonly stickyLeft: number;
  /** Jumlah level header baris yang benar-benar sticky. */
  readonly stickyRowLevels: number;
  /** Jumlah level header kolom yang benar-benar sticky. */
  readonly stickyColumnLevels: number;
  /** `true` bila kedua band berukuran > 0 sehingga corner tampil. */
  readonly hasCorner: boolean;
  /** Lebar corner (px); sama dengan `stickyLeft`. */
  readonly cornerWidth: number;
  /** Tinggi corner (px); sama dengan `stickyTop`. */
  readonly cornerHeight: number;
}

/**
 * Satu sel header yang terlihat di window. `start`/`span` adalah geometri
 * absolute + terklip yang dipakai renderer; `originalStart`/`originalSpan`
 * mempertahankan geometri header penuh untuk debugging dan pengujian.
 */
export interface PivotHeaderWindowCell {
  /** Sel header penuh; referensi asli, tidak disalin. */
  readonly cell: PivotHeaderCell;
  /** Indeks absolut entri pertama yang terlihat (>= awal window). */
  readonly start: number;
  /** Jumlah entri terlihat; sudah diklip dan selalu > 0. */
  readonly span: number;
  /** `true` bila sel asli dimulai sebelum window. */
  readonly clippedBefore: boolean;
  /** `true` bila sel asli berakhir sesudah window. */
  readonly clippedAfter: boolean;
  /** Indeks absolut awal sel asli (bisa < `start`). */
  readonly originalStart: number;
  /** Span asli sebelum klip. */
  readonly originalSpan: number;
}

/** Sel ber-anchor milik satu level header, urut naik berdasarkan `start`. */
export interface PivotHeaderWindowLevel {
  /** Indeks level header (0 = level teratas/terkiri). */
  readonly level: number;
  readonly cells: readonly PivotHeaderWindowCell[];
}

/** Header satu poros yang sudah di-window. */
export interface PivotHeaderAxisWindow {
  readonly axis: PivotLayoutAxis;
  /** Indeks absolut entri pertama window (inklusif). */
  readonly start: number;
  /** Indeks absolut setelah entri terakhir window (eksklusif). */
  readonly end: number;
  /** Jumlah level header yang dimiliki poros ini. */
  readonly levelCount: number;
  /** Satu entri per level; `levels[i].level === i`. */
  readonly levels: readonly PivotHeaderWindowLevel[];
}

/** Keluaran `computePivotHeaderWindow`: header ter-window + metadata sticky. */
export interface PivotHeaderWindow {
  /** Header poros baris; di-window terhadap `window.rowStart..rowEnd`. */
  readonly rowHeaders: PivotHeaderAxisWindow;
  /** Header poros kolom; di-window terhadap `window.columnStart..columnEnd`. */
  readonly columnHeaders: PivotHeaderAxisWindow;
  readonly sticky: PivotStickyHeader;
}

/** Default internal; layout/viewport tidak membawa geometri header. */
const DEFAULT_HEADER_ROW_HEIGHT = 24;
const DEFAULT_HEADER_COLUMN_WIDTH = 120;

interface HeaderRange {
  readonly start: number;
  readonly end: number;
}

interface AxisWindowInput {
  readonly axis: PivotLayoutAxis;
  readonly grid: PivotHeaderGrid;
  readonly start: number;
  readonly end: number;
  readonly entryCount: number;
}

/**
 * Potong header kedua poros ke window. `rowHeaders` di-window terhadap
 * `window.rowStart..rowEnd` (sumbu entri = baris), `columnHeaders` terhadap
 * `window.columnStart..columnEnd` (sumbu entri = kolom).
 */
export function computePivotHeaderWindow(
  layout: PivotLayout,
  window: PivotWindow,
  options: PivotHeaderWindowOptions = {},
): PivotHeaderWindow {
  return {
    rowHeaders: windowAxis({
      axis: 'row',
      grid: layout.rowHeaders,
      start: window.rowStart,
      end: window.rowEnd,
      entryCount: layout.rows.length,
    }),
    columnHeaders: windowAxis({
      axis: 'column',
      grid: layout.columnHeaders,
      start: window.columnStart,
      end: window.columnEnd,
      entryCount: layout.columns.length,
    }),
    sticky: stickyHeader(layout, options),
  };
}

/** Jepit rentang ke `[0, entryCount]`; awal tidak pernah melewati akhir. */
function clampRange(
  start: number,
  end: number,
  entryCount: number,
): HeaderRange {
  const safeStart = Math.min(Math.max(0, Math.floor(start)), entryCount);
  const safeEnd = Math.min(Math.max(safeStart, Math.floor(end)), entryCount);
  return { start: safeStart, end: safeEnd };
}

function windowAxis(input: AxisWindowInput): PivotHeaderAxisWindow {
  const range = clampRange(input.start, input.end, input.entryCount);
  const levels: PivotHeaderWindowLevel[] = [];
  for (const [level, cells] of input.grid.cells.entries()) {
    levels.push({
      level,
      cells: windowLevel(input.axis, cells, range),
    });
  }
  return {
    axis: input.axis,
    start: range.start,
    end: range.end,
    levelCount: input.grid.levelCount,
    levels,
  };
}

/** Sel terlihat pada satu level: anchor penyeberang tepi kiri lalu anchor di dalam window. */
function windowLevel(
  axis: PivotLayoutAxis,
  cells: readonly (PivotHeaderCell | null)[],
  range: HeaderRange,
): readonly PivotHeaderWindowCell[] {
  if (range.start >= range.end) return [];

  const output: PivotHeaderWindowCell[] = [];
  addCrossingCell(axis, cells, range, output);
  for (let index = range.start; index < range.end; index += 1) {
    const cell = cells[index] ?? null;
    if (cell === null) continue;
    output.push(clipCell(axis, cell, index, range));
  }
  return output;
}

/**
 * Cari anchor di kiri window yang span-nya menyeberang ke dalam window.
 *
 * Posisi yang ditutupi span bernilai `null`, jadi pencarian mundur melewati
 * `null` sampai anchor terdekat. Anchor pada satu level tidak tumpang tindih:
 * bila anchor terdekat berakhir <= awal window, seluruh anchor yang lebih kiri
 * juga berakhir sebelum window dan tidak ada yang perlu ditambahkan.
 */
function addCrossingCell(
  axis: PivotLayoutAxis,
  cells: readonly (PivotHeaderCell | null)[],
  range: HeaderRange,
  output: PivotHeaderWindowCell[],
): void {
  if (range.start === 0) return;

  for (let index = range.start - 1; index >= 0; index -= 1) {
    const cell = cells[index] ?? null;
    if (cell === null) continue;
    const span = entrySpan(axis, cell);
    if (index + span > range.start) {
      output.push(clipCell(axis, cell, index, range));
    }
    return;
  }
}

/** Klip satu anchor ke window; `span` hasil selalu > 0. */
function clipCell(
  axis: PivotLayoutAxis,
  cell: PivotHeaderCell,
  index: number,
  range: HeaderRange,
): PivotHeaderWindowCell {
  const originalSpan = entrySpan(axis, cell);
  const originalEnd = index + originalSpan;
  const start = Math.max(index, range.start);
  const end = Math.min(originalEnd, range.end);
  return {
    cell,
    start,
    span: end - start,
    clippedBefore: index < range.start,
    clippedAfter: originalEnd > range.end,
    originalStart: index,
    originalSpan,
  };
}

/**
 * Span sel pada sumbu entri window: kolom memakai `colSpan`, baris memakai
 * `rowSpan`. `rowSpan`/`colSpan` pada sumbu level header tidak berubah.
 */
function entrySpan(axis: PivotLayoutAxis, cell: PivotHeaderCell): number {
  return axis === 'column' ? cell.colSpan : cell.rowSpan;
}

function stickyHeader(
  layout: PivotLayout,
  options: PivotHeaderWindowOptions,
): PivotStickyHeader {
  const stickyRowLevels = stickyLevels(
    options.stickyRowLevels,
    layout.rowHeaders.levelCount,
  );
  const stickyColumnLevels = stickyLevels(
    options.stickyColumnLevels,
    layout.columnHeaders.levelCount,
  );
  const rowHeight = headerDimension(
    options.headerRowHeight,
    DEFAULT_HEADER_ROW_HEIGHT,
  );
  const columnWidth = headerDimension(
    options.headerColumnWidth,
    DEFAULT_HEADER_COLUMN_WIDTH,
  );
  const stickyTop = stickyColumnLevels * rowHeight;
  const stickyLeft = stickyRowLevels * columnWidth;
  return {
    stickyTop,
    stickyLeft,
    stickyRowLevels,
    stickyColumnLevels,
    hasCorner: stickyTop > 0 && stickyLeft > 0,
    cornerWidth: stickyLeft,
    cornerHeight: stickyTop,
  };
}

/**
 * `undefined` berarti semua level sticky. Nilai bukan angka, negatif, atau
 * pecahan dinormalkan agar metadata tetap deterministik.
 */
function stickyLevels(value: number | undefined, levelCount: number): number {
  if (value === undefined) return levelCount;
  if (!Number.isFinite(value)) return levelCount;
  return Math.min(levelCount, Math.max(0, Math.floor(value)));
}

/** Dimensi header non-negatif; nilai tidak valid kembali ke default. */
function headerDimension(value: number | undefined, fallback: number): number {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value)) return fallback;
  return Math.max(0, value);
}

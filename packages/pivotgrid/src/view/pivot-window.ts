import type { PivotLayout } from '../model/layout.js';
import {
  computePivotWindow,
  type PivotWindow,
  type PivotWindowOptions,
} from '../model/viewport.js';

/**
 * Resolusi window renderer PivotGrid (PV-010 bagian 2a, diperluas 2b) — modul
 * internal.
 *
 * Memisahkan keputusan "poros mana yang di-window" dari pembangunan DOM:
 * - Ukuran viewport diambil dari opsi eksplisit, lalu `container.client*`.
 *   Nilai 0 berarti belum terukur; poros itu dirender penuh (degradasi).
 * - Poros kolom juga butuh metrik lebar (`columnWidth`/`columnWidths`). Tanpa
 *   metrik, seluruh kolom dirender dan hanya poros baris yang dapat di-window.
 *   `computePivotWindow` tetap dipanggil dengan lebar sintetis 1 px yang
 *   mencakup semua kolom agar jalur body tetap satu implementasi.
 * - Hasilnya selalu `PivotWindow` dengan indeks absolut dan batas eksklusif,
 *   siap dipakai `computePivotHeaderWindow`.
 *
 * Bagian 2b menambahkan dua informasi yang tidak dibutuhkan 2a:
 * - `rowWindowed`/`columnWindowed` — poros yang benar-benar memakai window,
 *   dipakai renderer untuk memutuskan pemasangan listener scroll dan sumbu
 *   layer yang dipin. Poros tanpa window digulir native (render penuh).
 * - `viewportHeight`/`viewportWidth` (hasil resolusi) dan
 *   `scrollportHeight`/`scrollportWidth` (`container.client*` mentah). Ukuran
 *   mentah dipakai layer sticky agar ruang geser sticky sama dengan jangkauan
 *   scroll native, termasuk saat scrollbar memakan ruang.
 *
 * Bagian 3a memperbaiki utang tinggi header: band header kolom sticky menutupi
 * bagian atas scrollport, sehingga tinggi baris yang benar-benar terlihat
 * adalah `viewportHeight - columnHeaderHeight`. Window baris dihitung dari
 * tinggi efektif itu (`bodyViewportHeight`), bukan dari tinggi scrollport
 * mentah. Bila header lebih tinggi dari viewport, minimal satu baris tetap
 * disisakan supaya window tidak pernah kosong. `viewportHeight` publik pada
 * hasil tetap tinggi scrollport mentah karena layer sticky membutuhkannya.
 *
 * Modul ini tidak diekspor dari `src/index.ts`.
 */

/** Tinggi baris data default renderer (px). */
export const DEFAULT_ROW_HEIGHT = 32;

const DEFAULT_OVERSCAN = 2;

/** Opsi geometri yang dibutuhkan untuk menghitung window renderer. */
export interface PivotWindowInput {
  readonly rowHeight?: number | undefined;
  readonly columnWidth?: number | undefined;
  readonly columnWidths?: readonly number[] | undefined;
  readonly viewportHeight?: number | undefined;
  readonly viewportWidth?: number | undefined;
  /** Container pemanggil; dipakai membedakan root scrollport managed. */
  readonly container?: HTMLElement | undefined;
  /** Tinggi scrollport eksplisit (mode managed); `undefined` = CSS/tema. */
  readonly height?: number | undefined;
  /** Lebar scrollport eksplisit (mode managed); `undefined` = CSS/tema. */
  readonly width?: number | undefined;
  /**
   * Tinggi total band header kolom (px) yang menutupi atas scrollport.
   * Renderer mengisinya dari `columnHeaderHeight`, atau jumlah level header x
   * `headerRowHeight`. Dipakai untuk mengoreksi tinggi viewport body.
   */
  readonly columnHeaderHeight?: number | undefined;
  /**
   * Lebar total band header baris (px) yang sticky menutupi tepi kiri
   * scrollport. Renderer mengisinya dari `rowHeaderWidth`, atau jumlah level
   * header x `headerColumnWidth`. Dipakai sebagai ruang scroll tambahan poros
   * kolom agar kolom terakhir dapat digulir penuh ke dalam area data.
   */
  readonly rowHeaderWidth?: number | undefined;
  readonly overscanRows?: number | undefined;
  readonly overscanColumns?: number | undefined;
  readonly scrollTop?: number | undefined;
  readonly scrollLeft?: number | undefined;
}

/**
 * Window body + status poros yang dipakai renderer.
 *
 * `rowWindowed`/`columnWindowed` adalah sumber kebenaran untuk pemasangan
 * listener scroll dan pembuatan permukaan scroll (layer + spacer): poros yang
 * tidak di-window berarti isinya dirender penuh dan digulir native oleh
 * container, jadi tidak boleh ikut dipin atau diberi spacer.
 */
export interface ResolvedPivotWindow {
  readonly window: PivotWindow;
  readonly hasColumnMetrics: boolean;
  /** Poros baris memakai window (tinggi viewport terukur/eksplisit > 0). */
  readonly rowWindowed: boolean;
  /** Poros kolom memakai window (lebar viewport > 0 dan metrik lebar ada). */
  readonly columnWindowed: boolean;
  /** Tinggi viewport hasil resolusi (px); 0 berarti belum terukur. */
  readonly viewportHeight: number;
  /** Lebar viewport hasil resolusi (px); 0 berarti belum terukur. */
  readonly viewportWidth: number;
  /** Tinggi band header kolom yang dikurangkan dari viewport (px). */
  readonly headerHeight: number;
  /** Tinggi viewport body efektif setelah header (px); 0 = degradasi. */
  readonly bodyViewportHeight: number;
  /** Tinggi scrollport nyata `container.clientHeight` (px); 0 belum terukur. */
  readonly scrollportHeight: number;
  /** Lebar scrollport nyata `container.clientWidth` (px); 0 belum terukur. */
  readonly scrollportWidth: number;
}

interface ViewportSize {
  readonly height: number;
  readonly width: number;
}

interface ColumnMetricsInput {
  /** Opsi lebar siap diteruskan ke `computePivotWindow`. */
  readonly options: {
    readonly columnWidth?: number;
    readonly columnWidths?: readonly number[];
  };
  /** `true` bila pemanggil benar-benar memberi metrik lebar kolom. */
  readonly hasMetrics: boolean;
  /** Jumlah seluruh lebar kolom (px); hanya berarti bila `hasMetrics`. */
  readonly totalWidth: number;
}

/**
 * Scrollport managed dengan ukuran auto (tanpa opsi `height`/`width` maupun
 * CSS variable tema) mengikuti tinggi/lebar kontennya sendiri. Mengukur
 * elemen itu saat render berarti mengukur konten render SEBELUMNYA: setelah
 * ekspansi/update yang memperbanyak baris, nilai basi itu memotong window dan
 * baris baru hilang. Anggap poros auto belum terbatas (0 = degradasi render
 * penuh), sehingga konten selalu tampil sampai pemanggil memberi ukuran.
 */
function managedAutoSize(
  container: HTMLElement,
  options: PivotWindowInput,
  property: '--sui-pivot-height' | '--sui-pivot-width',
  explicit: number | undefined,
): boolean {
  if (
    options.container === undefined ||
    container === options.container ||
    explicit !== undefined
  ) {
    return false;
  }
  if (typeof getComputedStyle !== 'function') return true;
  const value = getComputedStyle(container).getPropertyValue(property).trim();
  return value === '' || value === 'auto';
}

/** Ukuran viewport: opsi eksplisit, lalu ukuran container; 0 = belum terukur. */
function resolveViewport(
  container: HTMLElement,
  options: PivotWindowInput,
): ViewportSize {
  const height =
    options.viewportHeight ??
    (managedAutoSize(container, options, '--sui-pivot-height', options.height)
      ? 0
      : container.clientHeight);
  const width =
    options.viewportWidth ??
    (managedAutoSize(container, options, '--sui-pivot-width', options.width)
      ? 0
      : container.clientWidth);
  return {
    height: height > 0 ? height : 0,
    width: width > 0 ? width : 0,
  };
}

/** Validasi metrik lebar kolom; tanpa metrik pakai lebar sintetis 1 px. */
function resolveColumnMetrics(
  columnCount: number,
  options: PivotWindowInput,
): ColumnMetricsInput {
  if (options.columnWidth === undefined && options.columnWidths === undefined) {
    return { options: { columnWidth: 1 }, hasMetrics: false, totalWidth: 0 };
  }
  const totalWidth =
    options.columnWidths === undefined
      ? columnCount * (options.columnWidth as number)
      : options.columnWidths.reduce((total, width) => total + width, 0);
  return {
    options: {
      ...(options.columnWidth === undefined
        ? {}
        : { columnWidth: options.columnWidth }),
      ...(options.columnWidths === undefined
        ? {}
        : { columnWidths: options.columnWidths }),
    },
    hasMetrics: true,
    totalWidth,
  };
}

/** Nilai poros: ukuran/scroll nyata saat aktif, atau nilai degradasi. */
function axisValue(windowed: boolean, value: number, fallback: number): number {
  return windowed ? value : fallback;
}

/**
 * Tinggi body efektif: scrollport dikurangi band header kolom yang sticky
 * menutupi bagian atas. Header yang lebih tinggi dari scrollport tetap
 * menyisakan satu baris supaya window tidak kosong (dan sel pertama tidak
 * hilang hanya karena viewport sangat pendek).
 */
function resolveBodyViewportHeight(
  viewportHeight: number,
  headerHeight: number,
  rowHeight: number,
): number {
  // 0 berarti container belum terukur; poros baris memakai mode degradasi dan
  // tinggi ini tidak dipakai.
  if (viewportHeight <= 0) return 0;
  const available = viewportHeight - headerHeight;
  return available > 0 ? available : rowHeight;
}

/**
 * Hitung window body. Poros tanpa ukuran viewport atau tanpa metrik lebar
 * jatuh ke mode "render semua" (degradasi), bukan window kosong.
 */
export function resolvePivotWindow(
  layout: PivotLayout,
  container: HTMLElement,
  options: PivotWindowInput,
): ResolvedPivotWindow {
  const metrics = resolveColumnMetrics(layout.columns.length, options);
  const viewport = resolveViewport(container, options);
  const rowWindowed = layout.rows.length > 0 && viewport.height > 0;
  const columnWindowed =
    layout.columns.length > 0 && viewport.width > 0 && metrics.hasMetrics;
  const rowHeight = options.rowHeight ?? DEFAULT_ROW_HEIGHT;
  const headerHeight = Math.max(0, options.columnHeaderHeight ?? 0);
  const bodyViewportHeight = resolveBodyViewportHeight(
    viewport.height,
    headerHeight,
    rowHeight,
  );
  const totalHeight = layout.rows.length * rowHeight;
  const window = computePivotWindow(layout, {
    scrollTop: axisValue(rowWindowed, options.scrollTop ?? 0, 0),
    scrollLeft: axisValue(columnWindowed, options.scrollLeft ?? 0, 0),
    viewportHeight: axisValue(rowWindowed, bodyViewportHeight, totalHeight),
    viewportWidth: axisValue(
      columnWindowed,
      viewport.width,
      metrics.hasMetrics ? metrics.totalWidth : layout.columns.length,
    ),
    rowHeight,
    ...metrics.options,
    overscanRows: options.overscanRows ?? DEFAULT_OVERSCAN,
    overscanColumns: options.overscanColumns ?? DEFAULT_OVERSCAN,
    // Kolom terakhir baru dapat digulir penuh bila ruang scroll menyertakan
    // lebar band header baris yang sticky menutupi tepi kiri.
    columnScrollPadding: Math.max(0, options.rowHeaderWidth ?? 0),
  } satisfies PivotWindowOptions);
  return {
    window,
    hasColumnMetrics: metrics.hasMetrics,
    rowWindowed,
    columnWindowed,
    viewportHeight: viewport.height,
    viewportWidth: viewport.width,
    headerHeight,
    bodyViewportHeight,
    scrollportHeight: container.clientHeight,
    scrollportWidth: container.clientWidth,
  };
}

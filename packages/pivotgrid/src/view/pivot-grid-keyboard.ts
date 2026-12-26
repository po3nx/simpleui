import { createElement, setAttributes, setStyles } from '@simpleuijs/core';

/**
 * Navigasi keyboard + a11y dasar renderer PivotGrid (PV-010 bagian 3b) — modul
 * internal.
 *
 * Model fokus yang dipilih: SATU tab stop di root grid + `aria-activedescendant`
 * (bukan roving `tabindex` per sel).
 *
 * Alasan pilihan itu:
 * - Grid ini virtual: sel di luar window TIDAK ada di DOM dan seluruh isi root
 *   dibangun ulang setiap render (scroll/navigasi). Roving `tabindex` menaruh
 *   tab stop pada elemen yang bisa hilang, sehingga fokus DOM dapat jatuh ke
 *   `body` tepat saat window bergeser. Dengan `aria-activedescendant`, fokus
 *   DOM selalu di root dan tidak pernah meninggalkan grid, apa pun isi window.
 * - Root sudah menjadi satu-satunya elemen interaktif; Tab masuk/keluar grid
 *   cukup satu langkah, dan Tab berikutnya tidak tersangkut di puluhan sel.
 * - Pembaca layar tetap mengikuti sel aktif karena setiap sel data punya `id`
 *   stabil `sui-pivot-{instance}-cell-r{ariaRowIndex}-c{ariaColIndex}` yang
 *   memakai indeks ARIA absolut (header ikut dihitung), sama dengan
 *   `aria-rowindex`/`aria-colindex`. Id itu tidak bergantung pada isi window
 *   sehingga tetap sama saat sel dibuat ulang.
 * - Bila sel aktif sedang tidak dirender (pengguna menggulir manual jauh),
 *   `aria-activedescendant` dilepas sementara supaya tidak menunjuk id yang
 *   tidak ada; nilai aktif tetap disimpan dan kembali terlihat pada gerakan
 *   keyboard berikutnya.
 *
 * Peta tombol (fokus di root):
 * - ArrowUp/ArrowDown/ArrowLeft/ArrowRight: geser satu sel, dijepit di tepi
 *   grid (tidak membungkus, fokus DOM tidak pindah).
 * - Home/End: kolom pertama/terakhir pada baris aktif.
 * - Ctrl+Home/Ctrl+End (Cmd juga diterima di macOS): sel pertama/terakhir grid.
 * - PageUp/PageDown: satu viewport baris (jumlah baris body yang terlihat).
 * - Enter/Space (PV-011): toggle grup baris dari baris aktif; Ctrl/Cmd+Enter:
 *   toggle grup kolom dari kolom aktif. Hanya grup expandable yang ditangani;
 *   selain itu no-op TANPA `preventDefault` (perilaku bawaan tidak berubah).
 *
 * Sel aktif selalu dijaga terlihat: `resolveScrollTarget` menghitung posisi
 * scroll minimum (ditambah margin satu baris/kolom) lalu renderer menggeser
 * elemen scroll aktif — root pada mode `managed`, container pada mode
 * `container` — dan membangun ulang window pada posisi itu. Karena perhitungan
 * memakai geometri layout (offset konten, tinggi header sticky), mekanisme ini
 * bekerja sama untuk kedua mode scroll dan untuk sel yang belum dirender.
 *
 * Live region (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`)
 * diperbarui modul ini saat sel aktif berpindah lewat keyboard; scroll biasa
 * tidak mengubah teksnya. Renderer juga memakai elemen yang sama untuk
 * mengumumkan toggle ekspansi (PV-021 bagian 1), tetapi tidak saat
 * inisialisasi/restore/API. Instruksi keyboard singkat dipasang di elemen
 * tersembunyi yang ditunjuk `aria-describedby` root. Keduanya adalah SAUDARA
 * root di dalam container (bukan anak root) karena anak `role="grid"` hanya
 * boleh berupa row/rowgroup; keduanya dibuang lagi oleh `destroy()`.
 */

/** Sel aktif dalam ruang indeks DATA absolut (header tidak ikut dihitung). */
export interface PivotActiveCell {
  readonly row: number;
  readonly column: number;
}

/**
 * Geometri yang dibutuhkan navigasi; dihitung sekali per render dari layout +
 * window yang sudah diresolusi. Semua ukuran dalam px dan tidak bergantung DOM.
 */
export interface PivotGridNavigationGeometry {
  /** Jumlah baris data (tanpa header). */
  readonly rowCount: number;
  /** Jumlah kolom data (tanpa header). */
  readonly columnCount: number;
  /** Jumlah level header baris; offset `aria-colindex` sel data. */
  readonly rowLevels: number;
  /** Jumlah level header kolom; offset `aria-rowindex` sel data. */
  readonly columnLevels: number;
  readonly rowHeight: number;
  /** Lebar kolom seragam; alternatif `columnWidths`. */
  readonly columnWidth: number | undefined;
  /** Lebar per kolom absolut; `undefined` = tidak ada metrik lebar. */
  readonly columnWidths: readonly number[] | undefined;
  /** Lebar total konten kolom (px); 0 bila tidak ada metrik lebar. */
  readonly totalWidth: number;
  /** Tinggi band header kolom yang menutupi tepi atas viewport (px). */
  readonly headerHeight: number;
  /** Lebar band header baris yang menutupi tepi kiri viewport (px). */
  readonly rowHeaderWidth: number;
  /** Tinggi area pandang scrollport (px); 0 = belum terukur. */
  readonly viewportHeight: number;
  /** Lebar area pandang scrollport (px); 0 = belum terukur. */
  readonly viewportWidth: number;
  /** Posisi scroll vertikal yang sedang dipakai layout (px). */
  readonly scrollTop: number;
  /** Posisi scroll horizontal yang sedang dipakai layout (px). */
  readonly scrollLeft: number;
}

/** Target scroll minimum agar sel aktif terlihat. */
export interface PivotScrollTarget {
  readonly top: number;
  readonly left: number;
}

/** Teks bantuan keyboard untuk `aria-describedby` root. */
export const KEYBOARD_HELP_TEXT =
  'Gunakan tombol panah untuk berpindah sel, Home/End untuk tepi baris, ' +
  'Ctrl+Home/Ctrl+End untuk tepi grid, PageUp/PageDown untuk satu layar, ' +
  'serta Enter/Space untuk membuka atau menutup grup baris dan ' +
  'Ctrl+Enter untuk grup kolom.';

/**
 * Properti untuk menyembunyikan bantuan/live region secara visual tanpa
 * menyembunyikannya dari pembaca layar. Ditulis inline (bukan lewat stylesheet)
 * karena test dan pemakaian tanpa CSS tetap harus menyembunyikannya.
 */
const VISUALLY_HIDDEN = {
  position: 'absolute',
  top: '0px',
  left: '0px',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  'clip-path': 'inset(50%)',
  'white-space': 'nowrap',
  border: '0px',
  padding: '0px',
  margin: '0px',
} as const;

/** Nomor instance untuk id DOM yang unik antar grid di halaman yang sama. */
let instanceCounter = 0;

/** Nomor instance berikutnya; dipakai untuk id sel dan id elemen bantuan. */
export function nextPivotGridInstanceId(): number {
  instanceCounter += 1;
  return instanceCounter;
}

/** Id DOM stabil sebuah sel data dari indeks ARIA absolutnya. */
export function pivotCellDomId(
  instanceId: number,
  ariaRowIndex: number,
  ariaColIndex: number,
): string {
  return `sui-pivot-${instanceId}-cell-r${ariaRowIndex}-c${ariaColIndex}`;
}

/** `aria-rowindex` absolut sebuah sel data (header ikut dihitung). */
export function ariaRowIndexOf(
  geometry: PivotGridNavigationGeometry,
  cell: PivotActiveCell,
): number {
  return geometry.columnLevels + cell.row + 1;
}

/** `aria-colindex` absolut sebuah sel data (header ikut dihitung). */
export function ariaColIndexOf(
  geometry: PivotGridNavigationGeometry,
  cell: PivotActiveCell,
): number {
  return geometry.rowLevels + cell.column + 1;
}

/**
 * Pengumuman posisi sel aktif. Angka yang disebut sama dengan yang dibaca
 * pembaca layar dari `aria-rowindex`/`aria-rowcount` (indeks absolut), jadi
 * "baris pertama" bukan baris data sekaligus header.
 */
export function activeCellMessage(
  geometry: PivotGridNavigationGeometry,
  cell: PivotActiveCell,
): string {
  const row = ariaRowIndexOf(geometry, cell);
  const column = ariaColIndexOf(geometry, cell);
  return (
    `Baris ${row} dari ${geometry.columnLevels + geometry.rowCount}, ` +
    `kolom ${column} dari ${geometry.rowLevels + geometry.columnCount}.`
  );
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Jepit sel aktif ke batas grid; grid kosong tidak punya sel aktif. */
export function clampActiveCell(
  cell: PivotActiveCell | null,
  geometry: PivotGridNavigationGeometry,
): PivotActiveCell | null {
  if (cell === null || geometry.rowCount === 0 || geometry.columnCount === 0) {
    return null;
  }
  return {
    row: clamp(cell.row, 0, geometry.rowCount - 1),
    column: clamp(cell.column, 0, geometry.columnCount - 1),
  };
}

function hasColumnMetrics(geometry: PivotGridNavigationGeometry): boolean {
  return (
    geometry.columnWidths !== undefined || geometry.columnWidth !== undefined
  );
}

function columnWidthAt(
  geometry: PivotGridNavigationGeometry,
  index: number,
): number {
  const widths = geometry.columnWidths;
  if (widths !== undefined) return widths[index] ?? 0;
  return geometry.columnWidth ?? 0;
}

/** Offset awal kolom `index` dari awal konten (px). */
function columnStartAt(
  geometry: PivotGridNavigationGeometry,
  index: number,
): number {
  const widths = geometry.columnWidths;
  if (widths === undefined) return index * (geometry.columnWidth ?? 0);
  let start = 0;
  for (let column = 0; column < index; column += 1) {
    start += widths[column] ?? 0;
  }
  return start;
}

/** Kolom pertama yang tepi kanannya melewati area terlihat (di kanan header). */
function firstVisibleColumn(geometry: PivotGridNavigationGeometry): number {
  if (!hasColumnMetrics(geometry)) return 0;
  const last = Math.max(0, geometry.columnCount - 1);
  const target = geometry.scrollLeft;
  const uniform = geometry.columnWidth;
  if (
    geometry.columnWidths === undefined &&
    uniform !== undefined &&
    uniform > 0
  ) {
    return clamp(Math.floor(target / uniform), 0, last);
  }
  let end = 0;
  for (let column = 0; column < geometry.columnCount; column += 1) {
    end += columnWidthAt(geometry, column);
    if (end > target) return column;
  }
  return last;
}

/**
 * Sel pertama yang benar-benar terlihat (di bawah band header kolom dan di
 * kanan band header baris). Dipakai saat fokus masuk pertama kali: pengguna
 * melihat sel itu, jadi titik awal navigasi tidak melompat ke luar layar.
 */
export function firstVisibleCell(
  geometry: PivotGridNavigationGeometry,
): PivotActiveCell | null {
  if (geometry.rowCount === 0 || geometry.columnCount === 0) return null;
  // Baris pertama yang belum tertutup band header: tepi atas baris berada di
  // bawah header ketika `row * rowHeight >= scrollTop`.
  const row =
    geometry.viewportHeight > 0
      ? clamp(
          Math.ceil(geometry.scrollTop / geometry.rowHeight),
          0,
          geometry.rowCount - 1,
        )
      : 0;
  return { row, column: firstVisibleColumn(geometry) };
}

/**
 * Jumlah baris satu viewport body. Sama dengan tinggi body efektif
 * (`viewportHeight - headerHeight`, minimal satu baris seperti windowing) dibagi
 * tinggi baris; minimal 1 supaya PageUp/PageDown selalu bergerak.
 */
export function pageRowCount(geometry: PivotGridNavigationGeometry): number {
  if (geometry.viewportHeight <= 0) return 1;
  const bodyHeight = Math.max(
    1,
    geometry.viewportHeight - geometry.headerHeight,
  );
  return Math.max(1, Math.floor(bodyHeight / geometry.rowHeight));
}

function verticalScrollTarget(
  geometry: PivotGridNavigationGeometry,
  row: number,
): number {
  const current = geometry.scrollTop;
  const bodyHeight = geometry.viewportHeight - geometry.headerHeight;
  if (geometry.viewportHeight <= 0 || bodyHeight <= 0) return current;
  const margin = geometry.rowHeight;
  const top = row * geometry.rowHeight;
  const bottom = top + geometry.rowHeight;
  let next = current;
  if (top < current + margin) {
    next = top - margin;
  } else if (bottom > current + bodyHeight - margin) {
    next = bottom + margin - bodyHeight;
  }
  // Ruang scroll konten = tinggi data + band header sticky (lihat
  // `pivot-grid-scroll.ts`), jadi batas atas memakai tinggi body efektif.
  const max = Math.max(0, geometry.rowCount * geometry.rowHeight - bodyHeight);
  return clamp(next, 0, max);
}

function horizontalScrollTarget(
  geometry: PivotGridNavigationGeometry,
  column: number,
): number {
  const current = geometry.scrollLeft;
  // Area data yang terlihat = scrollport dikurangi band header baris sticky.
  const bodyWidth = geometry.viewportWidth - geometry.rowHeaderWidth;
  if (bodyWidth <= 0 || !hasColumnMetrics(geometry)) return current;
  const start = columnStartAt(geometry, column);
  const width = columnWidthAt(geometry, column);
  const margin = Math.max(1, width);
  let next = current;
  if (start < current + margin) {
    next = start - margin;
  } else if (start + width > current + bodyWidth - margin) {
    next = start + width + margin - bodyWidth;
  }
  const max = Math.max(0, geometry.totalWidth - bodyWidth);
  return clamp(next, 0, max);
}

/**
 * Posisi scroll minimum agar `cell` terlihat penuh dengan margin satu
 * baris/kolom. Posisi saat ini dipakai bila sel sudah terlihat, sehingga
 * navigasi di tengah viewport tidak menggeser apa pun.
 */
export function resolveScrollTarget(
  geometry: PivotGridNavigationGeometry,
  cell: PivotActiveCell,
): PivotScrollTarget {
  return {
    top: verticalScrollTarget(geometry, cell.row),
    left: horizontalScrollTarget(geometry, cell.column),
  };
}

/**
 * Target scroll agar sel aktif terlihat; `null` bila scrollport sudah berada
 * di posisi itu (dihindari agar tidak memicu render tambahan).
 */
export function resolveVisibleScrollTarget(
  geometry: PivotGridNavigationGeometry,
  cell: PivotActiveCell,
  scroller: HTMLElement,
): PivotScrollTarget | null {
  const target = resolveScrollTarget(geometry, cell);
  if (
    target.top === scroller.scrollTop &&
    target.left === scroller.scrollLeft
  ) {
    return null;
  }
  return target;
}

/**
 * Jaga sel aktif terlihat: geser scroll lewat `commit` hanya bila target benar-
 * benar berbeda dari posisi scrollport saat ini.
 */
export function keepActiveCellVisible(
  geometry: PivotGridNavigationGeometry | null,
  cell: PivotActiveCell | null,
  scroller: HTMLElement,
  commit: (cell: PivotActiveCell, scroll: PivotScrollTarget) => void,
): void {
  if (cell === null || geometry === null) return;
  const target = resolveVisibleScrollTarget(geometry, cell, scroller);
  if (target !== null) commit(cell, target);
}

/** Tombol yang ditangani renderer (Enter/Space = toggle ekspansi PV-011). */
export function isNavigationKey(key: string): boolean {
  switch (key) {
    case 'ArrowUp':
    case 'ArrowDown':
    case 'ArrowLeft':
    case 'ArrowRight':
    case 'Home':
    case 'End':
    case 'PageUp':
    case 'PageDown':
      return true;
    default:
      return false;
  }
}

/** Tombol toggle ekspansi: Enter dan Space. */
export function isToggleKey(key: string): boolean {
  return key === 'Enter' || key === ' ';
}

/**
 * Sel tujuan satu tekan tombol. Selalu dijepit ke `[0, count - 1]` per poros,
 * tanpa membungkus. Ctrl/Cmd mengubah Home/End menjadi tepi seluruh grid.
 */
export function resolveNextCell(
  current: PivotActiveCell,
  event: {
    readonly key: string;
    readonly ctrlKey: boolean;
    readonly metaKey: boolean;
  },
  geometry: PivotGridNavigationGeometry,
): PivotActiveCell {
  const lastRow = geometry.rowCount - 1;
  const lastColumn = geometry.columnCount - 1;
  const gridEdge = event.ctrlKey || event.metaKey;
  switch (event.key) {
    case 'ArrowUp':
      return { row: Math.max(0, current.row - 1), column: current.column };
    case 'ArrowDown':
      return {
        row: Math.min(lastRow, current.row + 1),
        column: current.column,
      };
    case 'ArrowLeft':
      return {
        row: current.row,
        column: Math.max(0, current.column - 1),
      };
    case 'ArrowRight':
      return {
        row: current.row,
        column: Math.min(lastColumn, current.column + 1),
      };
    case 'PageUp':
      return {
        row: Math.max(0, current.row - pageRowCount(geometry)),
        column: current.column,
      };
    case 'PageDown':
      return {
        row: Math.min(lastRow, current.row + pageRowCount(geometry)),
        column: current.column,
      };
    case 'Home':
      return gridEdge ? { row: 0, column: 0 } : { row: current.row, column: 0 };
    case 'End':
      return gridEdge
        ? { row: lastRow, column: lastColumn }
        : { row: current.row, column: lastColumn };
    default:
      return current;
  }
}

/** Elemen bantuan + live region yang dibuang lagi oleh `destroy()`. */
export interface PivotGridA11y {
  /** Id elemen instruksi untuk `aria-describedby` root. */
  readonly describedBy: string;
  /** Elemen live region `role="status"`; posisi sel atau hasil toggle UI. */
  readonly live: HTMLElement;
  announce(message: string): void;
  dispose(): void;
}

/**
 * Pasang instruksi keyboard + live region sebagai saudara root di container.
 * Root grid hanya boleh berisi row/rowgroup, jadi elemen bantuan tidak boleh
 * menjadi anaknya; keduanya tetap berada di container yang sama agar
 * `aria-describedby` menunjuk elemen yang hidup selama grid ada.
 */
export function createPivotGridA11y(
  container: HTMLElement,
  instanceId: number,
): PivotGridA11y {
  const wrapper = createElement('div', { className: 'sui-pivot__a11y' });
  setAttributes(wrapper, { 'data-pivot-part': 'a11y' });
  setStyles(wrapper, VISUALLY_HIDDEN);
  const describedBy = `sui-pivot-${instanceId}-help`;
  const help = createElement('p', {
    className: 'sui-pivot__help',
    text: KEYBOARD_HELP_TEXT,
  });
  setAttributes(help, { id: describedBy });
  const live = createElement('div', { className: 'sui-pivot__live' });
  setAttributes(live, {
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true',
  });
  wrapper.append(help, live);
  container.append(wrapper);
  return {
    describedBy,
    live,
    announce: (message) => {
      live.textContent = message;
    },
    dispose: () => {
      wrapper.remove();
    },
  };
}

export interface PivotGridKeyboardOptions {
  /** Root grid: satu-satunya tab stop dan target listener. */
  readonly element: HTMLElement;
  /** Geometri render terakhir; `null` sebelum render pertama. */
  readonly getGeometry: () => PivotGridNavigationGeometry | null;
  /** Sel aktif saat ini; `null` sebelum navigasi/fokus pertama. */
  readonly getActive: () => PivotActiveCell | null;
  /** Terapkan sel aktif + posisi scroll, lalu render ulang. */
  readonly commit: (cell: PivotActiveCell, scroll: PivotScrollTarget) => void;
  /**
   * Toggle grup baris/kolom dari sel aktif. `false` berarti grup tidak
   * expandable (no-op) sehingga handler tidak boleh `preventDefault`.
   */
  readonly toggle: (cell: PivotActiveCell, axis: 'row' | 'column') => boolean;
  /** Umumkan posisi sel aktif pada live region. */
  readonly announce: (message: string) => void;
}

export interface PivotGridKeyboard {
  dispose(): void;
}

/**
 * Kontroler keyboard: memasang `keydown` + `focus` pada root grid. `focus`
 * pertama memilih sel terlihat pertama (tanpa mengumumkan apa pun); tombol
 * navigasi memindahkan sel aktif, menggulir bila perlu, lalu mengumumkan posisi
 * barunya. Tombol di luar peta dan grid kosong diabaikan tanpa
 * `preventDefault`, sehingga perilaku bawaan browser tidak berubah.
 */
export function createPivotGridKeyboard(
  options: PivotGridKeyboardOptions,
): PivotGridKeyboard {
  const { element } = options;

  const onFocus = (): void => {
    const geometry = options.getGeometry();
    if (geometry === null || options.getActive() !== null) return;
    const first = firstVisibleCell(geometry);
    if (first === null) return;
    options.commit(first, {
      top: geometry.scrollTop,
      left: geometry.scrollLeft,
    });
  };

  /** Toggle ekspansi (PV-011); `false` = no-op, jangan cegah default. */
  const handleToggleKey = (event: KeyboardEvent): boolean => {
    const current = options.getActive();
    if (current === null) return false;
    // Ctrl/Cmd+Enter mengarah ke grup kolom; Enter/Space ke grup baris.
    const axis =
      event.key === 'Enter' && (event.ctrlKey || event.metaKey)
        ? 'column'
        : 'row';
    return options.toggle(current, axis);
  };

  /** Seluruh peta navigasi lama (panah/Home/End/PageUp/PageDown). */
  const handleNavigationKey = (event: KeyboardEvent): void => {
    const geometry = options.getGeometry();
    if (geometry === null) return;
    if (geometry.rowCount === 0 || geometry.columnCount === 0) return;
    event.preventDefault();
    const current = options.getActive();
    if (current === null) {
      // Fokus masuk lewat keyboard tanpa event `focus` (mis. fokus sudah di
      // root): tombol pertama hanya mengaktifkan sel terlihat pertama.
      const first = firstVisibleCell(geometry);
      if (first === null) return;
      options.commit(first, {
        top: geometry.scrollTop,
        left: geometry.scrollLeft,
      });
      return;
    }
    const next = resolveNextCell(current, event, geometry);
    if (next.row === current.row && next.column === current.column) return;
    options.commit(next, resolveScrollTarget(geometry, next));
    options.announce(activeCellMessage(geometry, next));
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey) return;
    if (isToggleKey(event.key)) {
      if (handleToggleKey(event)) event.preventDefault();
      return;
    }
    if (isNavigationKey(event.key)) handleNavigationKey(event);
  };

  element.addEventListener('keydown', onKeyDown);
  element.addEventListener('focus', onFocus);

  return {
    dispose: () => {
      element.removeEventListener('keydown', onKeyDown);
      element.removeEventListener('focus', onFocus);
    },
  };
}

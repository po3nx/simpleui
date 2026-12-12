import { createElement } from '@simpleuijs/core';

import type { PivotCube } from '../data/cube.js';
import type { PivotLayout, PivotLayoutOptions } from '../model/layout.js';

import {
  renderGrid,
  type PivotGridRenderResult,
  type PivotRenderContext,
} from './pivot-grid-render.js';
import {
  createPivotGridA11y,
  createPivotGridKeyboard,
  nextPivotGridInstanceId,
  type PivotActiveCell,
  type PivotGridA11y,
  type PivotGridKeyboard,
  type PivotGridNavigationGeometry,
  type PivotScrollTarget,
} from './pivot-grid-keyboard.js';
import {
  applyScrollportMode,
  createScrollSync,
  resolveScrollMode,
  type PivotScrollMode,
  type PivotScrollPosition,
  type PivotScrollSync,
} from './pivot-grid-scroll.js';

/**
 * Renderer PivotGrid (PV-010 bagian 2a + 2b + 3a + 3b) — modul internal.
 *
 * Membangun DOM dari `PivotLayout` + `PivotCube` dengan windowing baris/kolom
 * dan sinkronisasi scroll native:
 * - root `role="grid"` dengan `aria-rowcount`/`aria-colcount` yang selalu
 *   menghitung SELURUH baris/kolom (termasuk header),
 * - corner, header kolom bertingkat, header baris bertingkat, dan sel data
 *   hanya untuk entri di dalam window,
 * - semua teks lewat `textContent` (tidak pernah `innerHTML`).
 *
 * Sumber kebenaran window:
 * - Body memakai `computePivotWindow` (PV-009 bagian 1); header memakai
 *   `computePivotHeaderWindow` (PV-009 bagian 2) sehingga span yang
 *   menyeberang tepi window diklip, bukan dipotong asal.
 *
 * Sinkronisasi scroll (bagian 2b, diperluas 3a):
 * - Renderer mendukung dua mode scroll. Mode `managed` (default bila container
 *   pemanggil tidak punya overflow sendiri): root grid menjadi scrollport
 *   dengan `overflow: auto` dan ukuran dari opsi `height`/`width` (atau CSS
 *   variable `--sui-pivot-height`/`--sui-pivot-width` milik tema), sehingga
 *   pemanggil tidak wajib menyetel `overflow` sendiri. Mode `container`
 *   (kompatibilitas 2b): bila container sudah punya `overflow: auto/scroll`,
 *   container itulah elemen scroll dan renderer tidak menambah scroller kedua
 *   (tidak ada scrollbar dobel). Opsi `managedScroll` memaksa salah satu mode
 *   bila deteksi otomatis tidak diinginkan.
 * - Listener `scroll` dipasang sekali pada container, pasif, dan hanya aktif
 *   bila minimal satu poros memakai window. Event digabung satu render per
 *   frame (`requestAnimationFrame` lewat scheduler core); callback membaca
 *   posisi terbaru saat frame berjalan.
 * - `destroy()` melepas listener, membatalkan frame tertunda, lalu membuang
 *   elemen. `update()` tidak menggandakan listener (`attach()` idempoten).
 * - Container yang belum terukur (viewport 0) dirender penuh TANPA listener,
 *   sehingga tidak pernah muncul window kosong.
 * - Opsi `scrollTop`/`scrollLeft` tetap berlaku sebagai posisi programatik
 *   untuk menghitung window (dipakai tes dan adaptor nanti); listener hanya
 *   memperbarui opsi itu saat container benar-benar digulir.
 *
 * Navigasi keyboard + fokus (bagian 3b, rincian di `pivot-grid-keyboard.ts`):
 * - Root grid adalah SATU-SATUNYA tab stop (`tabindex="0"`) dan fokus DOM tidak
 *   pernah berpindah ke sel; sel aktif ditunjuk `aria-activedescendant` ke id
 *   stabil `sui-pivot-{instance}-cell-r{baris}-c{kolom}` (indeks ARIA absolut).
 *   Model ini dipilih karena window membangun ulang DOM setiap render: roving
 *   `tabindex` pada sel bisa hilang bersama selnya.
 * - `keydown` di root: panah satu sel, Home/End tepi baris, Ctrl/Cmd+Home/End
 *   tepi grid, PageUp/PageDown satu viewport baris; semuanya dijepit di tepi
 *   grid tanpa membungkus. Enter/Space tidak ditangani (milik PV-011).
 * - Sel aktif dijaga terlihat: bila berada di luar area pandang, renderer
 *   menggeser elemen scroll aktif (root mode `managed`, container mode 2b)
 *   seperlunya plus margin, lalu membangun ulang window pada posisi itu.
 * - Live region `role="status"` hanya diumumkan saat navigasi keyboard;
 *   scroll biasa tidak mengubahnya.
 *
 * Aturan degradasi WAJIB (kompatibilitas bagian 1):
 * - Ukuran viewport diambil dari opsi `viewportHeight`/`viewportWidth`; bila
 *   tidak diberikan, dari `container.clientHeight`/`clientWidth` saat render.
 * - Bila ukuran itu 0 (container belum terukur, mis. belum masuk DOM), poros
 *   tersebut TIDAK di-window dan renderer merender SEMUA baris/kolom persis
 *   seperti bagian 1. Window kosong bukan perilaku yang diinginkan di sini.
 * - Windowing kolom juga butuh metrik lebar (`columnWidth` atau
 *   `columnWidths`). Tanpa metrik itu, seluruh kolom dirender dan hanya poros
 *   baris yang mungkin di-window.
 * - `update()` mengukur ulang container. Container yang awalnya belum terukur
 *   dapat mulai memakai window setelah container punya ukuran; container yang
 *   tingginya mengikuti isi akan menampilkan hampir semua baris karena
 *   ukurannya sendiri mendekati tinggi konten.
 *
 * Konvensi ARIA ABSOLUT:
 * - `aria-rowcount`/`aria-colcount` tidak pernah mengecil mengikuti window.
 * - `aria-rowindex`/`aria-colindex` memakai indeks absolut terhadap grid penuh
 *   (header ikut dihitung), bukan indeks relatif window.
 * - `aria-colspan`/`aria-rowspan` pada header memakai span hasil klip pada
 *   sumbu entri window; sumbu level header tidak diubah.
 *
 * Posisi visual:
 * - `rowOffset - scrollTop` dan `columnOffset - scrollLeft` adalah posisi
 *   layar entri pertama window. Renderer memindahkan konten dengan `transform`
 *   tanpa menyentuh indeks ARIA, lalu mengekspos offset/total sebagai CSS
 *   variable (`--sui-pivot-row-offset`, dan seterusnya) untuk styling di PR
 *   berikutnya. Row header tidak ikut bergeser horizontal; header kolom dan
 *   sel data bergeser horizontal tanpa menggeser row header.
 * - Bagian 2b mempertahankan transform itu di dalam layer yang dipin terhadap
 *   scrollport (lihat `pivot-grid-scroll.ts`) sehingga scrollbar native
 *   tersedia tanpa pergeseran ganda.
 *
 * Kontrak lain:
 * - `layout` opsional; bila tidak diberikan, layout dihitung dari `cube` +
 *   `layoutOptions`. Layout dan cube tidak dimutasi.
 * - Posisi `null` pada matriks header berarti "ditutupi span sel lain" dan
 *   tidak dirender sebagai sel kosong.
 * - Sel data tanpa sel cube (sparse) atau bernilai `null` dirender sebagai
 *   teks kosong, bukan `0` dan bukan teks "null".
 * - `update()` membangun ulang isi root secara idempoten pada elemen yang
 *   sama; listener scroll tidak digandakan.
 * - `destroy()` aman dipanggil berulang dan membuat `update()` berikutnya
 *   tidak berefek.
 *
 * Modul ini belum diekspor dari `src/index.ts` sampai renderer lengkap.
 */

export interface PivotGridViewOptions<T = unknown> {
  /** Elemen scroll sekaligus tempat root grid dipasang. */
  readonly container: HTMLElement;
  /** Cube yang dibaca lewat `getCell`; tidak dimutasi. */
  readonly cube: PivotCube<T>;
  /** Layout siap pakai; default dihitung dari `cube` + `layoutOptions`. */
  readonly layout?: PivotLayout | undefined;
  /** Opsi layout saat `layout` tidak diberikan. */
  readonly layoutOptions?: PivotLayoutOptions | undefined;
  /** Id measure yang ditampilkan; default measure pertama cube. */
  readonly measure?: string | undefined;
  /** Label aksesibel root grid; default `'Pivot grid'`. */
  readonly label?: string | undefined;
  /** Teks sel header grand total; default `'Grand total'`. */
  readonly grandTotalLabel?: string | undefined;
  /** Lebar total band header baris (px), diteruskan sebagai CSS variable. */
  readonly rowHeaderWidth?: number | undefined;
  /** Tinggi total band header kolom (px), diteruskan sebagai CSS variable. */
  readonly columnHeaderHeight?: number | undefined;
  /** Tinggi konstan setiap baris data (px); default 32. */
  readonly rowHeight?: number | undefined;
  /** Lebar konstan setiap kolom data (px); alternatif `columnWidths`. */
  readonly columnWidth?: number | undefined;
  /**
   * Lebar per kolom data (px), panjangnya wajib `layout.columns.length`.
   * Alternatif `columnWidth`; tidak boleh diberikan bersamaan.
   */
  readonly columnWidths?: readonly number[] | undefined;
  /** Tinggi viewport baris (px); default ukuran container, 0 = render semua. */
  readonly viewportHeight?: number | undefined;
  /** Lebar viewport kolom (px); default ukuran container, 0 = render semua. */
  readonly viewportWidth?: number | undefined;
  /**
   * Tinggi scrollport milik renderer (px), hanya mode `managed`. Bila tidak
   * diberikan, stylesheet memakai `--sui-pivot-height` (default `auto`).
   */
  readonly height?: number | undefined;
  /**
   * Lebar scrollport milik renderer (px), hanya mode `managed`. Bila tidak
   * diberikan, stylesheet memakai `--sui-pivot-width` (default `auto`).
   */
  readonly width?: number | undefined;
  /**
   * Paksa mode scroll: `true` = renderer membuat scrollport sendiri, `false` =
   * container pemanggil yang menggulir. Default (tidak diisi) mendeteksi
   * container yang sudah punya `overflow: auto/scroll`.
   */
  readonly managedScroll?: boolean | undefined;
  /** Baris overscan di luar viewport; default 2. */
  readonly overscanRows?: number | undefined;
  /** Kolom overscan di luar viewport; default 2. */
  readonly overscanColumns?: number | undefined;
  /**
   * Posisi scroll vertikal yang dipakai menghitung window; default 0.
   * Diperbarui listener scroll dari `container.scrollTop` saat container
   * benar-benar digulir.
   */
  readonly scrollTop?: number | undefined;
  /**
   * Posisi scroll horizontal yang dipakai menghitung window; default 0.
   * Diperbarui listener scroll dari `container.scrollLeft` saat container
   * benar-benar digulir.
   */
  readonly scrollLeft?: number | undefined;
  /** Tinggi satu baris header kolom (px); default 24. */
  readonly headerRowHeight?: number | undefined;
  /** Lebar satu kolom header baris (px); default 120. */
  readonly headerColumnWidth?: number | undefined;
}

/** Opsi `update()`: seluruh opsi awal kecuali `container`. */
export type PivotGridViewUpdateOptions<T = unknown> = Partial<
  Omit<PivotGridViewOptions<T>, 'container'>
>;

export interface PivotGridView<T = unknown> {
  /** Root `role="grid"`; elemen yang sama dipakai ulang oleh `update()`. */
  readonly element: HTMLElement;
  update(options?: PivotGridViewUpdateOptions<T>): void;
  destroy(): void;
}

function mergeField<T>(
  next: T | undefined,
  current: T | undefined,
): T | undefined {
  return next === undefined ? current : next;
}

function mergeLayout<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T>,
): PivotLayout | undefined {
  if (next.layout !== undefined) return next.layout;
  // Cube baru tanpa layout baru membuang layout lama.
  if (next.cube !== undefined) return undefined;
  return current.layout;
}

/**
 * Gabungkan opsi `update()`. Mengganti `cube` tanpa `layout` baru membuang
 * layout lama supaya tidak ada layout basi yang dipasangkan dengan cube baru.
 * Metrik lebar juga diganti sebagai satu kelompok agar `columnWidth` dan
 * `columnWidths` lama tidak bercampur dengan yang baru.
 */
function mergeOptions<T>(
  current: PivotGridViewOptions<T>,
  next: PivotGridViewUpdateOptions<T> | undefined,
): PivotGridViewOptions<T> {
  if (next === undefined) return current;
  const widthSource =
    next.columnWidth !== undefined || next.columnWidths !== undefined;
  return {
    container: current.container,
    cube: next.cube ?? current.cube,
    layout: mergeLayout(current, next),
    layoutOptions: mergeField(next.layoutOptions, current.layoutOptions),
    measure: mergeField(next.measure, current.measure),
    label: mergeField(next.label, current.label),
    grandTotalLabel: mergeField(next.grandTotalLabel, current.grandTotalLabel),
    rowHeaderWidth: mergeField(next.rowHeaderWidth, current.rowHeaderWidth),
    columnHeaderHeight: mergeField(
      next.columnHeaderHeight,
      current.columnHeaderHeight,
    ),
    rowHeight: mergeField(next.rowHeight, current.rowHeight),
    // Satu kelompok metrik: sumber baru menggantikan keduanya, termasuk saat
    // salah satu bernilai `undefined`.
    columnWidth: widthSource ? next.columnWidth : current.columnWidth,
    columnWidths: widthSource ? next.columnWidths : current.columnWidths,
    viewportHeight: mergeField(next.viewportHeight, current.viewportHeight),
    viewportWidth: mergeField(next.viewportWidth, current.viewportWidth),
    height: mergeField(next.height, current.height),
    width: mergeField(next.width, current.width),
    managedScroll: mergeField(next.managedScroll, current.managedScroll),
    overscanRows: mergeField(next.overscanRows, current.overscanRows),
    overscanColumns: mergeField(next.overscanColumns, current.overscanColumns),
    scrollTop: mergeField(next.scrollTop, current.scrollTop),
    scrollLeft: mergeField(next.scrollLeft, current.scrollLeft),
    headerRowHeight: mergeField(next.headerRowHeight, current.headerRowHeight),
    headerColumnWidth: mergeField(
      next.headerColumnWidth,
      current.headerColumnWidth,
    ),
  };
}

class PivotGridViewImpl<T> implements PivotGridView<T> {
  readonly element: HTMLElement;
  readonly #instanceId: number;
  readonly #a11y: PivotGridA11y;
  readonly #keyboard: PivotGridKeyboard;
  #scroll: PivotScrollSync | null = null;
  #scrollTarget: HTMLElement | null = null;
  #mode: PivotScrollMode;
  #options: PivotGridViewOptions<T>;
  #destroyed = false;
  #rowWindowed = false;
  #columnWindowed = false;
  /** Sel aktif (indeks data absolut); `null` sampai fokus/navigasi pertama. */
  #active: PivotActiveCell | null = null;
  /** Geometri navigasi dari render terakhir. */
  #navigation: PivotGridNavigationGeometry | null = null;

  constructor(options: PivotGridViewOptions<T>) {
    this.#options = options;
    this.#instanceId = nextPivotGridInstanceId();
    this.element = createElement('div', { className: 'sui-pivot__grid' });
    this.#mode = resolveScrollMode(options.container, options.managedScroll);
    // Root dipasang sebelum render agar ukuran scrollport (bila sudah ada)
    // terukur pada render pertama; container tanpa ukuran tetap jatuh ke
    // degradasi render-penuh.
    options.container.append(this.element);
    // Bantuan + live region adalah saudara root (anak grid hanya row/rowgroup)
    // dan hidup selama grid; `destroy()` membuangnya lagi.
    this.#a11y = createPivotGridA11y(options.container, this.#instanceId);
    this.#keyboard = createPivotGridKeyboard({
      element: this.element,
      getGeometry: () => this.#navigation,
      getActive: () => this.#active,
      commit: (cell, scroll) => this.#commit(cell, scroll),
      announce: (message) => this.#a11y.announce(message),
    });
    this.#render();
  }

  update(options?: PivotGridViewUpdateOptions<T>): void {
    if (this.#destroyed) return;
    this.#options = mergeOptions(this.#options, options);
    // Opsi `managedScroll` boleh berubah saat update; ganti target listener
    // dan buang sinkronisasi lama supaya tidak ada listener menggantung.
    const mode = resolveScrollMode(
      this.#options.container,
      this.#options.managedScroll,
    );
    if (mode !== this.#mode) {
      this.#mode = mode;
      this.#disposeScroll();
    }
    this.#render();
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#keyboard.dispose();
    this.#a11y.dispose();
    this.#navigation = null;
    this.#active = null;
    this.#disposeScroll();
    this.element.replaceChildren();
    this.element.remove();
  }

  /** Elemen scroll aktif: root pada mode `managed`, container pada 2b. */
  #scrollElement(): HTMLElement {
    return this.#mode === 'managed' ? this.element : this.#options.container;
  }

  #disposeScroll(): void {
    this.#scroll?.dispose();
    this.#scroll = null;
    this.#scrollTarget = null;
  }

  /** Sinkronisasi scroll untuk target aktif; dibuat ulang bila target ganti. */
  #ensureScrollSync(): PivotScrollSync {
    const target = this.#scrollElement();
    if (this.#scroll !== null && this.#scrollTarget === target) {
      return this.#scroll;
    }
    this.#disposeScroll();
    this.#scrollTarget = target;
    this.#scroll = createScrollSync({
      container: target,
      onScroll: (position) => this.#applyScroll(position),
    });
    return this.#scroll;
  }

  /**
   * Terapkan posisi scroll native ke window. Poros yang tidak di-window tidak
   * boleh ikut diperbarui: isinya dirender penuh dan digulir native, jadi
   * menyalin scrollTop/scrollLeft ke opsi akan menambah pergeseran transform.
   */
  #applyScroll(position: PivotScrollPosition): void {
    if (this.#destroyed) return;
    const currentTop = this.#options.scrollTop ?? 0;
    const currentLeft = this.#options.scrollLeft ?? 0;
    const top = this.#rowWindowed ? position.top : currentTop;
    const left = this.#columnWindowed ? position.left : currentLeft;
    if (top === currentTop && left === currentLeft) return;
    this.#options = { ...this.#options, scrollTop: top, scrollLeft: left };
    this.#render();
  }

  #render(): void {
    // Mode + ukuran scrollport dipasang SEBELUM render supaya pengukuran
    // pertama (mis. `height` eksplisit) sudah menjadi ukuran scrollport dan
    // window tidak jatuh ke degradasi hanya karena urutan pengukuran.
    applyScrollportMode(this.element, this.#mode, {
      height: this.#options.height,
      width: this.#options.width,
    });
    const context: PivotRenderContext = {
      scrollElement: this.#scrollElement(),
      managedScroll: this.#mode === 'managed',
      instanceId: this.#instanceId,
      activeCell: this.#active,
      describedBy: this.#a11y.describedBy,
    };
    const result: PivotGridRenderResult = renderGrid(
      this.element,
      this.#options,
      context,
    );
    this.#rowWindowed = result.rowWindowed;
    this.#columnWindowed = result.columnWindowed;
    this.#navigation = result.navigation;
    // Render menjepit sel aktif ke batas grid baru (layout bisa menyusut lewat
    // `update()`), jadi simpan nilai efektifnya.
    this.#active = result.activeCell;
    if (this.#rowWindowed || this.#columnWindowed) {
      this.#ensureScrollSync().attach();
    } else {
      this.#scroll?.detach();
    }
  }

  /**
   * Terapkan sel aktif + target scroll dari navigasi keyboard, lalu render.
   *
   * Posisi scroll dibaca kembali dari elemen scroll aktif karena browser yang
   * menjepit ke batas konten sebenarnya (mis. scrollbar memakan ruang);
   * opsi `scrollTop`/`scrollLeft` disimpan dari nilai nyata itu agar window
   * berikutnya konsisten. Event `scroll` yang menyusul membaca posisi yang sama
   * sehingga tidak memicu render tambahan.
   */
  #commit(cell: PivotActiveCell, scroll: PivotScrollTarget): void {
    if (this.#destroyed) return;
    const scroller = this.#scrollElement();
    scroller.scrollTop = scroll.top;
    scroller.scrollLeft = scroll.left;
    this.#active = cell;
    this.#options = {
      ...this.#options,
      scrollTop: scroller.scrollTop,
      scrollLeft: scroller.scrollLeft,
    };
    this.#render();
  }
}

/** Buat renderer PivotGrid dan pasang root grid ke `container`. */
export function createPivotGridView<T>(
  options: PivotGridViewOptions<T>,
): PivotGridView<T> {
  return new PivotGridViewImpl(options);
}

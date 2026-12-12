import {
  createElement,
  createScheduler,
  setAttributes,
  setStyle,
} from '@simpleuijs/core';
import type { Scheduler } from '@simpleuijs/core';

import { applySizeProperty } from './pivot-grid-attributes.js';
import type { ResolvedPivotWindow } from './pivot-window.js';

/**
 * Permukaan scroll renderer PivotGrid (PV-010 bagian 2b + 3a + 3b) — modul
 * internal.
 *
 * Sejak bagian 3a renderer dapat menjadi PENGELOLA scrollport (mode
 * `managed`): root grid sendiri diberi `overflow: auto` + ukuran dari opsi
 * `height`/`width`, sehingga pemanggil cukup menempelkan grid ke container
 * biasa. Kompatibilitas 2b dipertahankan (mode `container`): bila container
 * pemanggil sudah punya overflow sendiri (`auto`/`scroll`), renderer TIDAK
 * memasang scroller kedua di dalamnya sehingga tidak pernah ada scrollbar
 * ganda. Mode dipilih `resolveScrollMode` (deteksi otomatis atau opsi
 * `managedScroll`) dan diterapkan `applyScrollportMode`.
 *
 * Renderer hanya menambahkan dua elemen di dalam root grid:
 *
 * 1. `.sui-pivot__viewport` — layer tipis berisi band header/body. Layer ini
 *    `position: sticky` pada poros yang di-window dengan ukuran sama dengan
 *    scrollport, jadi konten visual tetap berada di pelat viewport sementara
 *    scroller menggulir. Transform window (2a) lalu tetap berlaku apa adanya
 *    (`rowOffset - scrollTop`, `columnOffset - scrollLeft`) sehingga posisi
 *    layar sebuah entri tetap `offset - scroll`, tanpa pergeseran ganda dari
 *    scroll native. `overflow-*: clip` pada sumbu yang di-window mencegah
 *    baris/kolom overscan memperbesar area scroll (umpan balik yang membuat
 *    scrollbar tumbuh setiap frame).
 * 2. `.sui-pivot__spacer` — elemen kosong berukuran sisa konten. Ukuran konten
 *    yang harus dapat dicapai scrollbar adalah tinggi data + tinggi band
 *    header kolom sticky (vertikal) dan lebar data + lebar band header baris
 *    sticky (horizontal): band header menempati tepi scrollport, sehingga area
 *    data yang terlihat lebih kecil dari scrollport. Tanpa tambahan itu baris
 *    terakhir/kolom terakhir tidak pernah dapat digulir penuh ke viewport
 *    (utang bagian 3a yang diperbaiki di 3b, karena navigasi keyboard wajib
 *    memperlihatkan sel aktif). Penyusunan ukuran ada di `contentSize` dan
 *    `spacerSize`; pada mode `container` root juga dikunci selebar konten,
 *    pada mode `managed` lebar itu milik spacer (root adalah scrollport).
 *
 * Sumbu yang TIDAK di-window tidak dipin dan tidak diberi clip: isinya
 * dirender penuh dan digulir native oleh scroller. Ini menjaga aturan
 * degradasi 2a: ukuran viewport 0 berarti render semua, bukan window kosong.
 *
 * Urutan z-index sticky (semua `position: sticky`):
 * - header kolom = 2, header baris = 2 (di atas sel data yang tidak
 *   diposisikan),
 * - corner = 3 sehingga selalu di atas band header kolom DAN header baris.
 *
 * Koalesensi render: `createScrollSync` memasang satu listener `scroll`
 * pasif pada elemen scroll aktif dan memakai scheduler core
 * (`requestAnimationFrame`) sehingga banyak event dalam satu frame
 * menghasilkan satu callback. Callback membaca posisi scroll terbaru saat
 * frame dijalankan, bukan saat event. `detach()`/`dispose()` melepas listener
 * dan membatalkan frame tertunda; `attach()` idempoten sehingga `update()`
 * tidak menggandakan listener.
 */

/** Kelas layer pelat viewport. */
export const SCROLL_LAYER_CLASS = 'sui-pivot__viewport';
/** Kelas spacer ukuran konten. */
export const SCROLL_SPACER_CLASS = 'sui-pivot__spacer';
/** Kelas root saat renderer menjadi pengelola scrollport (bagian 3a). */
export const SCROLLPORT_CLASS = 'sui-pivot__grid--scrollport';

/** Siapa yang mengatur `overflow` + ukuran area scroll. */
export type PivotScrollMode = 'managed' | 'container';

/** Overflow yang membuat container sendiri dapat digulir native. */
function isCallerScrollable(overflow: string): boolean {
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
}

/**
 * Deteksi container yang sudah menyediakan scroll sendiri (mis. `overflow:
 * auto` + tinggi terbatas dari pemanggil). Container seperti itu memakai mode
 * `container`: renderer tidak boleh menambah scroller kedua di dalamnya.
 */
export function hasCallerScrollport(container: HTMLElement): boolean {
  const style = getComputedStyle(container);
  return (
    isCallerScrollable(style.overflowY) || isCallerScrollable(style.overflowX)
  );
}

/**
 * Tentukan mode scroll. `managedScroll: true` memaksa renderer membuat
 * scrollport sendiri, `false` memaksa container pemanggil, dan `undefined`
 * memakai deteksi `hasCallerScrollport`.
 */
export function resolveScrollMode(
  container: HTMLElement,
  managedScroll?: boolean,
): PivotScrollMode {
  if (managedScroll === true) return 'managed';
  if (managedScroll === false) return 'container';
  return hasCallerScrollport(container) ? 'container' : 'managed';
}

/** Ukuran scrollport milik renderer; `undefined` = biarkan CSS/tema. */
export interface PivotScrollportSize {
  readonly height?: number | undefined;
  readonly width?: number | undefined;
}

/**
 * Pasang/lepas mode scroll pada root grid. Ukuran dari opsi `height`/`width`
 * dipasang inline supaya perilaku tidak bergantung pada stylesheet; tanpa opsi,
 * CSS memakai `--sui-pivot-height`/`--sui-pivot-width` sebagai alternatif.
 * Mode `container` membersihkan seluruh jejak scroller renderer sehingga
 * tidak ada scrollbar ganda.
 */
export function applyScrollportMode(
  element: HTMLElement,
  mode: PivotScrollMode,
  size: PivotScrollportSize = {},
): void {
  if (mode === 'container') {
    element.classList.remove(SCROLLPORT_CLASS);
    element.style.removeProperty('overflow');
    element.style.removeProperty('height');
    element.style.removeProperty('width');
    return;
  }
  element.classList.add(SCROLLPORT_CLASS);
  element.style.overflow = 'auto';
  if (size.height === undefined) element.style.removeProperty('height');
  else element.style.height = `${size.height}px`;
  if (size.width === undefined) element.style.removeProperty('width');
  else element.style.width = `${size.width}px`;
}

/** z-index band header kolom (sticky atas). */
export const STICKY_HEADER_Z_INDEX = 2;
/** z-index sel header baris (sticky kiri). */
export const STICKY_ROW_HEADER_Z_INDEX = 2;
/** z-index corner; wajib lebih tinggi dari kedua band di atas. */
export const STICKY_CORNER_Z_INDEX = 3;

const STICKY = 'sticky';

/** Opsi permukaan scroll; seluruh ukuran dalam px. */
export interface PivotScrollSurfaceOptions {
  readonly rowWindowed: boolean;
  readonly columnWindowed: boolean;
  /** `true` bila root grid sendiri adalah scrollport (mode `managed`). */
  readonly managedScroll: boolean;
  /** Tinggi viewport hasil resolusi; fallback bila scrollport belum terukur. */
  readonly viewportHeight: number;
  /** Lebar viewport hasil resolusi; fallback bila scrollport belum terukur. */
  readonly viewportWidth: number;
  /** `container.clientHeight` saat render. */
  readonly scrollportHeight: number;
  /** `container.clientWidth` saat render. */
  readonly scrollportWidth: number;
  /** Tinggi total konten (`layout.rows.length * rowHeight`). */
  readonly totalHeight: number;
  /** Lebar total kolom; hanya berarti saat poros kolom di-window. */
  readonly totalWidth: number;
  /** Tinggi band header kolom yang sticky menutupi tepi atas (px). */
  readonly headerHeight: number;
  /** Lebar band header baris yang sticky menutupi tepi kiri (px). */
  readonly rowHeaderWidth: number;
}

/** Layer + spacer yang dipasang renderer di dalam root grid. */
export interface PivotScrollSurface {
  readonly layer: HTMLElement;
  readonly spacer: HTMLElement;
}

/** Ukuran nyata scrollport, atau viewport hasil resolusi bila belum terukur. */
function layerSize(measured: number, fallback: number): number {
  return measured > 0 ? measured : fallback;
}

/**
 * Ukuran konten yang harus dapat dicapai scrollbar pada satu poros.
 *
 * Band header sticky menempati tepi scrollport, sehingga area data yang
 * terlihat lebih kecil dari scrollport dan konten yang dapat digulir harus
 * ditambah sebesar band itu: tanpa tambahan tersebut, baris terakhir/kolom
 * terakhir tidak pernah dapat digulir penuh ke dalam viewport.
 */
function contentSize(
  axis: 'row' | 'column',
  options: PivotScrollSurfaceOptions,
): number {
  return axis === 'row'
    ? options.headerHeight + options.totalHeight
    : options.rowHeaderWidth + options.totalWidth;
}

/**
 * Ukuran spacer (sisa konten di luar layer).
 *
 * Vertikal, layer dan spacer adalah blok yang bertumpuk sehingga tinggi konten
 * = tinggi layer + spacer: spacer = sisa tinggi konten. Horizontal keduanya
 * bertumpuk secara vertikal juga, jadi lebar konten = MAX(lebar layer, lebar
 * spacer): pada mode `managed` spacer harus memuat seluruh lebar konten,
 * sedangkan pada mode `container` root sudah dikunci selebar konten sehingga
 * spacer cukup sisa lebarnya (perilaku 3a).
 */
function spacerSize(
  axis: 'row' | 'column',
  windowed: boolean,
  options: PivotScrollSurfaceOptions,
  layer: number,
): number {
  if (!windowed) return 0;
  const content = contentSize(axis, options);
  if (axis === 'row' || !options.managedScroll) {
    return Math.max(0, content - layer);
  }
  return content;
}

function pixel(value: number): string {
  return `${value}px`;
}

/** Konteks memasang band ke permukaan scroll (atau langsung saat degradasi). */
export interface PivotScrollSurfaceContext {
  readonly resolved: ResolvedPivotWindow;
  readonly bands: readonly HTMLElement[];
  readonly managedScroll: boolean;
  /** Lebar band header baris sticky yang menutupi tepi kiri (px). */
  readonly rowHeaderWidth: number;
}

/**
 * Pasang band: langsung sebagai anak root saat degradasi (tanpa window), atau
 * lewat layer + spacer saat minimal satu poros di-window.
 *
 * Mode `managed`: root adalah scrollport, jadi lebarnya TIDAK boleh dikunci ke
 * lebar konten (kalau dikunci, tidak ada yang dapat digulir); lebar konten
 * dibuat layer + spacer. Mode `container`: root adalah konten di dalam scroller
 * pemanggil, sehingga lebarnya dikunci selebar konten (data + band header baris
 * yang sticky); tanpa itu kolom terakhir tidak dapat digulir penuh.
 */
export function applyScrollSurface(
  element: HTMLElement,
  context: PivotScrollSurfaceContext,
): void {
  const { resolved, bands, managedScroll, rowHeaderWidth } = context;
  const { rowWindowed, columnWindowed, window } = resolved;
  if (!managedScroll) {
    applySizeProperty(
      element,
      'width',
      columnWindowed ? rowHeaderWidth + window.totalWidth : undefined,
    );
  }
  if (!rowWindowed && !columnWindowed) {
    element.replaceChildren(...bands);
    return;
  }
  const surface = createScrollSurface({
    rowWindowed,
    columnWindowed,
    managedScroll,
    viewportHeight: resolved.viewportHeight,
    viewportWidth: resolved.viewportWidth,
    scrollportHeight: resolved.scrollportHeight,
    scrollportWidth: resolved.scrollportWidth,
    totalHeight: window.totalHeight,
    totalWidth: window.totalWidth,
    headerHeight: resolved.headerHeight,
    rowHeaderWidth,
  });
  surface.layer.append(...bands);
  element.replaceChildren(surface.layer, surface.spacer);
}

/**
 * Bangun layer pengunci viewport + spacer ukuran konten.
 *
 * Layer hanya dipin pada poros yang di-window. Ukuran layer per poros memakai
 * `container.client*` (bila sudah terukur) agar ruang geser sticky sama dengan
 * jangkauan scroll native; bila container belum terukur, ukuran viewport hasil
 * resolusi dipakai supaya layer tidak berukuran 0.
 */
export function createScrollSurface(
  options: PivotScrollSurfaceOptions,
): PivotScrollSurface {
  const layer = createElement('div', { className: SCROLL_LAYER_CLASS });
  setAttributes(layer, { role: 'presentation' });
  const layerHeight = options.rowWindowed
    ? layerSize(options.scrollportHeight, options.viewportHeight)
    : 0;
  const layerWidth = options.columnWindowed
    ? layerSize(options.scrollportWidth, options.viewportWidth)
    : 0;
  if (options.rowWindowed) {
    setStyle(layer, 'position', STICKY);
    setStyle(layer, 'top', '0px');
    setStyle(layer, 'height', pixel(layerHeight));
    setStyle(layer, 'overflow-y', 'clip');
  }
  if (options.columnWindowed) {
    setStyle(layer, 'position', STICKY);
    setStyle(layer, 'left', '0px');
    setStyle(layer, 'width', pixel(layerWidth));
    setStyle(layer, 'overflow-x', 'clip');
  }
  const spacer = createElement('div', { className: SCROLL_SPACER_CLASS });
  setAttributes(spacer, { role: 'presentation', 'aria-hidden': 'true' });
  setStyle(
    spacer,
    'height',
    pixel(spacerSize('row', options.rowWindowed, options, layerHeight)),
  );
  setStyle(
    spacer,
    'width',
    pixel(spacerSize('column', options.columnWindowed, options, layerWidth)),
  );
  return { layer, spacer };
}

/** Header kolom sticky di atas viewport. */
export function applyStickyColumnHeaderBand(band: HTMLElement): void {
  setStyle(band, 'position', STICKY);
  setStyle(band, 'top', '0px');
  setStyle(band, 'z-index', String(STICKY_HEADER_Z_INDEX));
}

/**
 * Sel header baris sticky di kiri. Level header baris menentukan offset kiri
 * (`level * lebar kolom header`) sehingga beberapa level menumpuk di tepi kiri
 * tanpa saling menimpa. Ukuran diambil dari CSS variable yang sudah ada agar
 * tema dapat mengubahnya tanpa render ulang.
 */
export function applyStickyRowHeaderCell(
  cell: HTMLElement,
  level: number,
): void {
  setStyle(cell, 'position', STICKY);
  setStyle(
    cell,
    'left',
    `calc(var(--sui-pivot-header-column-width) * ${level})`,
  );
  setStyle(cell, 'z-index', String(STICKY_ROW_HEADER_Z_INDEX));
}

/** Corner sticky dua arah, selalu di atas kedua band header. */
export function applyStickyCorner(corner: HTMLElement): void {
  setStyle(corner, 'position', STICKY);
  setStyle(corner, 'top', '0px');
  setStyle(corner, 'left', '0px');
  setStyle(corner, 'z-index', String(STICKY_CORNER_Z_INDEX));
}

/** Posisi scroll native container saat callback frame berjalan. */
export interface PivotScrollPosition {
  readonly top: number;
  readonly left: number;
}

export interface PivotScrollSyncOptions {
  /** Elemen scroll aktif: root (mode `managed`) atau container (mode 2b). */
  readonly container: HTMLElement;
  /** Dipanggil maksimal sekali per frame dengan posisi terbaru. */
  readonly onScroll: (position: PivotScrollPosition) => void;
}

export interface PivotScrollSync {
  /** Pasang listener; idempoten. */
  attach(): void;
  /** Lepas listener dan batalkan frame tertunda; idempoten. */
  detach(): void;
  /** Alias `detach()`. */
  dispose(): void;
}

/**
 * Sinkronisasi scroll container ke renderer dengan koalesensi satu frame.
 *
 * Event `scroll` hanya dijadikan pemicu; posisi dibaca di dalam callback frame
 * agar beberapa event beruntun memakai posisi akhir. Scheduler core dipakai
 * ulang supaya perilaku rAF + fallback setTimeout konsisten dengan renderer
 * lain dan otomatis membatalkan frame saat `dispose()`.
 */
export function createScrollSync(
  options: PivotScrollSyncOptions,
): PivotScrollSync {
  let attached = false;
  let scheduler: Scheduler | null = null;

  const readPosition = (): PivotScrollPosition => ({
    top: options.container.scrollTop,
    left: options.container.scrollLeft,
  });

  const onScrollEvent = (): void => {
    if (scheduler === null) scheduler = createScheduler();
    scheduler.scheduleRender(() => options.onScroll(readPosition()));
  };

  const attach = (): void => {
    if (attached) return;
    attached = true;
    options.container.addEventListener('scroll', onScrollEvent, {
      passive: true,
    });
  };

  const detach = (): void => {
    if (attached) {
      attached = false;
      options.container.removeEventListener('scroll', onScrollEvent);
    }
    scheduler?.dispose();
    scheduler = null;
  };

  return { attach, detach, dispose: detach };
}

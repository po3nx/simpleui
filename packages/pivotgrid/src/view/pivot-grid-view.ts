/* eslint-disable max-lines -- renderer PivotGrid menyatukan opsi, lifecycle, dan event; helper murni dipisah ke pivot-grid-api.ts. */
import {
  createElement,
  createScheduler,
  type Scheduler,
} from '@simpleuijs/core';

import type {
  PivotCellClickEvent,
  PivotCellPreparedEvent,
  PivotDataSourceInput,
  PivotDisposingEvent,
  PivotExpandEvent,
  PivotExportedEvent,
  PivotField,
  PivotFieldArea,
  PivotGridOptions,
  PivotState,
  PivotStateChangedEvent,
  PivotStateStoringOptions,
  PivotStore,
} from '../api/types.js';
import type { PivotCube } from '../data/cube.js';
import type { PivotLayout, PivotLayoutOptions } from '../model/layout.js';

import { PivotCellTemplateManager } from './pivot-cell-template.js';
import {
  collectFieldValues,
  collectRowData,
  readPivotOption,
  resolveFieldArea,
  samePivotState,
  withLayoutOption,
  type PivotPublicLayoutOption,
} from './pivot-grid-api.js';
import {
  renderGrid,
  type PivotGridRenderResult,
  type PivotRenderContext,
} from './pivot-grid-render.js';
import {
  allExpandedExpansion,
  buildPivotViewState,
  captureCellAnchor,
  collapsedExpansion,
  createExpandEvent,
  createExpansionState,
  isExpanded,
  parsePivotPath,
  pivotPathKey,
  pruneExpansionState,
  resolveGroupPath,
  setGroupExpanded,
  toggleExpansion,
  type PivotCellAnchor,
  type PivotExpansionAxis,
  type PivotExpansionState,
  type PivotGroupIndex,
} from './pivot-grid-expand.js';
import {
  createExpansionPersistence,
  type PivotExpansionPersistence,
} from './pivot-grid-state.js';
import {
  applyPivotStateFields,
  parsePivotStateInput,
} from './pivot-grid-state-format.js';
import { pivotExpansionMessage } from './pivot-grid-a11y-labels.js';
import {
  createPivotGridA11y,
  createPivotGridKeyboard,
  keepActiveCellVisible,
  nextPivotGridInstanceId,
  type PivotActiveCell,
  type PivotGridA11y,
  type PivotGridKeyboard,
  type PivotGridNavigationGeometry,
  type PivotScrollTarget,
} from './pivot-grid-keyboard.js';
import {
  changesLayoutData,
  mergeOptions,
  normalizePublicOptions,
  rebuildForFields,
  resolveCube,
  restoreFieldsOptions,
  syncCubeForUpdate,
} from './pivot-grid-options.js';
import {
  createPivotGridChooser,
  type PivotGridChooser,
} from './pivot-grid-chooser.js';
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
 *   grid tanpa membungkus. Enter/Space men-toggle grup baris dari sel aktif
 *   dan Ctrl/Cmd+Enter men-toggle grup kolom (PV-011 bagian 1).
 * - Sel aktif dijaga terlihat: bila berada di luar area pandang, renderer
 *   menggeser elemen scroll aktif (root mode `managed`, container mode 2b)
 *   seperlunya plus margin, lalu membangun ulang window pada posisi itu.
 * - Live region `role="status"` diumumkan saat navigasi keyboard dan setelah
 *   toggle ekspansi UI (klik/Enter/Space/Ctrl+Enter) yang berhasil. Pesan
 *   toggle menggantikan pesan posisi; navigasi berikutnya mengembalikan pesan
 *   posisi. Inisialisasi, restore, scroll, dan method API ekspansi
 *   (`expandAll`/`collapseAll`/`expandRow`/.../`state`/`resetState`) tidak
 *   mengumumkan apa pun.
 *
 * Ekspansi runtime (PV-011 bagian 1, rincian di `pivot-grid-expand.ts`):
 * - Himpunan path grup terbuka per poros disimpan immutable di renderer dan
 *   diteruskan sebagai `expandedRows`/`expandedColumns` efektif ke
 *   `buildPivotLayout` pada setiap render, termasuk setelah `update()`.
 * - State awal per poros: daftar eksplisit di `layoutOptions` menang; bila
 *   tidak ada, state tersimpan (persistensi) dipulihkan; bila tetap tidak ada,
 *   `expandAll: false` berarti semua kolaps dan `true`/`undefined` berarti semua
 *   terbuka. Bagian 1 memperlakukan `false` seperti `undefined`; bagian 2
 *   memperbaikinya agar opsi itu benar-benar berarti.
 * - Toggle hanya berlaku untuk path grup expandable (node punya `children`).
 *   Leaf, subtotal, grand total, dan path tanpa grup no-op tanpa event dan
 *   tanpa `preventDefault`. Toggle keyboard memakai prefix grup terdekat
 *   (`resolveGroupPath`), sehingga grup terbuka yang diwakili entri `subtotal`
 *   tetap bisa ditutup; klik selalu menunjuk path header secara eksplisit dan
 *   tidak berubah. Menutup induk tidak menghapus path turunan, sehingga
 *   membuka induk kembali memulihkan subtree yang sebelumnya terbuka.
 * - Klik pada header member expandable memakai delegasi di root (header
 *   dibangun ulang setiap render). `aria-expanded` hanya dipasang pada header
 *   tersebut dan selalu konsisten dengan state.
 * - Event `onFieldValueExpanded`/`onFieldValueCollapsed` menerima
 *   `PivotExpandEvent`; `cancel()` mengembalikan state sebelumnya dan
 *   membatalkan render. Render baru berjalan setelah handler selesai.
 * - Setelah toggle, sel aktif dipertahankan lewat path; bila path-nya hilang
 *   karena kolaps, sel pindah ke prefix terdekat yang masih tampil (mis. grup
 *   induk) atau dijepit ke batas grid baru.
 *
 * Persistensi state ekspansi (PV-011 bagian 2, rincian di
 * `pivot-grid-state.ts`):
 * - Aktif hanya bila `stateStoring.enabled` true. `restore()` berjalan di
 *   konstruktor SEBELUM render pertama, jadi grid pertama kali tampil dengan
 *   state yang dipulihkan (bukan sempat berkedip terbuka).
 * - Presedensi restore: `layoutOptions.expandedRows`/`expandedColumns`
 *   eksplisit tidak pernah ditimpa; poros yang tidak eksplisit memakai state
 *   tersimpan; `expandAll` hanya fallback saat tidak ada state tersimpan.
 * - Format tersimpan `{ version: 1, fields, expandedRows, expandedColumns }`
 *   berisi state field aktif (id, area, urutan, sortOrder, filterValues,
 *   visible) + path grup (bukan baris flatten). Setiap penulisan selalu
 *   menyertakan fields aktif, bukan `[]`. Backend `localStorage`/
 *   `sessionStorage`/`memory`; kegagalan baca/tulis (JSON rusak, versi beda,
 *   bentuk salah, kuota, security error) diabaikan tanpa throw dan jatuh ke
 *   state default. Payload lama tanpa `fields` tetap dibaca; definisi field
 *   dari opsi lalu dipakai apa adanya.
 * - Penulisan setelah toggle, perubahan field chooser, dan `update()` yang
 *   mereset layout memakai debounce `savingTimeout` (default 150 ms) dan
 *   di-flush oleh `destroy()` supaya tidak ada state hilang.
 *   `update({ stateStoring })` mengganti backend: state tertunda ditulis ke
 *   backend lama lebih dulu, lalu pegangan baru dipakai untuk toggle berikut.
 *
 * Persistensi field (PV-016 bagian 2, rincian di `pivot-grid-state-format.ts`):
 * - Restore field berjalan di konstruktor SEBELUM cube/layout dibangun:
 *   `applyStoredFields(definitions, restored.fields)` meng-overlay state
 *   mutable (area/urutan/sortOrder/filterValues/visible) ke definisi opsi
 *   `fields`; metadata definisi tidak pernah ditimpa. Dengan demikian cube
 *   mode data dan render pertama sudah memakai fields hasil overlay.
 * - Presedensi: opsi `fields` adalah definisi + state awal; storage (bila
 *   `stateStoring.enabled`) menimpa state mutable untuk id yang dikenal. Tidak
 *   ada opt-out per field; matikan persistensi lewat `stateStoring.enabled:
 *   false`. Id tersimpan yang tidak ada di definisi dibuang tanpa error dan
 *   field definisi baru muncul di akhir sesuai urutan definisi.
 * - Mode cube tanpa `data`: overlay field tetap diterapkan ke model fields
 *   (dan ikut tersimpan), tetapi cube yang diberikan pemanggil tidak dibangun
 *   ulang — pemanggil harus memberi cube baru lewat `update({ cube })` bila
 *   menginginkan bentuk cube mengikuti field.
 * - Setelah layout terbentuk, path ekspansi yang bukan grup valid di layout
 *   baru dibuang lewat `pruneExpandedPaths` (mis. grup hilang setelah fields
 *   berubah) sehingga state tersimpan bersih.
 *
 * API state + ekspansi imperatif (langkah 1, belum diekspor publik):
 * - `getState()` dan payload persistensi memakai sumber yang sama
 *   (`buildPivotViewState`): fields mutable aktif dalam urutan aktif + path
 *   grup terbuka yang dimaterialisasi. Pasca-`destroy()` mengembalikan snapshot
 *   terakhir.
 * - `state(next)` memvalidasi bentuk state dengan aturan yang sama seperti
 *   payload tersimpan (versi 1, fields wajib, path string[][], batas field/
 *   filter). State invalid ditolak dengan melempar `Error` dan tidak mengubah
 *   state, DOM, maupun persistensi. Fields di-overlay ke definisi dasar dari
 *   opsi `fields` (diperbarui oleh `update({ fields })` eksplisit): id asing
 *   dibuang, definisi yang belum disebut ditambahkan di akhir, validasi model
 *   memakai fallback aman `applyStoredFields`. Mode data membangun ulang cube
 *   + layout dari `data`; mode cube tanpa `data` mengubah model fields saja,
 *   cube pemanggil tidak berubah (PV-016). Path ekspansi invalid dipangkas
 *   setelah render.
 * - `resetState()` kembali ke definisi `fields` dasar + ekspansi awal dari
 *   `expandAll`/`layoutOptions` (tanpa state tersimpan), rebuild mode data,
 *   render, dan menjadwalkan persistensi.
 * - `expandAll()`/`collapseAll()` membuka/menutup SEMUA grup expandable kedua
 *   poros. `expandRow`/`collapseRow`/`expandColumn`/`collapseColumn` menambah/
 *   menghapus satu path grup; path yang bukan grup expandable (leaf, subtotal,
 *   grand total, tak dikenal) atau sudah sesuai adalah no-op tanpa render/
 *   persist/event.
 * - Method imperatif TIDAK menembakkan `PivotExpandEvent` (tidak ada cancel);
 *   hanya toggle UI (klik/keyboard) yang menembakkan satu event dan tetap
 *   mendukung `cancel()`. Semua method state/ekspansi aman dipanggil setelah
 *   `destroy()` (no-op) dan pada grid kosong.
 *
 * API opsi/lifecycle + event (langkah 2, belum diekspor publik):
 * - `option(name, value?)` memakai nama opsi publik `PivotGridOptions`.
 *   `dataSource` array dipetakan ke `data`; opsi layout publik dipetakan ke
 *   `layoutOptions`; `fields`/`dataSource`/`expandAll` membangun ulang layout
 *   dan memangkas path ekspansi yang tidak valid. `cellTemplate` memasang
 *   template sel data (update saat sel sama dirender ulang, dispose saat sel
 *   keluar window/template diganti/destroy). `locale` diteruskan ke formatter
 *   teks sel dan dipasang sebagai atribut `lang` root (render ulang saat
 *   berubah). `rtlEnabled`, `export`, `onExported`, dan `dataSource` non-array
 *   disimpan untuk getter tetapi belum diterapkan ke DOM.
 * - `refresh()` dan `repaint()` setara: render ulang dari cube/layout/opsi saat
 *   ini. `beginUpdate()`/`endUpdate()` menunda render (nested) dan
 *   menggabungkannya satu kali di `endUpdate()` terluar memakai scheduler core;
 *   `endUpdate()` tanpa `beginUpdate()` no-op.
 * - `getDataSource()` mengembalikan array/dataSource tersimpan atau `undefined`
 *   pada mode cube. `getFieldArea()` membaca definisi aktif lalu poros cube.
 *   `getFieldValues()` mengembalikan nilai unik mentah dari `data` (mode array)
 *   atau key member poros cube; field tanpa peta member mengembalikan `[]`.
 * - `onCellClick` dipanggil untuk klik sel data dengan payload path, value, dan
 *   `rowData` (baris sumber yang cocok; `[]` pada mode cube). Tidak ada aksi
 *   lanjut setelah handler, sehingga `cancel()` tidak membatalkan aksi apa pun.
 * - `onCellPrepared` dipanggil untuk setiap sel data pada setiap render
 *   (termasuk render ulang scroll/opsi), setelah atribut dan ukuran sel siap.
 * - `onStateChanged` dipanggil hanya bila state fields/ekspansi benar-benar
 *   berubah akibat aksi/API, setelah render dan persistensi dijadwalkan; tidak
 *   pada konstruksi/restore. Aksi no-op tidak menembakkan event.
 * - `onDisposing` dipanggil sekali saat `destroy()`/`dispose()` sebelum DOM
 *   dilepas; `PivotDisposingEvent` tidak memiliki `cancel()`.
 * - Seluruh method aman setelah dispose: mutator no-op, getter mengembalikan
 *   nilai/snapshot terakhir.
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
  /**
   * Cube yang dibaca lewat `getCell`; tidak dimutasi. Opsional bila `data` +
   * `fields` diberikan (mode data): cube dibangun ulang otomatis dari keduanya.
   */
  readonly cube?: PivotCube<T> | undefined;
  /**
   * Baris sumber data (PV-013 bagian 3). Bila `data` + `fields` ada, renderer
   * membangun cube lewat `buildPivotCube` dan layout lewat `buildPivotLayout`
   * setiap kali field/data berubah (kecuali `layout` eksplisit diberikan).
   * Mode lama cukup memberikan `cube`; `cube` diabaikan saat mode data aktif.
   */
  readonly data?: readonly T[] | undefined;
  /**
   * Daftar field (PV-013 bagian 3). Dibutuhkan tombol field chooser dan
   * rebuild cube mode data. Bila `fieldChooser.enabled` true tetapi `fields`
   * tidak ada/ kosong atau `data` tidak ada, tombol chooser tidak dirender dan
   * tidak ada error (fitur chooser dianggap tidak tersedia).
   */
  readonly fields?: readonly PivotField<T>[] | undefined;
  /**
   * Konfigurasi field chooser (bentuk sama dengan `PivotGridOptions` bagian
   * publik). Hanya `enabled: true` yang mengaktifkan tombol pembuka; state
   * field dipersistenkan lewat `stateStoring` (PV-016 bagian 2).
   */
  readonly fieldChooser?: { readonly enabled: boolean } | undefined;
  /**
   * Handler internal setelah field diubah lewat chooser dan grid berhasil
   * dibangun ulang. Menerima daftar field baru yang dipakai renderer.
   */
  readonly onFieldsChange?:
    ((fields: readonly PivotField<T>[]) => void) | undefined;
  /** Layout siap pakai; default dihitung dari cube + `layoutOptions`. */
  readonly layout?: PivotLayout | undefined;
  /** Opsi layout saat `layout` tidak diberikan. */
  readonly layoutOptions?: PivotLayoutOptions | undefined;
  /**
   * State awal ekspansi saat poros tidak diberi daftar eksplisit maupun state
   * tersimpan. `false` = semua grup kolaps, `true`/`undefined` = semua grup
   * terbuka (default kompatibilitas PV-010). `layoutOptions.expandedRows`/
   * `expandedColumns` eksplisit selalu menang atas opsi ini, dan state
   * tersimpan menang atas `expandAll` tetapi tidak atas daftar eksplisit.
   */
  readonly expandAll?: boolean | undefined;
  /**
   * Persistensi state ekspansi + field (PV-011 bagian 2, PV-016 bagian 2).
   * Persistensi hanya aktif bila `enabled` true; `storageKey` default
   * `simpleui-pivot-expanded`, `type` default `localStorage`, dan
   * `savingTimeout` default 150 ms. Kegagalan storage mematikan persistensi
   * tanpa mengganggu toggle. Bila aktif, state field tersimpan meng-overlay
   * area/urutan/sortOrder/filterValues/visible dari opsi `fields` untuk id yang
   * dikenal sebelum cube/layout pertama dibangun; tidak ada opt-out per field,
   * matikan lewat `enabled: false`. Mode cube tanpa `data` tetap meng-overlay
   * model fields tetapi tidak membangun ulang cube pemanggil.
   */
  readonly stateStoring?: PivotStateStoringOptions | undefined;
  /**
   * Opsi publik pra-factory (langkah 2). `dataSource` bentuk array dipetakan
   * ke `data`; `DataStore`/`PivotStore` disimpan tanpa diterapkan sampai
   * langkah remote. `showGrandTotals`/`grandTotalsPosition`/`showSubtotals`
   * dipetakan ke `layoutOptions`. `cellTemplate` diteruskan ke renderer sel
   * data. `locale` diteruskan ke formatter teks sel + atribut `lang` root;
   * `rtlEnabled`/`export`/`onExported` disimpan dan dikembalikan getter tanpa
   * efek DOM.
   */
  readonly dataSource?: PivotDataSourceInput<T> | PivotStore | undefined;
  readonly showGrandTotals?: PivotGridOptions<T>['showGrandTotals'] | undefined;
  readonly grandTotalsPosition?:
    PivotGridOptions<T>['grandTotalsPosition'] | undefined;
  readonly showSubtotals?: boolean | undefined;
  readonly export?: PivotGridOptions<T>['export'] | undefined;
  readonly rtlEnabled?: boolean | undefined;
  readonly locale?: string | undefined;
  readonly cellTemplate?: PivotGridOptions<T>['cellTemplate'] | undefined;
  readonly onCellClick?: ((event: PivotCellClickEvent<T>) => void) | undefined;
  readonly onCellPrepared?:
    ((event: PivotCellPreparedEvent) => void) | undefined;
  readonly onExported?: ((event: PivotExportedEvent) => void) | undefined;
  readonly onStateChanged?:
    ((event: PivotStateChangedEvent) => void) | undefined;
  readonly onDisposing?: ((event: PivotDisposingEvent) => void) | undefined;
  /** Handler grup baris/kolom yang baru dibuka (PV-011). */
  readonly onFieldValueExpanded?:
    ((event: PivotExpandEvent) => void) | undefined;
  /** Handler grup baris/kolom yang baru ditutup (PV-011). */
  readonly onFieldValueCollapsed?:
    ((event: PivotExpandEvent) => void) | undefined;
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

/** Opsi efekif render: cube sudah pasti ada (dari opsi atau hasil build). */
export type ResolvedPivotGridViewOptions<T = unknown> =
  PivotGridViewOptions<T> & { readonly cube: PivotCube<T> };

export interface PivotGridView<T = unknown> {
  /** Root `role="grid"`; elemen yang sama dipakai ulang oleh `update()`. */
  readonly element: HTMLElement;
  /** `true` setelah `destroy()`/`dispose()` dipanggil. */
  readonly isDisposed: boolean;
  /**
   * Getter/setter opsi publik (nama sama dengan `PivotGridOptions`). Getter
   * mengembalikan nilai efektif; setter opsi yang belum didukung hanya
   * menyimpan nilai tanpa mengklaim efek. Setter aman no-op pasca-dispose.
   */
  option<K extends keyof PivotGridOptions<T>>(name: K): PivotGridOptions<T>[K];
  option<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): void;
  /** Tunda render sampai pasangan `endUpdate()` terluar; mendukung nested. */
  beginUpdate(): void;
  /** Selesaikan satu tingkat update; flush render bila kedalaman mencapai 0. */
  endUpdate(): void;
  /** Render ulang dari cube/layout/opsi saat ini (alias semantik `repaint`). */
  refresh(): void;
  /** Render ulang dari cube/layout/opsi saat ini (alias semantik `refresh`). */
  repaint(): void;
  /**
   * Sumber data yang diberikan: array `data`/`dataSource` mode array, atau
   * `dataSource` tersimpan. Mode cube tanpa data mengembalikan `undefined`
   * (bukan cube, karena `PivotDataSourceInput` tidak mencakup cube).
   */
  getDataSource(): PivotDataSourceInput<T> | PivotStore | undefined;
  /**
   * Nilai unik field (async, kontrak API publik). Mode array: nilai mentah
   * dari `data`; mode cube: key member poros baris/kolom yang tersedia, atau
   * array kosong bila field tidak punya peta member.
   */
  getFieldValues(fieldId: string): Promise<readonly unknown[]>;
  /** Area field saat ini dari definisi aktif atau poros cube. */
  getFieldArea(fieldId: string): PivotFieldArea | undefined;
  update(options?: PivotGridViewUpdateOptions<T>): void;
  /** Lepas seluruh listener/DOM; idempoten dan aman dipanggil berulang. */
  destroy(): void;
  /** Alias idempoten `destroy()`. */
  dispose(): void;
  /**
   * State konsisten saat ini: fields mutable aktif dalam urutan aktif
   * (`id`, `area`, `sortOrder?`, `filterValues?`, `visible?`) + path grup
   * terbuka kedua poros. Bentuknya sama persis dengan payload persistensi.
   * Setelah `destroy()` mengembalikan snapshot state terakhir.
   */
  getState(): PivotState;
  /**
   * Terapkan state lengkap (fields + ekspansi). Fields di-overlay ke definisi
   * `fields` opsi dengan aturan restore persistensi (id tak dikenal dibuang,
   * definisi yang belum disebut ditambahkan di akhir, validasi model dengan
   * fallback aman). `state` yang bentuknya invalid ditolak dengan melempar
   * `Error` dan tidak mengubah apa pun. Di mode data, cube + layout dibangun
   * ulang dari `data`; di mode cube tanpa `data`, cube pemanggil tidak
   * berubah (sama seperti restore PV-016). Method ini tidak menembakkan event
   * ekspansi.
   */
  state(next: PivotState): void;
  /**
   * Kembalikan ke definisi `fields` awal + ekspansi awal dari
   * `expandAll`/`layoutOptions` (tanpa state tersimpan). Mode data membangun
   * ulang cube/layout; persistensi dijadwalkan dengan payload baru. No-op
   * setelah `destroy()`.
   */
  resetState(): void;
  /** Buka semua grup expandable kedua poros; tidak menembakkan event. */
  expandAll(): void;
  /** Tutup semua grup expandable kedua poros; tidak menembakkan event. */
  collapseAll(): void;
  /** Buka satu grup baris; path non-grup (leaf/tak dikenal) no-op aman. */
  expandRow(path: readonly string[]): void;
  /** Tutup satu grup baris; path non-grup (leaf/tak dikenal) no-op aman. */
  collapseRow(path: readonly string[]): void;
  /** Buka satu grup kolom; path non-grup (leaf/tak dikenal) no-op aman. */
  expandColumn(path: readonly string[]): void;
  /** Tutup satu grup kolom; path non-grup (leaf/tak dikenal) no-op aman. */
  collapseColumn(path: readonly string[]): void;
}

interface PivotCellPosition {
  readonly row: number;
  readonly column: number;
}

function readCellPosition(cell: HTMLElement): PivotCellPosition | null {
  const row = Number.parseInt(cell.dataset['pivotRowIndex'] ?? '', 10);
  const column = Number.parseInt(cell.dataset['pivotColumnIndex'] ?? '', 10);
  if (!Number.isInteger(row) || !Number.isInteger(column)) return null;
  return { row, column };
}

class PivotGridViewImpl<T> implements PivotGridView<T> {
  readonly element: HTMLElement;
  readonly #instanceId: number;
  readonly #a11y: PivotGridA11y;
  readonly #keyboard: PivotGridKeyboard;
  readonly #scheduler: Scheduler;
  #scroll: PivotScrollSync | null = null;
  #scrollTarget: HTMLElement | null = null;
  #mode: PivotScrollMode;
  #options: PivotGridViewOptions<T>;
  /** Cube efektif render terakhir; dibangun ulang saat data/fields berubah. */
  #cube: PivotCube<T>;
  /** Toolbar + tombol pembuka + dialog chooser (PV-013 bagian 3). */
  readonly #chooser: PivotGridChooser;
  #destroyed = false;
  /** Kedalaman beginUpdate/endUpdate; render ditunda selama > 0. */
  #updateDepth = 0;
  #renderPending = false;
  #persistPending = false;
  /** State sebelum batch update untuk event onStateChanged tunggal. */
  #batchStartState: PivotState | null = null;
  /** Geometri efektif render terakhir untuk getter rowHeaderWidth/height. */
  #effectiveRowHeaderWidth: number | undefined;
  #effectiveColumnHeaderHeight: number | undefined;
  #rowWindowed = false;
  #columnWindowed = false;
  /** Sel aktif (indeks data absolut); `null` sampai fokus/navigasi pertama. */
  #active: PivotActiveCell | null = null;
  /** Geometri navigasi dari render terakhir. */
  #navigation: PivotGridNavigationGeometry | null = null;
  /** State ekspansi runtime (PV-011); immutable, `undefined` = semua terbuka. */
  #expansion: PivotExpansionState;
  /** Anchor sel aktif selama satu render setelah toggle ekspansi. */
  #anchor: PivotCellAnchor | null = null;
  /** Layout render terakhir; dipakai toggle untuk validasi path grup. */
  #layout: PivotLayout | null = null;
  /** Indeks grup expandable poros baris dari layout terakhir. */
  #rowGroups: PivotGroupIndex | null = null;
  /** Indeks grup expandable poros kolom dari layout terakhir. */
  #columnGroups: PivotGroupIndex | null = null;
  /** Pegangan persistensi state ekspansi; `null` = tidak aktif. */
  #persistence: PivotExpansionPersistence | null;
  /**
   * Definisi field dasar (metadata + state awal) dari opsi `fields`; sumber
   * overlay untuk `state(next)`, `resetState()`, dan restore. Overlay chooser
   * / state tidak pernah mengubah definisi ini. Diperbarui bila `update()`
   * memberi `fields` eksplisit.
   */
  #fieldDefinitions: readonly PivotField<T>[] | undefined;
  /** Snapshot state terakhir untuk `getState()` setelah `destroy()`. */
  #destroyedState: PivotState | null = null;
  /** Lifecycle template sel data lintas render; di-dispose saat destroy. */
  readonly #cellTemplates = new PivotCellTemplateManager();

  constructor(options: PivotGridViewOptions<T>) {
    // Persistensi dibuat + dipulihkan SEBELUM cube/layout dibangun. Overlay
    // field tersimpan diterapkan ke definisi `fields` lebih dulu sehingga cube
    // mode data dan render pertama sudah memakai state tersimpan (PV-016
    // bagian 2). `expandAll` hanya fallback, dan daftar eksplisit di
    // `layoutOptions` tetap menang (lihat createExpansionState).
    this.#persistence = createExpansionPersistence(options.stateStoring);
    const restored = this.#persistence?.restore() ?? null;
    this.#fieldDefinitions =
      options.fields === undefined ? undefined : [...options.fields];
    this.#options = restoreFieldsOptions(
      normalizePublicOptions(options),
      restored,
    );
    this.#scheduler = createScheduler();
    const cube = resolveCube(this.#options);
    if (cube === undefined) {
      throw new Error(
        'PivotGridView membutuhkan opsi `cube` atau `data` + `fields`.',
      );
    }
    this.#cube = cube;
    this.#expansion = createExpansionState(
      this.#options.layoutOptions,
      this.#options.expandAll,
      restored,
    );
    this.#instanceId = nextPivotGridInstanceId();
    this.element = createElement('div', { className: 'sui-pivot__grid' });
    this.#mode = resolveScrollMode(options.container, options.managedScroll);
    // Root dipasang sebelum render agar ukuran scrollport (bila sudah ada)
    // terukur pada render pertama; container tanpa ukuran tetap jatuh ke
    // degradasi render-penuh.
    options.container.append(this.element);
    // Toolbar chooser adalah saudara root di luar `role="grid"`; tombol baru
    // dibuat oleh `sync()` bila opsi mengizinkannya.
    this.#chooser = createPivotGridChooser<T>({
      container: options.container,
      anchor: this.element,
      instanceId: this.#instanceId,
      getFields: () => this.#options.fields,
      canShow: () =>
        this.#options.fieldChooser?.enabled === true &&
        this.#options.data !== undefined,
      onChange: (fields) => {
        this.#applyFields(fields);
      },
    });
    this.#chooser.sync();
    // Bantuan + live region adalah saudara root (anak grid hanya row/rowgroup)
    // dan hidup selama grid; `destroy()` membuangnya lagi.
    this.#a11y = createPivotGridA11y(options.container, this.#instanceId);
    this.#keyboard = createPivotGridKeyboard({
      element: this.element,
      getGeometry: () => this.#navigation,
      getActive: () => this.#active,
      commit: (cell, scroll) => this.#commit(cell, scroll),
      toggle: (cell, axis) => this.#toggleFromActive(cell, axis),
      announce: (message) => this.#a11y.announce(message),
    });
    // Delegasi klik: sel header dibangun ulang setiap render, jadi listener
    // dipasang sekali di root. Hanya header ber-`data-pivot-expandable` yang
    // bereaksi; leaf/subtotal/grand total tidak punya atribut itu.
    this.element.addEventListener('click', this.#onClick);
    this.#render();
  }

  get isDisposed(): boolean {
    return this.#destroyed;
  }

  option<K extends keyof PivotGridOptions<T>>(name: K): PivotGridOptions<T>[K];
  option<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): void;
  option<K extends keyof PivotGridOptions<T>>(
    name: K,
    ...rest: [value?: PivotGridOptions<T>[K]]
  ): PivotGridOptions<T>[K] | void {
    if (rest.length > 0) {
      this.#setOption(name, rest[0] as PivotGridOptions<T>[K]);
      return;
    }
    return readPivotOption(name, {
      options: this.#options,
      effectiveRowHeaderWidth: this.#effectiveRowHeaderWidth,
      effectiveColumnHeaderHeight: this.#effectiveColumnHeaderHeight,
    }) as PivotGridOptions<T>[K];
  }

  beginUpdate(): void {
    if (this.#destroyed) return;
    if (this.#updateDepth === 0) this.#batchStartState = this.#buildState();
    this.#updateDepth += 1;
  }

  endUpdate(): void {
    if (this.#destroyed || this.#updateDepth === 0) return;
    this.#updateDepth -= 1;
    if (this.#updateDepth > 0) return;
    const start = this.#batchStartState;
    this.#batchStartState = null;
    if (this.#renderPending) {
      this.#renderPending = false;
      this.#render();
    }
    if (this.#updateDepth === 0) this.#chooser.sync();
    const after = this.#buildState();
    const changed = start !== null && !samePivotState(start, after);
    if (this.#persistPending || changed) {
      this.#persistPending = false;
      this.#persist();
    }
    if (changed) this.#options.onStateChanged?.({ state: after });
  }

  refresh(): void {
    this.#render();
  }

  repaint(): void {
    this.#render();
  }

  getDataSource(): PivotDataSourceInput<T> | PivotStore | undefined {
    return this.#options.dataSource ?? this.#options.data;
  }

  getFieldValues(fieldId: string): Promise<readonly unknown[]> {
    return Promise.resolve(
      collectFieldValues(this.#options, this.#cube, fieldId),
    );
  }

  getFieldArea(fieldId: string): PivotFieldArea | undefined {
    return resolveFieldArea(this.#options, this.#cube, fieldId);
  }

  dispose(): void {
    this.destroy();
  }

  update(options?: PivotGridViewUpdateOptions<T>): void {
    if (this.#destroyed) return;
    const before = this.#buildState();
    this.#options = mergeOptions(this.#options, options);
    if (options?.fields !== undefined) {
      // `update({ fields })` menetapkan definisi baru; state()/resetState()
      // berikutnya meng-overlay ke definisi terbaru ini.
      this.#fieldDefinitions = [...(this.#options.fields ?? [])];
    }
    this.#cube = syncCubeForUpdate(this.#options, this.#cube, options);
    // Opsi `stateStoring` baru mengganti backend. State tertunda ditulis ke
    // backend lama lebih dulu (tidak ada penulisan yang hilang), lalu pegangan
    // baru dipakai; state di memori tidak di-restore ulang agar update ini
    // tidak menimpa interaksi yang sedang berjalan.
    this.#applyStateStoringUpdate(options);
    // Data/opsi layout baru berarti state ekspansi lama (path dari cube lama)
    // tidak relevan lagi; mulai dari state awal opsi yang baru. Restore dari
    // storage tidak diulang di sini karena state memori adalah yang terbaru.
    let resetExpansion = false;
    if (options !== undefined && changesLayoutData(options)) {
      this.#expansion = createExpansionState(
        this.#options.layoutOptions,
        this.#options.expandAll,
      );
      this.#anchor = null;
      resetExpansion = true;
    }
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
    if (this.#updateDepth === 0) this.#chooser.sync();
    // Reset state juga mengganti nilai yang tersimpan: tulis state baru setelah
    // render (indeks grup baru sudah tersedia) agar penulisan tertunda dari
    // data lama tidak tertinggal di storage.
    if (resetExpansion) this.#persist();
    this.#finishStateMutation(before);
  }

  #applyStateStoringUpdate(
    update: PivotGridViewUpdateOptions<T> | undefined,
  ): void {
    if (update?.stateStoring === undefined) return;
    this.#persistence?.dispose();
    this.#persistence = createExpansionPersistence(this.#options.stateStoring);
  }

  getState(): PivotState {
    return this.#destroyedState ?? this.#buildState();
  }

  state(next: PivotState): void {
    if (this.#destroyed) return;
    const parsed = parsePivotStateInput(next);
    if (parsed === null) {
      throw new Error('PivotState tidak valid: state tidak diubah.');
    }
    this.#commitState(
      applyPivotStateFields(
        this.#fieldDefinitions,
        this.#options.fields,
        parsed.fields,
      ),
      createExpansionState({
        expandedRows: parsed.expandedRows,
        expandedColumns: parsed.expandedColumns,
      }),
    );
  }

  resetState(): void {
    if (this.#destroyed) return;
    this.#commitState(
      applyPivotStateFields(
        this.#fieldDefinitions,
        this.#options.fields,
        undefined,
      ),
      createExpansionState(
        this.#options.layoutOptions,
        this.#options.expandAll,
      ),
    );
  }

  expandAll(): void {
    this.#changeExpansion(allExpandedExpansion());
  }

  collapseAll(): void {
    this.#changeExpansion(collapsedExpansion());
  }

  expandRow(path: readonly string[]): void {
    this.#changePathExpansion('row', path, true);
  }

  collapseRow(path: readonly string[]): void {
    this.#changePathExpansion('row', path, false);
  }

  expandColumn(path: readonly string[]): void {
    this.#changePathExpansion('column', path, true);
  }

  collapseColumn(path: readonly string[]): void {
    this.#changePathExpansion('column', path, false);
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    // Snapshot sebelum indeks layout dilepas: getState() pasca-destroy tetap
    // mengembalikan state terakhir yang konsisten, tanpa melempar.
    this.#destroyedState = this.#buildState();
    // `PivotDisposingEvent` hanya membawa elemen dan tidak punya `cancel()`;
    // event dipanggil sekali sebelum listener/DOM dilepas.
    const disposing = this.#options.onDisposing;
    try {
      disposing?.({ element: this.element });
    } finally {
      this.#disposeDom();
    }
  }

  #disposeDom(): void {
    this.#scheduler.dispose();
    // Seluruh handle template sel di-dispose sebelum DOM dibuang.
    this.#cellTemplates.dispose();
    // Flush state ekspansi yang masih tertunda (debounce) sebelum pegangan
    // persistensi dilepas, supaya toggle terakhir tidak hilang.
    this.#persistence?.dispose();
    this.#persistence = null;
    // Tutup dialog (bila terbuka) lalu lepas tombol/toolbar sebelum root.
    this.#chooser.destroy();
    this.#keyboard.dispose();
    this.#a11y.dispose();
    this.element.removeEventListener('click', this.#onClick);
    this.#navigation = null;
    this.#active = null;
    this.#anchor = null;
    this.#layout = null;
    this.#rowGroups = null;
    this.#columnGroups = null;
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

  /**
   * Render lewat scheduler core agar permintaan beruntun digabung. Di luar
   * batch, frame langsung di-flush sehingga kontrak API tetap sinkron; selama
   * `beginUpdate()` render hanya ditandai tertunda dan dijalankan di
   * `endUpdate()` terluar.
   */
  #render(): void {
    if (this.#destroyed) return;
    if (this.#updateDepth > 0) {
      this.#renderPending = true;
      return;
    }
    this.#scheduler.scheduleRender(() => {
      if (!this.#destroyed) this.#renderNow();
    });
    this.#scheduler.flush();
  }

  #renderNow(): void {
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
      anchor: this.#anchor,
      expansion: this.#expansion,
      describedBy: this.#a11y.describedBy,
      cellTemplates: this.#cellTemplates,
    };
    const result: PivotGridRenderResult = renderGrid(
      this.element,
      { ...this.#options, cube: this.#cube },
      context,
    );
    this.#rowWindowed = result.rowWindowed;
    this.#columnWindowed = result.columnWindowed;
    this.#navigation = result.navigation;
    this.#layout = result.layout;
    this.#rowGroups = result.rowGroups;
    this.#columnGroups = result.columnGroups;
    this.#effectiveRowHeaderWidth = result.rowHeaderWidth;
    this.#effectiveColumnHeaderHeight = result.columnHeaderHeight;
    // Render menjepit sel aktif ke batas grid baru (layout bisa menyusut lewat
    // `update()`), jadi simpan nilai efektifnya.
    this.#active = result.activeCell;
    // Layout baru bisa kehilangan grup (mis. fields berubah); buang path
    // ekspansi yang bukan grup valid agar state di memori + tersimpan bersih.
    this.#expansion = pruneExpansionState(this.#expansion, result.layout);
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

  /**
   * Toggle dari keyboard: cari grup expandable terdekat dari path entri baris/
   * kolom aktif (prefix terpanjang, lihat `resolveGroupPath`).
   *
   * Ini penting untuk toggle DUA ARAH. Grup yang sedang terbuka tidak punya
   * entri `member` sendiri: entri visible-nya adalah `subtotal` (atau tidak ada
   * sama sekali saat `showSubtotals` false). Dulu fungsi ini mensyaratkan
   * `kind === 'member'`, sehingga Enter pada baris/kolom subtotal tidak bisa
   * menutup grup yang sudah terbuka. Dengan resolusi prefix, sel aktif di
   * subtotal grup atau di keturunannya men-toggle grup terdekat — membuka saat
   * kolaps dan menutup saat terbuka. Grand total (path kosong) dan leaf tanpa
   * induk grup tetap no-op.
   */
  #toggleFromActive(cell: PivotActiveCell, axis: PivotExpansionAxis): boolean {
    const layout = this.#layout;
    if (layout === null) return false;
    const node =
      axis === 'row' ? layout.rows[cell.row] : layout.columns[cell.column];
    if (node === undefined) return false;
    const groups = axis === 'row' ? this.#rowGroups : this.#columnGroups;
    if (groups === null) return false;
    const path = resolveGroupPath(node.path, groups);
    if (path === null) return false;
    return this.#toggle(axis, path);
  }

  /**
   * Terapkan toggle satu grup. State sementara dipasang SEBELUM event supaya
   * handler berjalan setelah state diterapkan; `cancel()` mengembalikan state
   * sebelumnya dan melewati render sepenuhnya. Event tidak pernah ditembakkan
   * untuk no-op (path bukan grup expandable).
   */
  #toggle(axis: PivotExpansionAxis, path: readonly string[]): boolean {
    if (this.#destroyed) return false;
    const groups = axis === 'row' ? this.#rowGroups : this.#columnGroups;
    if (groups === null) return false;
    const key = pivotPathKey(path);
    const groupPath = groups.get(key);
    if (groupPath === undefined) return false;
    const before = this.#buildState();
    const expanded = isExpanded(this.#expansion, axis, key);
    const previous = this.#expansion;
    const anchor = captureCellAnchor(this.#layout, this.#active);
    this.#expansion = toggleExpansion(previous, axis, key, groups);
    const event = createExpandEvent(axis, groupPath, !expanded);
    const handler = expanded
      ? this.#options.onFieldValueCollapsed
      : this.#options.onFieldValueExpanded;
    handler?.(event);
    if (event.cancelled) {
      this.#expansion = previous;
      return true;
    }
    // Render dengan anchor: sel aktif dicari ulang lewat path, bukan indeks
    // lama yang bisa menunjuk baris/kolom berbeda setelah layout menyusut.
    this.#anchor = anchor;
    this.#render();
    this.#anchor = null;
    this.#keepActiveVisible();
    // Pengumuman hanya untuk toggle UI yang benar-benar terjadi (bukan no-op
    // atau event yang dibatalkan). Pesan menggantikan pesan posisi sel aktif;
    // navigasi keyboard berikutnya menulis ulang posisi.
    this.#a11y.announce(
      pivotExpansionMessage(
        axis === 'row' ? this.#cube.rowFields : this.#cube.columnFields,
        groupPath,
        !expanded,
      ),
    );
    this.#persist();
    this.#finishStateMutation(before);
    return true;
  }

  /**
   * State konsisten saat ini; sumber tunggal untuk `getState()` dan payload
   * persistensi sehingga keduanya tidak mungkin berbeda bentuk.
   */
  #buildState(): PivotState {
    return buildPivotViewState(
      this.#options.fields ?? [],
      this.#expansion,
      this.#rowGroups,
      this.#columnGroups,
    );
  }

  /**
   * Jadwalkan penulisan payload lengkap: fields aktif (selalu, bukan `[]`) +
   * path ekspansi. Debounce ditangani modul persistensi.
   */
  #persist(): void {
    if (this.#updateDepth > 0) {
      this.#persistPending = true;
      return;
    }
    this.#persistence?.schedule(this.#buildState());
  }

  /** Persist + emit onStateChanged bila state benar-benar berubah. */
  #finishStateMutation(before: PivotState): void {
    if (this.#destroyed || this.#updateDepth > 0) return;
    const after = this.#buildState();
    if (samePivotState(before, after)) return;
    this.#persist();
    this.#options.onStateChanged?.({ state: after });
  }

  /**
   * Terapkan fields + ekspansi lengkap: bangun ulang cube/layout mode data,
   * render, lalu jadwalkan persistensi.
   */
  #commitState(
    fields: readonly PivotField<T>[] | undefined,
    expansion: PivotExpansionState,
  ): void {
    if (this.#destroyed) return;
    const before = this.#buildState();
    const rebuilt = rebuildForFields(this.#options, this.#cube, fields);
    this.#options = rebuilt.options;
    this.#cube = rebuilt.cube;
    this.#expansion = expansion;
    this.#render();
    this.#persist();
    this.#finishStateMutation(before);
  }

  /** Ubah state ekspansi langsung (tanpa event) lalu render + persist. */
  #changeExpansion(expansion: PivotExpansionState): void {
    if (this.#destroyed) return;
    const before = this.#buildState();
    this.#expansion = expansion;
    this.#render();
    this.#persist();
    this.#finishStateMutation(before);
  }

  /**
   * Tambah/hapus satu path grup pada poros. Path non-grup, sudah sesuai, atau
   * pasca-destroy adalah no-op tanpa render/persist/event.
   */
  #changePathExpansion(
    axis: PivotExpansionAxis,
    path: readonly string[],
    expanded: boolean,
  ): void {
    const groups = axis === 'row' ? this.#rowGroups : this.#columnGroups;
    const next = setGroupExpanded(this.#expansion, groups, {
      axis,
      path,
      expanded,
    });
    if (next !== null) this.#changeExpansion(next);
  }

  /**
   * Setelah layout menyusut, sel aktif hasil anchor bisa berada di luar window.
   * Geser scroll hanya bila target benar-benar berbeda, supaya toggle tidak
   * memicu render tambahan yang tidak perlu.
   */
  #keepActiveVisible(): void {
    keepActiveCellVisible(
      this.#navigation,
      this.#active,
      this.#scrollElement(),
      (cell, scroll) => this.#commit(cell, scroll),
    );
  }

  /**
   * Terapkan field baru dari chooser (PV-013 bagian 3): perbarui state fields,
   * bangun ulang cube + layout dari `data`, lalu render ulang. State ekspansi,
   * scroll, dan sel aktif dipertahankan sebanyak mungkin; layout eksplisit
   * lama dibuang karena tidak lagi cocok dengan cube baru. `onFieldsChange`
   * dipanggil setelah grid berhasil dirender.
   */
  #applyFields(fields: readonly PivotField<T>[]): void {
    if (this.#destroyed || this.#options.data === undefined) return;
    const before = this.#buildState();
    const rebuilt = rebuildForFields(this.#options, this.#cube, fields);
    this.#options = rebuilt.options;
    this.#cube = rebuilt.cube;
    this.#render();
    // Simpan payload lengkap setelah fields/ekspansi hasil prune stabil; jangan
    // menimpa fields tersimpan dengan daftar kosong.
    this.#persist();
    this.#options.onFieldsChange?.(fields);
    this.#finishStateMutation(before);
  }

  /** Setter `option(name, value)`; opsi tak dikenal diabaikan aman. */
  #setOption<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): void {
    if (this.#destroyed) return;
    if (this.#setStructuralOption(name, value)) return;
    if (this.#setLifecycleOption(name, value)) return;
    // Callback dan opsi yang belum didukung: simpan nilainya saja.
    this.#options = {
      ...this.#options,
      [name]: value,
    } as PivotGridViewOptions<T>;
    // onCellPrepared harus diterapkan ke sel yang sudah ada; callback lain
    // cukup menunggu interaksi/render berikutnya.
    if (name === 'onCellPrepared') this.#render();
  }

  #setStructuralOption<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): boolean {
    switch (name) {
      case 'fields':
        this.#setFieldsOption(value as readonly PivotField<T>[]);
        return true;
      case 'dataSource':
        this.#setDataSourceOption(
          value as PivotDataSourceInput<T> | PivotStore,
        );
        return true;
      case 'expandAll':
        this.#setExpandAllOption(value as boolean | undefined);
        return true;
      case 'showGrandTotals':
      case 'grandTotalsPosition':
      case 'showSubtotals':
        this.#setLayoutOption(name, value);
        return true;
      default:
        return false;
    }
  }

  #setLifecycleOption<K extends keyof PivotGridOptions<T>>(
    name: K,
    value: PivotGridOptions<T>[K],
  ): boolean {
    switch (name) {
      case 'rowHeaderWidth':
      case 'columnHeaderHeight':
        this.#options = {
          ...this.#options,
          [name]: value,
        } as PivotGridViewOptions<T>;
        this.#render();
        return true;
      case 'cellTemplate':
        this.#options = {
          ...this.#options,
          cellTemplate: value as PivotGridViewOptions<T>['cellTemplate'],
        };
        this.#render();
        return true;
      case 'locale':
        // Locale memengaruhi teks sel terformat + atribut `lang` root.
        this.#options = {
          ...this.#options,
          locale: value as PivotGridViewOptions<T>['locale'],
        };
        this.#render();
        return true;
      case 'fieldChooser':
        this.#options = {
          ...this.#options,
          fieldChooser: value as PivotGridViewOptions<T>['fieldChooser'],
        };
        if (this.#updateDepth === 0) this.#chooser.sync();
        return true;
      case 'stateStoring':
        this.#options = {
          ...this.#options,
          stateStoring: value as PivotGridViewOptions<T>['stateStoring'],
        };
        this.#persistence?.dispose();
        this.#persistence = createExpansionPersistence(
          this.#options.stateStoring,
        );
        return true;
      default:
        return false;
    }
  }

  #mutateState(mutate: () => void): void {
    const before = this.#buildState();
    mutate();
    this.#render();
    this.#finishStateMutation(before);
  }

  #setFieldsOption(fields: readonly PivotField<T>[]): void {
    this.#mutateState(() => {
      const nextFields = [...fields];
      this.#fieldDefinitions = nextFields;
      const rebuilt = rebuildForFields(this.#options, this.#cube, nextFields);
      this.#options = rebuilt.options;
      this.#cube = rebuilt.cube;
    });
  }

  #setDataSourceOption(value: PivotDataSourceInput<T> | PivotStore): void {
    if (!Array.isArray(value)) {
      // DataStore/PivotStore remote belum didukung renderer; simpan saja.
      this.#options = { ...this.#options, dataSource: value };
      return;
    }
    this.#mutateState(() => {
      const data = value as readonly T[];
      const options = { ...this.#options, dataSource: data, data };
      const rebuilt = rebuildForFields(options, this.#cube, options.fields);
      this.#options = rebuilt.options;
      this.#cube = rebuilt.cube;
    });
  }

  #setExpandAllOption(value: boolean | undefined): void {
    this.#mutateState(() => {
      this.#options = { ...this.#options, expandAll: value };
      if (value === false) {
        this.#expansion = collapsedExpansion();
        return;
      }
      // `true`/`undefined` = buka semua grup. Bila indeks grup sudah ada,
      // pakai daftar konkret agar menang atas `layoutOptions` eksplisit.
      const rows = this.#rowGroups;
      const columns = this.#columnGroups;
      this.#expansion =
        rows === null || columns === null
          ? allExpandedExpansion()
          : { rows: new Map(rows), columns: new Map(columns) };
    });
  }

  #setLayoutOption(name: PivotPublicLayoutOption, value: unknown): void {
    this.#mutateState(() => {
      this.#options = withLayoutOption(
        this.#options,
        name,
        value as PivotGridOptions<T>[PivotPublicLayoutOption],
      );
    });
  }

  #handleCellClick(cell: HTMLElement): void {
    const handler = this.#options.onCellClick;
    const layout = this.#layout;
    if (handler === undefined || layout === null) return;
    const position = readCellPosition(cell);
    if (position === null) return;
    const row = layout.rows[position.row];
    const column = layout.columns[position.column];
    if (row === undefined || column === undefined) return;
    const measureId = this.#options.measure ?? this.#cube.measures[0]?.id;
    const raw =
      measureId === undefined
        ? undefined
        : this.#cube.getCell(row.path, column.path)?.values[measureId];
    const event: PivotCellClickEvent<T> = {
      rowPath: [...row.path],
      columnPath: [...column.path],
      value: raw === undefined ? null : raw,
      rowData: collectRowData(
        this.#options.data,
        this.#options.fields,
        row.path,
      ),
      cancel: () => undefined,
    };
    handler(event);
  }

  /** Delegasi klik sel data + header expandable; header lain diabaikan. */
  #onClick = (event: MouseEvent): void => {
    if (this.#destroyed) return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const cell = target.closest<HTMLElement>('[role="gridcell"]');
    if (cell !== null && this.element.contains(cell)) {
      this.#handleCellClick(cell);
      return;
    }
    const header = target.closest<HTMLElement>(
      '[data-pivot-expandable="true"]',
    );
    if (header === null || !this.element.contains(header)) return;
    const axis = header.dataset['pivotAxis'];
    if (axis !== 'row' && axis !== 'column') return;
    const path = parsePivotPath(header.dataset['pivotPath']);
    if (path === null) return;
    this.#toggle(axis, path);
  };
}

/** Buat renderer PivotGrid dan pasang root grid ke `container`. */
export function createPivotGridView<T>(
  options: PivotGridViewOptions<T>,
): PivotGridView<T> {
  return new PivotGridViewImpl(options);
}

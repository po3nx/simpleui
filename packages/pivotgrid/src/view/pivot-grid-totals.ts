import type {
  PivotHeaderCell,
  PivotLayoutNode,
  PivotLayoutNodeKind,
} from '../model/layout.js';

/**
 * Penanda total PivotGrid (PV-012) — modul internal.
 *
 * Satu tempat untuk kelas CSS pembeda baris/header/sel total, diturunkan dari
 * `kind` node layout dan dipakai stylesheet `src/styles/pivot-grid.css` (bukan
 * mengandalkan `data-*` saja).
 *
 * Aturan yang dipegang:
 * - Teks yang terlihat TIDAK diubah. Subtotal tetap menampilkan `memberKey`;
 *   grand total tetap menampilkan label opsi (`grandTotalLabel`).
 * - Nama aksesibel header (termasuk konteks hierarki + subtotal/grand total)
 *   dipusatkan di `pivot-grid-a11y-labels.ts` sejak PV-021 bagian 1; modul ini
 *   hanya menyediakan kelas visual dan label kelas total.
 * - Total TIDAK dipin/sticky: modul ini hanya memberi kelas visual, tanpa
 *   menyentuh posisi. Sticky tetap milik header (lihat `pivot-grid-scroll.ts`).
 *
 * Modul ini tidak diekspor dari `src/index.ts` dan tidak mengubah
 * `api/types.ts`.
 */

/** Kelas baris body menurut `kind` node poros baris. */
const ROW_TOTAL_CLASS: Partial<Record<PivotLayoutNodeKind, string>> = {
  subtotal: 'sui-pivot__row--subtotal',
  'grand-total': 'sui-pivot__row--grand-total',
};

/** Kelas sel header menurut `kind` node header. */
const HEADER_TOTAL_CLASS: Partial<Record<PivotLayoutNodeKind, string>> = {
  subtotal: 'sui-pivot__header-cell--subtotal',
  'grand-total': 'sui-pivot__header-cell--grand-total',
};

/** Kelas baris body: dasar + penanda total bila node baris total. */
export function totalRowClassName(kind: PivotLayoutNodeKind): string {
  const totalClass = ROW_TOTAL_CLASS[kind];
  return totalClass === undefined
    ? 'sui-pivot__row'
    : `sui-pivot__row ${totalClass}`;
}

/** Kelas sel header: dasar + penanda total bila kind sel total. */
export function totalHeaderClassName(cell: PivotHeaderCell): string {
  const totalClass = HEADER_TOTAL_CLASS[cell.kind];
  return totalClass === undefined
    ? 'sui-pivot__header-cell'
    : `sui-pivot__header-cell ${totalClass}`;
}

/**
 * Kelas sel data: `--row-total`/`--column-total` menentukan arah border batas,
 * `--total` penanda umum, dan `--grand-total` penekanan saat salah satu poros
 * grand total. Sel perpotongan total x total membawa `--row-total` dan
 * `--column-total` sekaligus, sehingga batas atas dan kiri sama-sama tebal.
 */
export function totalDataCellClassName(
  row: PivotLayoutNode,
  column: PivotLayoutNode,
): string {
  const classes = ['sui-pivot__cell'];
  const rowTotal = row.kind !== 'member';
  const columnTotal = column.kind !== 'member';
  if (rowTotal) classes.push('sui-pivot__cell--row-total');
  if (columnTotal) classes.push('sui-pivot__cell--column-total');
  if (rowTotal || columnTotal) classes.push('sui-pivot__cell--total');
  if (row.kind === 'grand-total' || column.kind === 'grand-total') {
    classes.push('sui-pivot__cell--grand-total');
  }
  return classes.join(' ');
}

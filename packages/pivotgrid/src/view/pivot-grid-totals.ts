import type {
  PivotHeaderCell,
  PivotLayoutNode,
  PivotLayoutNodeKind,
} from '../model/layout.js';

/**
 * Penanda total PivotGrid (PV-012) — modul internal.
 *
 * Satu tempat untuk dua hal yang sama-sama diturunkan dari `kind` node layout:
 * - kelas CSS pembeda baris/header/sel total, dipakai stylesheet
 *   `src/styles/pivot-grid.css` (bukan mengandalkan `data-*` saja),
 * - nama aksesibel header total.
 *
 * Aturan yang dipegang:
 * - Teks yang terlihat TIDAK diubah. Subtotal tetap menampilkan `memberKey`;
 *   grand total tetap menampilkan label opsi (`grandTotalLabel`).
 * - Subtotal hanya mendapat konteks lewat `aria-label` (`"<key> (subtotal)"`)
 *   supaya pembaca layar tidak mengumumkan key yang sama dengan baris data.
 * - Grand total memakai label yang sama dengan teks terlihat.
 * - Header member mengembalikan `undefined` sehingga tidak ada `aria-label`
 *   tambahan; nama tetap diambil dari teks.
 * - Total TIDAK dipin/sticky: modul ini hanya memberi kelas visual, tanpa
 *   menyentuh posisi. Sticky tetap milik header (lihat `pivot-grid-scroll.ts`).
 *
 * Modul ini tidak diekspor dari `src/index.ts` dan tidak mengubah
 * `api/types.ts`.
 */

/** Konteks nama aksesibel subtotal; teks yang terlihat tidak diubah. */
const SUBTOTAL_ARIA_SUFFIX = ' (subtotal)';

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
 * Nama aksesibel header total. Subtotal diberi konteks "(subtotal)"; grand
 * total memakai label opsi yang sama dengan teks terlihat. Header member
 * mengembalikan `undefined` (tanpa `aria-label`).
 */
export function totalHeaderAriaLabel(
  cell: PivotHeaderCell,
  grandTotalLabel: string,
): string | undefined {
  if (cell.kind === 'subtotal') {
    return `${cell.memberKey}${SUBTOTAL_ARIA_SUFFIX}`;
  }
  if (cell.kind === 'grand-total') return grandTotalLabel;
  return undefined;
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

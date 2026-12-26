import type { PivotHeaderCell } from '../model/layout.js';

/**
 * Nama aksesibel header + pesan pengumuman ekspansi PivotGrid (PV-021 bagian
 * 1) — modul internal.
 *
 * Hierarki header TIDAK memakai `aria-level`/`aria-posinset`/`aria-setsize`:
 * atribut itu tidak valid pada `role="row"`/sel di dalam `role="grid"` (hanya
 * berlaku untuk pola treegrid/row pada treegrid), dan mengubah root menjadi
 * `treegrid` akan mengubah semantik grid data menjadi pohon. Konteks hierarki
 * disampaikan lewat `aria-label` yang valid pada `rowheader`/`columnheader`:
 * path field+member dari akar sampai sel, ditambah level (dan penanda
 * subtotal). Teks yang terlihat tetap `memberKey`/label grand total.
 *
 * `aria-sort` sengaja TIDAK dipasang: PivotGrid tidak punya sorting kolom
 * interaktif; `sortOrder` sebuah field hanya mengurutkan member pada level
 * field itu di dalam poros, bukan mengurutkan data berdasarkan kolom header.
 * Memasang `aria-sort` pada header grup akan mengklaim satu kolom terurut
 * padahal yang diurutkan adalah daftar member. Tidak ada kontrol/indikator
 * sort visual yang bisa dirujuk, jadi nilai ARIA itu tidak dipaksakan.
 */

/** Bentuk minimal field yang dibutuhkan label (id + caption). */
export interface PivotA11yField {
  readonly id: string;
  readonly caption: string;
}

const BLANK_MEMBER = '(kosong)';
const GRAND_TOTAL_FALLBACK = 'Grand total';

function captionOf(
  field: PivotA11yField | undefined,
  fallbackId: string,
): string {
  const caption = field?.caption.trim();
  return caption !== undefined && caption.length > 0 ? caption : fallbackId;
}

function displayMember(member: string): string {
  return member === '' ? BLANK_MEMBER : member;
}

/**
 * Field untuk satu segmen path: segmen terakhir dicocokkan lewat `fieldId` sel
 * (aman untuk layout eksplisit), segmen induk lewat indeks levelnya.
 */
function fieldForSegment(
  fields: readonly PivotA11yField[] | undefined,
  segmentIndex: number,
  cellFieldId: string | undefined,
): PivotA11yField | undefined {
  if (cellFieldId !== undefined) {
    return fields?.find((candidate) => candidate.id === cellFieldId);
  }
  return fields?.[segmentIndex];
}

/** Label satu segmen path: `Field: member` dengan fallback id/level. */
function segmentLabel(
  fields: readonly PivotA11yField[] | undefined,
  member: string,
  segmentIndex: number,
  cellFieldId: string | undefined,
): string {
  const field = fieldForSegment(fields, segmentIndex, cellFieldId);
  const fallbackId = field?.id ?? cellFieldId ?? `Level ${segmentIndex + 1}`;
  return `${captionOf(field, fallbackId)}: ${displayMember(member)}`;
}

/**
 * Nama aksesibel sel header: path hierarki (`Field: member / Field: member`),
 * level, dan penanda subtotal. Grand total memakai label opsinya apa adanya
 * (tidak punya level hierarki). `aria-sort` tidak pernah ditambahkan di sini.
 */
export function pivotHeaderAccessibleName(
  cell: PivotHeaderCell,
  fields: readonly PivotA11yField[] | undefined,
  grandTotalLabel: string,
): string {
  if (cell.kind === 'grand-total')
    return grandTotalLabel || GRAND_TOTAL_FALLBACK;
  const path = cell.path.length > 0 ? cell.path : [cell.memberKey];
  const lastIndex = path.length - 1;
  const parts = path.map((member, index) =>
    segmentLabel(
      fields,
      member,
      index,
      index === lastIndex ? cell.fieldId : undefined,
    ),
  );
  const level = `tingkat ${cell.depth}`;
  const suffix =
    cell.kind === 'subtotal' ? `(subtotal, ${level})` : `(${level})`;
  return `${parts.join(' / ')} ${suffix}`;
}

/**
 * Pesan live region setelah toggle ekspansi UI berhasil. Memuat path
 * field+member dan level agar grup bernama sama pada level berbeda dapat
 * dibedakan; semua segmen memakai field poros pada indeks levelnya.
 */
export function pivotExpansionMessage(
  fields: readonly PivotA11yField[] | undefined,
  path: readonly string[],
  expanded: boolean,
): string {
  const parts = path.map((member, index) => {
    const field = fields?.[index];
    const fallbackId = field?.id ?? `Level ${index + 1}`;
    return `${captionOf(field, fallbackId)}: ${displayMember(member)}`;
  });
  const subject = parts.length > 0 ? parts.join(' / ') : '';
  const level = `(tingkat ${path.length})`;
  const action = expanded ? 'diperluas' : 'diciutkan';
  return `${subject} ${level} ${action}`.trim();
}

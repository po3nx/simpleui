import type { ColumnState } from './columns.js';

/**
 * Derivasi kolom view DataGrid (DG-097).
 *
 * Satu-satunya tempat aturan berikut dinyatakan: kolom seleksi selalu paling
 * depan, kolom tersembunyi dikecualikan, dan urutan kolom sumber tidak berubah.
 * Modul ini murni (tidak memutasi input) dan internal — tidak diekspor dari
 * `src/index.ts`.
 */

export interface ColumnViewSources<T = unknown> {
  /** Semua kolom sumber terkini, termasuk yang sedang disembunyikan. */
  readonly columns: readonly ColumnState<T>[];
  /** Id kolom yang disembunyikan lewat opsi/column chooser. */
  readonly hidden: ReadonlySet<string>;
  /** Kolom seleksi yang sudah dinormalisasi, atau undefined. */
  readonly selectionColumn?: ColumnState<T> | undefined;
}

/**
 * Kolom yang lolos filter hidden. Urutan input dipertahankan dan input tidak
 * dimutasi; bila tidak ada yang tersembunyi, daftar asli dikembalikan.
 */
export function visibleColumns<T = unknown>(
  columns: readonly ColumnState<T>[],
  hidden: ReadonlySet<string>,
): readonly ColumnState<T>[] {
  if (hidden.size === 0) return columns;
  return columns.filter((column) => !hidden.has(column.id));
}

/**
 * Kolom yang dapat dipilih di panel column chooser. Kolom seleksi bukan kolom
 * data sehingga tidak pernah ditawarkan untuk disembunyikan.
 */
export function choosableColumns<T = unknown>(
  columns: readonly ColumnState<T>[],
  selectionColumnId: string,
): readonly ColumnState<T>[] {
  return columns.filter((column) => column.id !== selectionColumnId);
}

/**
 * Daftar kolom untuk render view/header: kolom seleksi di depan diikuti kolom
 * yang tidak tersembunyi, dengan urutan sumber yang sama.
 */
export function deriveColumnView<T = unknown>(
  sources: ColumnViewSources<T>,
): readonly ColumnState<T>[] {
  const visible = visibleColumns(sources.columns, sources.hidden);
  return sources.selectionColumn
    ? [sources.selectionColumn, ...visible]
    : visible;
}

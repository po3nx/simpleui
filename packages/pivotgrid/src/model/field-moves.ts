import type { PivotField, PivotFieldArea } from '../api/types.js';

import { validatePivotFields, type PivotFieldIssue } from './fields.js';

/**
 * Transformasi field PivotGrid (PV-013 bagian 1) — modul internal.
 *
 * Fungsi murni untuk memindah area, mengurutkan ulang, menyembunyikan, dan
 * menampilkan kembali field. Semua fungsi:
 * - tidak mengubah input: array keluaran selalu baru dan field yang dipindah
 *   selalu objek baru (`{ ...field, area }`),
 * - memvalidasi hasil lewat `validatePivotFields` (aturan batas level,
 *   jumlah measure, minimal satu measure, dan area dikenal tidak diduplikasi),
 * - mengembalikan hasil yang dapat diperiksa, bukan melempar:
 *   `{ ok: true, fields }` atau `{ ok: false, error }` dengan issue pertama.
 *
 * Urutan field per area mengikuti urutan field di array `PivotField[]`
 * (perilaku model field yang sudah ada). Memindah area menyisipkan field ke
 * akhir area tujuan; `targetIndex` memilih posisi akhir di area tujuan dan
 * dijepit ke rentang yang sah. Reorder hanya berlaku di dalam area yang sama.
 */

export type PivotFieldMoveResult<T = unknown> =
  | { readonly ok: true; readonly fields: readonly PivotField<T>[] }
  | { readonly ok: false; readonly error: PivotFieldIssue };

function missingField(fieldId: string): PivotFieldMoveResult<never> {
  return {
    ok: false,
    error: {
      code: 'SUI-PV-003',
      message: `Field "${fieldId}" tidak ditemukan.`,
      fieldId,
    },
  };
}

function findFieldIndex<T>(
  fields: readonly PivotField<T>[],
  fieldId: string,
): number {
  return fields.findIndex((field) => field.id === fieldId);
}

function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index)) return length;
  return Math.min(Math.max(Math.trunc(index), 0), length);
}

/** Salinan array tanpa perubahan, tetapi tetap divalidasi. */
function unchanged<T>(
  fields: readonly PivotField<T>[],
): PivotFieldMoveResult<T> {
  const [error] = validatePivotFields(fields);
  if (error) return { ok: false, error };
  return { ok: true, fields: [...fields] };
}

/**
 * Sisipkan field ke posisi `targetIndex` di antara field area tujuan. Bila
 * area tujuan belum punya field, field diletakkan di akhir array; bila
 * `targetIndex` di luar rentang, posisi dijepit.
 */
function insertField<T>(
  remaining: readonly PivotField<T>[],
  field: PivotField<T>,
  targetArea: PivotFieldArea,
  targetIndex: number | undefined,
): readonly PivotField<T>[] {
  const areaFields = remaining.filter((item) => item.area === targetArea);
  const slot =
    targetIndex === undefined
      ? areaFields.length
      : clampIndex(targetIndex, areaFields.length);
  const anchor = areaFields[slot];
  if (anchor) {
    const at = remaining.indexOf(anchor);
    return [...remaining.slice(0, at), field, ...remaining.slice(at)];
  }
  const last = areaFields[areaFields.length - 1];
  if (!last) return [...remaining, field];
  const at = remaining.indexOf(last) + 1;
  return [...remaining.slice(0, at), field, ...remaining.slice(at)];
}

function placeField<T>(
  fields: readonly PivotField<T>[],
  sourceIndex: number,
  moved: PivotField<T>,
  targetIndex: number | undefined,
): PivotFieldMoveResult<T> {
  const remaining = [
    ...fields.slice(0, sourceIndex),
    ...fields.slice(sourceIndex + 1),
  ];
  const candidate = insertField(remaining, moved, moved.area, targetIndex);
  const [error] = validatePivotFields(candidate);
  if (error) return { ok: false, error };
  return { ok: true, fields: candidate };
}

/**
 * Pindah field ke `targetArea` dan/atau ubah urutannya.
 *
 * - Beda area: field disisipkan di akhir area tujuan, atau di posisi
 *   `targetIndex` (indeks di area tujuan, dijepit).
 * - Area sama tanpa `targetIndex`: tidak ada perubahan urutan (salinan baru).
 * - Area sama dengan `targetIndex`: field dipindah ke posisi tersebut di area
 *   yang sama.
 *
 * Area tujuan yang tidak dikenal ditolak oleh validasi model. Memindahkan
 * measure terakhir keluar dari `data`, melebihi 10 level row+column, atau
 * melebihi 20 measure juga ditolak.
 */
export function movePivotField<T>(
  fields: readonly PivotField<T>[],
  fieldId: string,
  targetArea: PivotFieldArea,
  targetIndex?: number,
): PivotFieldMoveResult<T> {
  const sourceIndex = findFieldIndex(fields, fieldId);
  const field = fields[sourceIndex];
  if (!field) return missingField(fieldId);
  if (field.area === targetArea && targetIndex === undefined) {
    return unchanged(fields);
  }
  return placeField(
    fields,
    sourceIndex,
    { ...field, area: targetArea },
    targetIndex,
  );
}

/**
 * Geser field sejauh `offset` posisi di dalam areanya sendiri. Offset
 * dipotong ke bilangan bulat; hasil di luar batas area dijepit (no-op pada
 * posisi pertama/terakhir, tetap mengembalikan salinan array baru).
 */
export function reorderPivotField<T>(
  fields: readonly PivotField<T>[],
  fieldId: string,
  offset: number,
): PivotFieldMoveResult<T> {
  const sourceIndex = findFieldIndex(fields, fieldId);
  const field = fields[sourceIndex];
  if (!field) return missingField(fieldId);
  const areaFields = fields.filter((item) => item.area === field.area);
  const position = areaFields.indexOf(field);
  const step = Number.isFinite(offset) ? Math.trunc(offset) : 0;
  const target = Math.min(Math.max(position + step, 0), areaFields.length - 1);
  if (target === position) return unchanged(fields);
  return placeField(fields, sourceIndex, { ...field }, target);
}

/** Sembunyikan field: pembungkus tipis `movePivotField(..., 'hidden')`. */
export function hidePivotField<T>(
  fields: readonly PivotField<T>[],
  fieldId: string,
): PivotFieldMoveResult<T> {
  return movePivotField(fields, fieldId, 'hidden');
}

/**
 * Tampilkan field tersembunyi di area aktif. Pembungkus tipis
 * `movePivotField`; area `hidden` tidak sah sebagai tujuan tampil (ditolak
 * tipe), sehingga field disisipkan di akhir area tujuan.
 */
export function showPivotField<T>(
  fields: readonly PivotField<T>[],
  fieldId: string,
  area: Exclude<PivotFieldArea, 'hidden'>,
): PivotFieldMoveResult<T> {
  return movePivotField(fields, fieldId, area);
}

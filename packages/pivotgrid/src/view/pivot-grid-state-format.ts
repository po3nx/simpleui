import type { PivotField, PivotFieldArea } from '../api/types.js';
import { validatePivotFields } from '../model/fields.js';

/**
 * Format state tersimpan PivotGrid (PV-016 bagian 1) — internal.
 *
 * Modul ini hanya berisi fungsi murni untuk format payload state dan overlay
 * field; tidak menyentuh storage, renderer, maupun `src/api/types.ts`.
 *
 * Bentuk payload versi 1:
 * `{ version: 1, fields: [{ id, area, sortOrder?, filterValues?, visible? }],
 *    expandedRows, expandedColumns }`
 * - Urutan array `fields` adalah urutan field.
 * - `version` selain 1 ditolak (`null`), bukan dimigrasi diam-diam.
 * - Kompatibilitas mundur: payload lama tanpa properti `fields` tetap
 *   diterima dan berarti "state fields tidak tersimpan" (`fields` tidak ada
 *   pada hasil parse, bukan `[]`). `fields: []` sah dan berarti tidak ada
 *   overlay.
 * - Penulisan selalu memakai bentuk baru (properti `fields` selalu ada).
 *
 * Sanitasi/poisoning: parser memvalidasi penuh dan menolak seluruh payload
 * (`null`) bila ada yang salah — id harus string unik non-kosong dengan
 * panjang terbatas, area harus enum `PivotFieldArea`, `sortOrder` hanya
 * `'asc'`/`'desc'`, `filterValues` harus array nilai JSON primitif (string
 * terbatas, angka finite, boolean, null), `visible` harus boolean, jumlah
 * field dan filter values dibatasi, dan panjang JSON mentah dibatasi.
 * Properti asing (mis. `caption`, `dataField`, `format`, `calculateSummary`)
 * diabaikan sehingga tidak pernah diimpor dari storage.
 */

/** Versi format state tersimpan; hanya versi ini yang dipulihkan. */
export const PIVOT_STATE_VERSION = 1 as const;

/** Batas jumlah field pada payload tersimpan. */
export const MAX_STORED_PIVOT_FIELDS = 200;

/** Batas jumlah filter value per field pada payload tersimpan. */
export const MAX_STORED_FILTER_VALUES = 1000;

/** Panjang maksimum id field tersimpan. */
export const MAX_STORED_FIELD_ID_LENGTH = 200;

/** Panjang maksimum filter value bertipe string. */
export const MAX_STORED_FILTER_STRING_LENGTH = 1024;

/** Panjang maksimum JSON mentah yang mau diparse. */
export const MAX_STORED_STATE_LENGTH = 1_000_000;

const PIVOT_FIELD_AREAS: readonly PivotFieldArea[] = [
  'row',
  'column',
  'data',
  'filter',
  'hidden',
];

/**
 * State mutable satu field di storage. Metadata definisi (dataField, caption,
 * format, calculateSummary, dll.) sengaja tidak ada di sini.
 */
export interface StoredPivotFieldState {
  readonly id: string;
  readonly area: PivotFieldArea;
  readonly sortOrder?: 'asc' | 'desc';
  readonly filterValues?: readonly unknown[];
  readonly visible?: boolean;
}

/**
 * Payload state tersimpan versi 1. `fields` opsional hanya untuk kompatibilitas
 * mundur saat membaca; penulisan selalu menyertakan `fields`.
 */
export interface StoredPivotState {
  readonly version: 1;
  readonly fields?: readonly StoredPivotFieldState[];
  readonly expandedRows: readonly (readonly string[])[];
  readonly expandedColumns: readonly (readonly string[])[];
}

/** Hasil overlay field: field aktif baru dan id stored yang dibuang. */
export interface ApplyStoredFieldsResult<T = unknown> {
  readonly fields: readonly PivotField<T>[];
  readonly dropped: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPathArray(value: unknown): value is readonly string[] {
  if (!Array.isArray(value)) return false;
  for (const segment of value) {
    if (typeof segment !== 'string') return false;
  }
  return true;
}

/** Daftar path yang valid; `null` bila bentuknya salah. */
function parsePaths(value: unknown): readonly (readonly string[])[] | null {
  if (!Array.isArray(value)) return null;
  const paths: (readonly string[])[] = [];
  for (const path of value) {
    if (!isPathArray(path)) return null;
    paths.push([...path]);
  }
  return paths;
}

/** Apakah nilai cocok dengan nilai JSON primitif yang diizinkan. */
function isValidFilterValue(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.length <= MAX_STORED_FILTER_STRING_LENGTH;
  }
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'boolean' || value === null;
}

/** `undefined` = properti tidak ada; `null` = bentuknya tidak sah. */
function parseFilterValues(
  value: unknown,
): readonly unknown[] | null | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > MAX_STORED_FILTER_VALUES) {
    return null;
  }
  const values: unknown[] = [];
  for (const item of value) {
    if (!isValidFilterValue(item)) return null;
    values.push(item);
  }
  return values;
}

function parseFieldBasics(
  record: Record<string, unknown>,
): { id: string; area: PivotFieldArea } | null {
  const id = record['id'];
  if (
    typeof id !== 'string' ||
    id.length === 0 ||
    id.length > MAX_STORED_FIELD_ID_LENGTH
  ) {
    return null;
  }
  const area = record['area'];
  if (
    typeof area !== 'string' ||
    !PIVOT_FIELD_AREAS.includes(area as PivotFieldArea)
  ) {
    return null;
  }
  return { id, area: area as PivotFieldArea };
}

function parseFieldOptions(
  record: Record<string, unknown>,
): Pick<
  StoredPivotFieldState,
  'sortOrder' | 'filterValues' | 'visible'
> | null {
  const sortOrder = record['sortOrder'];
  if (sortOrder !== undefined && sortOrder !== 'asc' && sortOrder !== 'desc') {
    return null;
  }
  const filterValues = parseFilterValues(record['filterValues']);
  if (filterValues === null) return null;
  const visible = record['visible'];
  if (visible !== undefined && typeof visible !== 'boolean') return null;
  return {
    ...(sortOrder !== undefined ? { sortOrder } : {}),
    ...(filterValues !== undefined ? { filterValues } : {}),
    ...(visible !== undefined ? { visible } : {}),
  };
}

function parseStoredField(value: unknown): StoredPivotFieldState | null {
  if (!isRecord(value)) return null;
  const basics = parseFieldBasics(value);
  if (basics === null) return null;
  const options = parseFieldOptions(value);
  if (options === null) return null;
  return { id: basics.id, area: basics.area, ...options };
}

function parseFields(value: unknown): readonly StoredPivotFieldState[] | null {
  if (!Array.isArray(value) || value.length > MAX_STORED_PIVOT_FIELDS) {
    return null;
  }
  const fields: StoredPivotFieldState[] = [];
  const ids = new Set<string>();
  for (const item of value) {
    const field = parseStoredField(item);
    if (field === null || ids.has(field.id)) return null;
    ids.add(field.id);
    fields.push(field);
  }
  return fields;
}

/**
 * Parse payload JSON tersimpan dengan validasi penuh. `null` berarti data tidak
 * ada/terlalu besar, JSON rusak, versi berbeda, atau bentuknya salah. Payload
 * lama tanpa `fields` tetap diterima; `fields: []` juga sah.
 */
function parseStateObject(value: unknown): StoredPivotState | null {
  if (!isRecord(value)) return null;
  if (value['version'] !== PIVOT_STATE_VERSION) return null;
  const expandedRows = parsePaths(value['expandedRows']);
  const expandedColumns = parsePaths(value['expandedColumns']);
  if (expandedRows === null || expandedColumns === null) return null;
  const rawFields = value['fields'];
  if (rawFields === undefined) {
    return { version: PIVOT_STATE_VERSION, expandedRows, expandedColumns };
  }
  const fields = parseFields(rawFields);
  if (fields === null) return null;
  return {
    version: PIVOT_STATE_VERSION,
    fields,
    expandedRows,
    expandedColumns,
  };
}

export function parsePivotState(raw: string | null): StoredPivotState | null {
  if (raw === null || raw.length > MAX_STORED_STATE_LENGTH) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return parseStateObject(parsed);
}

/**
 * Validasi nilai `PivotState` runtime untuk `state(next)` renderer. Berbeda
 * dengan `parsePivotState`, properti `fields` WAJIB ada (bentuk `PivotState`
 * publik selalu membawanya) dan `version` harus 1. Aturan validasi field dan
 * path sama persis dengan payload tersimpan; nilai invalid menghasilkan `null`
 * sehingga pemanggil dapat menolak seluruh state tanpa mengubah apa pun.
 */
export function parsePivotStateInput(value: unknown): StoredPivotState | null {
  if (!isRecord(value) || value['fields'] === undefined) return null;
  return parseStateObject(value);
}

function serializeStoredField(
  field: StoredPivotFieldState,
): StoredPivotFieldState {
  return {
    id: field.id,
    area: field.area,
    ...(field.sortOrder !== undefined ? { sortOrder: field.sortOrder } : {}),
    ...(field.filterValues !== undefined
      ? { filterValues: [...field.filterValues] }
      : {}),
    ...(field.visible !== undefined ? { visible: field.visible } : {}),
  };
}

/**
 * Serialisasi state ke JSON bentuk baru. `fields` selalu ditulis (default `[]`
 * bila state tidak membawanya), dan array input disalin agar tidak dimutasi.
 */
export function serializePivotState(state: StoredPivotState): string {
  return JSON.stringify({
    version: PIVOT_STATE_VERSION,
    fields: (state.fields ?? []).map(serializeStoredField),
    expandedRows: state.expandedRows.map((path) => [...path]),
    expandedColumns: state.expandedColumns.map((path) => [...path]),
  });
}

/**
 * Ambil state mutable field aktif untuk ditulis ke storage. Hanya properti
 * yang boleh dipersistenkan (`id`, `area`, `sortOrder`, `filterValues`,
 * `visible`) yang disalin; metadata definisi (`dataField`, `caption`, `format`,
 * dll.) tidak pernah ikut tersimpan. `filterValues` disalin agar payload
 * tersimpan tidak berbagi array dengan definisi pemanggil.
 */
export function toStoredPivotFields<T>(
  fields: readonly PivotField<T>[],
): StoredPivotFieldState[] {
  return fields.map((field) => ({
    id: field.id,
    area: field.area,
    ...(field.sortOrder !== undefined ? { sortOrder: field.sortOrder } : {}),
    ...(field.filterValues !== undefined
      ? { filterValues: [...field.filterValues] }
      : {}),
    ...(field.visible !== undefined ? { visible: field.visible } : {}),
  }));
}

/**
 * Overlay state mutable field tersimpan ke definisi field aktif.
 *
 * - Hanya id yang ada di `definitions` yang dipakai; id lain masuk `dropped`.
 * - Urutan hasil: field yang dikenal mengikuti urutan `storedFields`, sisa
 *   definisi ditambahkan di akhir sesuai urutan definisi asli.
 * - Hanya area, urutan, `sortOrder`, `filterValues`, dan `visible` yang
 *   ditimpa; properti definisi lain (metadata) tidak pernah diubah.
 * - Entri stored dengan id duplikat: kemunculan pertama menang.
 * - Bila hasil overlay tidak lolos `validatePivotFields`, definisi asli
 *   dikembalikan (fallback aman) dan semua id yang sempat diterapkan masuk
 *   `dropped`. Bila definisi sendiri sudah tidak valid, validasi dilewati agar
 *   fungsi tetap murni dan tidak mengubah definisi.
 *
 * `storedFields === undefined` (payload lama tanpa `fields`) diperlakukan sama
 * dengan `[]`: definisi disalin apa adanya tanpa overlay.
 */
export function applyStoredFields<T>(
  definitions: readonly PivotField<T>[],
  storedFields: readonly StoredPivotFieldState[] | undefined,
): ApplyStoredFieldsResult<T> {
  const byId = new Map(definitions.map((field) => [field.id, field] as const));
  const applied = new Set<string>();
  const dropped = new Set<string>();
  const ordered: PivotField<T>[] = [];
  for (const stored of storedFields ?? []) {
    if (applied.has(stored.id)) continue;
    const definition = byId.get(stored.id);
    if (definition === undefined) {
      dropped.add(stored.id);
      continue;
    }
    applied.add(stored.id);
    ordered.push(overlayStoredField(definition, stored));
  }
  for (const definition of definitions) {
    if (!applied.has(definition.id)) ordered.push({ ...definition });
  }
  const candidateValid = validatePivotFields(ordered).length === 0;
  const definitionsValid = validatePivotFields(definitions).length === 0;
  if (candidateValid || !definitionsValid) {
    return { fields: ordered, dropped: [...dropped] };
  }
  return {
    fields: definitions.map((definition) => ({ ...definition })),
    dropped: [...new Set([...dropped, ...applied])],
  };
}

/**
 * Field aktif hasil overlay state tersimpan ke definisi dasar. Tanpa definisi
 * (mode cube murni tanpa opsi `fields`) state fields diabaikan dan field aktif
 * saat ini dipertahankan.
 */
export function applyPivotStateFields<T>(
  definitions: readonly PivotField<T>[] | undefined,
  current: readonly PivotField<T>[] | undefined,
  stored: readonly StoredPivotFieldState[] | undefined,
): readonly PivotField<T>[] | undefined {
  if (definitions === undefined) return current;
  return applyStoredFields(definitions, stored).fields;
}

function overlayStoredField<T>(
  definition: PivotField<T>,
  stored: StoredPivotFieldState,
): PivotField<T> {
  return {
    ...definition,
    area: stored.area,
    ...(stored.sortOrder !== undefined ? { sortOrder: stored.sortOrder } : {}),
    ...(stored.filterValues !== undefined
      ? { filterValues: [...stored.filterValues] }
      : {}),
    ...(stored.visible !== undefined ? { visible: stored.visible } : {}),
  };
}

/**
 * Buang path ekspansi yang bukan grup valid. `validGroups` adalah iterable path
 * grup yang sah (mis. `collectPivotGroups(layout.rowTree).values()`); urutan
 * dan kemunculan path masukan dipertahankan, path disalin, dan path yang tidak
 * menunjuk grup valid dibuang.
 */
export function pruneExpandedPaths(
  paths: readonly (readonly string[])[],
  validGroups: Iterable<readonly string[]>,
): readonly (readonly string[])[] {
  const validKeys = new Set<string>();
  for (const group of validGroups) validKeys.add(JSON.stringify(group));
  const kept: (readonly string[])[] = [];
  for (const path of paths) {
    if (validKeys.has(JSON.stringify(path))) kept.push([...path]);
  }
  return kept;
}

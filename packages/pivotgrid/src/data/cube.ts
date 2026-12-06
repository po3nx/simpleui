import { isDevMode } from '@simpleuijs/core';

import type { PivotErrorCode, PivotField } from '../api/types.js';
import {
  createPivotFieldModel,
  type PivotFieldModel,
} from '../model/fields.js';
import {
  filterPivotMembers,
  inferPivotDataType,
  isPivotBlank,
  sortPivotMembers,
} from '../model/members.js';
import { encodePivotPath, pivotCellKey } from '../security/path.js';
import {
  accumulateMeasure,
  createMeasureAccumulator,
  finalizeMeasure,
  summaryTypeOf,
  type MeasureAccumulator,
} from './aggregation.js';

/**
 * Cube builder sparse PivotGrid (PV-005).
 *
 * Satu lintasan atas data sumber mengisi sel untuk setiap kombinasi prefix path
 * baris × prefix path kolom. Prefix penuh menjadi sel data, prefix sebagian
 * menjadi subtotal, dan prefix kosong menjadi grand total — semuanya dihitung
 * saat build (README §4.2), bukan saat render.
 *
 * Hanya kombinasi yang benar-benar muncul di data yang disimpan; tidak ada
 * matriks padat. Batas `maxCells` mencegah data adversarial meledakkan memori.
 */

/** Batas sel unik sesuai target memori README §4.2. */
export const DEFAULT_MAX_PIVOT_CELLS = 1_000_000;

export interface PivotCubeCell {
  /** Path baris; array kosong berarti grand total baris. */
  readonly rowPath: readonly string[];
  /** Path kolom; array kosong berarti grand total kolom. */
  readonly columnPath: readonly string[];
  /** Nilai akhir per measure (id field area `data`). */
  readonly values: Readonly<Record<string, number | null>>;
  /** Jumlah baris sumber yang menyumbang sel ini. */
  readonly count: number;
}

export interface PivotCube<T = unknown> {
  readonly cells: ReadonlyMap<string, PivotCubeCell>;
  readonly rowFields: readonly PivotField<T>[];
  readonly columnFields: readonly PivotField<T>[];
  readonly measures: readonly PivotField<T>[];
  /**
   * Member unik per field baris. Default (tanpa `sortOrder`/`filterValues`)
   * urut kemunculan pertama; sort/filter mengikuti konfigurasi field.
   */
  readonly rowMembers: ReadonlyMap<string, readonly string[]>;
  /**
   * Member unik per field kolom. Default (tanpa `sortOrder`/`filterValues`)
   * urut kemunculan pertama; sort/filter mengikuti konfigurasi field.
   */
  readonly columnMembers: ReadonlyMap<string, readonly string[]>;
  readonly grandTotal: PivotCubeCell;
  getCell(
    rowPath: readonly string[],
    columnPath: readonly string[],
  ): PivotCubeCell | undefined;
}

export interface BuildPivotCubeOptions {
  /** Batas sel unik; default `DEFAULT_MAX_PIVOT_CELLS`. */
  readonly maxCells?: number;
}

export class PivotCubeError extends Error {
  readonly code: PivotErrorCode;

  constructor(code: PivotErrorCode, message: string) {
    super(message);
    this.name = 'PivotCubeError';
    this.code = code;
  }
}

interface MutableCell {
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  count: number;
  readonly measures: Map<string, MeasureAccumulator>;
}

/** Identitas member yang deterministik dan aman untuk kunci cube. */
function memberKey(value: unknown): string {
  if (isPivotBlank(value)) return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  }
  return String(value);
}

function readField<T extends object>(row: T, field: PivotField<T>): unknown {
  const dataField = field.dataField ?? field.id;
  return (row as Record<string, unknown>)[dataField];
}

function isFieldModel<T>(
  input: readonly PivotField<T>[] | PivotFieldModel<T>,
): input is PivotFieldModel<T> {
  return !Array.isArray(input) && 'byId' in input;
}

function prefixes(path: readonly string[]): readonly (readonly string[])[] {
  const result: (readonly string[])[] = [];
  for (let index = 0; index <= path.length; index += 1) {
    result.push(path.slice(0, index));
  }
  return result;
}

/**
 * Member unik per field, urut kemunculan pertama.
 *
 * Setiap key menyimpan nilai mentah pertama yang menghasilkannya. Dedupe tetap
 * per key, jadi `null`, `undefined`, dan `''` (semuanya key `''`) tetap satu
 * member. Nilai mentah dipakai agar sorting/filtering PV-007 berjalan pada tipe
 * asli data, bukan pada bentuk string key — mis. `filterValues: [2024]` cocok
 * dengan angka `2024`, sedangkan key-nya `"2024"`.
 */
class MemberTracker {
  readonly #fields: readonly PivotField<unknown>[];
  readonly #members = new Map<string, Map<string, unknown>>();

  constructor(fields: readonly PivotField<unknown>[]) {
    this.#fields = fields;
    for (const field of fields) {
      this.#members.set(field.id, new Map());
    }
  }

  collect(path: readonly string[], rawValues: readonly unknown[]): void {
    this.#fields.forEach((field, index) =>
      this.#add(field.id, path[index] ?? '', rawValues[index]),
    );
  }

  snapshot(): ReadonlyMap<string, readonly string[]> {
    const snapshot = new Map<string, readonly string[]>();
    for (const field of this.#fields) {
      const members = this.#members.get(field.id);
      if (!members) continue;
      const rawValues = [...members.values()];
      const filtered = filterPivotMembers(rawValues, field.filterValues);
      // Sort hanya saat diminta: tanpa `sortOrder`, urutan kemunculan pertama
      // wajib dipertahankan (perilaku default PV-005).
      const ordered =
        field.sortOrder === undefined
          ? filtered
          : sortPivotMembers(filtered, {
              desc: field.sortOrder === 'desc',
              dataType: field.dataType ?? inferPivotDataType(rawValues),
            });
      snapshot.set(
        field.id,
        ordered.map((value) => memberKey(value)),
      );
    }
    return snapshot;
  }

  #add(fieldId: string, key: string, raw: unknown): void {
    const members = this.#members.get(fieldId);
    if (!members || members.has(key)) return;
    members.set(key, raw);
  }
}

class CubeBuilder<T extends object> {
  readonly #model: PivotFieldModel<T>;
  readonly #maxCells: number;
  readonly #customMeasures: ReadonlySet<string>;
  readonly #devMode = isDevMode();
  readonly #cells = new Map<string, MutableCell>();
  readonly #warned = new Set<string>();
  readonly #rowMembers: MemberTracker;
  readonly #columnMembers: MemberTracker;

  constructor(model: PivotFieldModel<T>, maxCells: number) {
    this.#model = model;
    this.#maxCells = maxCells;
    this.#customMeasures = new Set(
      model.measures
        .filter(
          (field) => summaryTypeOf(field as PivotField<unknown>) === 'custom',
        )
        .map((field) => field.id),
    );
    this.#rowMembers = new MemberTracker(
      model.rows as readonly PivotField<unknown>[],
    );
    this.#columnMembers = new MemberTracker(
      model.columns as readonly PivotField<unknown>[],
    );
  }

  build(rows: readonly T[]): PivotCube<T> {
    // Grand total selalu ada agar `grandTotal` bertipe non-undefined.
    this.#ensureCell([], []);
    for (const row of rows) this.#aggregate(row);
    const finalized = this.#finalizeCells();
    return this.#toCube(finalized);
  }

  #aggregate(row: T): void {
    const rowValues = this.#model.rows.map((field) => readField(row, field));
    const columnValues = this.#model.columns.map((field) =>
      readField(row, field),
    );
    const rowPath = rowValues.map((value) => memberKey(value));
    const columnPath = columnValues.map((value) => memberKey(value));
    this.#rowMembers.collect(rowPath, rowValues);
    this.#columnMembers.collect(columnPath, columnValues);

    const rowKeys = prefixes(rowPath).map((path) => encodePivotPath(path));
    const columnKeys = prefixes(columnPath).map((path) =>
      encodePivotPath(path),
    );
    rowKeys.forEach((_rowKey, rowIndex) => {
      columnKeys.forEach((_columnKey, columnIndex) => {
        const cell = this.#ensureCell(
          rowPath.slice(0, rowIndex),
          columnPath.slice(0, columnIndex),
        );
        cell.count += 1;
        this.#accumulateCell(cell, row);
      });
    });
  }

  #accumulateCell(cell: MutableCell, row: T): void {
    for (const measure of this.#model.measures) {
      const accumulator = cell.measures.get(measure.id);
      if (!accumulator) continue;
      const raw = readField(row, measure);
      const accepted = accumulateMeasure(accumulator, raw);
      this.#warnNonFinite(measure.id, raw, accepted);
    }
  }

  #warnNonFinite(fieldId: string, raw: unknown, accepted: boolean): void {
    if (!this.#devMode || accepted) return;
    if (raw === null || raw === undefined) return;
    if (this.#warned.has(fieldId)) return;
    this.#warned.add(fieldId);
    console.warn(
      `[PivotGrid] Nilai non-finite pada measure "${fieldId}" dinormalisasi ke null.`,
    );
  }

  #ensureCell(rowPath: string[], columnPath: string[]): MutableCell {
    const key = pivotCellKey(rowPath, columnPath);
    const existing = this.#cells.get(key);
    if (existing) return existing;
    if (this.#cells.size >= this.#maxCells) {
      throw new PivotCubeError(
        'SUI-PV-004',
        `Cube melebihi batas ${this.#maxCells} sel.`,
      );
    }
    const measures = new Map<string, MeasureAccumulator>();
    for (const measure of this.#model.measures) {
      measures.set(
        measure.id,
        createMeasureAccumulator({
          collectValues: this.#customMeasures.has(measure.id),
        }),
      );
    }
    const cell: MutableCell = { rowPath, columnPath, count: 0, measures };
    this.#cells.set(key, cell);
    return cell;
  }

  #valuesFor(cell: MutableCell): Readonly<Record<string, number | null>> {
    const values: Record<string, number | null> = Object.create(null);
    for (const measure of this.#model.measures) {
      const accumulator = cell.measures.get(measure.id);
      values[measure.id] = accumulator
        ? finalizeMeasure(measure as PivotField<unknown>, accumulator)
        : null;
    }
    return values;
  }

  #finalizeCells(): Map<string, PivotCubeCell> {
    const finalized = new Map<string, PivotCubeCell>();
    this.#cells.forEach((cell, key) => {
      finalized.set(key, {
        rowPath: cell.rowPath,
        columnPath: cell.columnPath,
        values: this.#valuesFor(cell),
        count: cell.count,
      });
    });
    return finalized;
  }

  #toCube(finalized: Map<string, PivotCubeCell>): PivotCube<T> {
    const empty: PivotCubeCell = {
      rowPath: [],
      columnPath: [],
      values: Object.create(null) as Readonly<Record<string, number | null>>,
      count: 0,
    };
    // `sortOrder`/`filterValues` selalu diterapkan pada daftar member tanpa
    // melihat `allowSorting`/`allowFiltering`: flag itu mengatur interaksi
    // pengguna di renderer (PV-010), bukan konfigurasi data cube. Filter hanya
    // menyaring daftar member; sel, subtotal, dan grand total tidak berubah.
    return {
      cells: finalized,
      rowFields: this.#model.rows,
      columnFields: this.#model.columns,
      measures: this.#model.measures,
      rowMembers: this.#rowMembers.snapshot(),
      columnMembers: this.#columnMembers.snapshot(),
      grandTotal: finalized.get(pivotCellKey([], [])) ?? empty,
      getCell(rowPath, columnPath) {
        return finalized.get(pivotCellKey(rowPath, columnPath));
      },
    };
  }
}

export function buildPivotCube<T extends object>(
  rows: readonly T[],
  fields: readonly PivotField<T>[] | PivotFieldModel<T>,
  options: BuildPivotCubeOptions = {},
): PivotCube<T> {
  const model = isFieldModel(fields) ? fields : createPivotFieldModel(fields);
  const maxCells = options.maxCells ?? DEFAULT_MAX_PIVOT_CELLS;
  if (!Number.isInteger(maxCells) || maxCells < 1) {
    throw new PivotCubeError(
      'SUI-PV-004',
      'maxCells harus bilangan bulat positif.',
    );
  }
  return new CubeBuilder(model, maxCells).build(rows);
}

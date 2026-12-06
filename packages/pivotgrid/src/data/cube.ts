import { isDevMode } from '@simpleuijs/core';

import type {
  PivotErrorCode,
  PivotField,
  PivotSummaryType,
} from '../api/types.js';
import {
  createPivotFieldModel,
  type PivotFieldModel,
} from '../model/fields.js';
import { isPivotBlank } from '../model/members.js';
import { encodePivotPath, pivotCellKey } from '../security/path.js';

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
  /** Member unik per field baris, urut kemunculan pertama di data. */
  readonly rowMembers: ReadonlyMap<string, readonly string[]>;
  /** Member unik per field kolom, urut kemunculan pertama di data. */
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

interface MeasureAccumulator {
  sum: number;
  count: number;
  min: number;
  max: number;
  /** Nilai mentah untuk `summaryType: 'custom'`; hanya diisi bila perlu. */
  values: unknown[] | null;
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

function numericValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function readField<T extends object>(row: T, field: PivotField<T>): unknown {
  const dataField = field.dataField ?? field.id;
  return (row as Record<string, unknown>)[dataField];
}

function summaryTypeOf(field: PivotField<unknown>): PivotSummaryType {
  return field.summaryType ?? 'sum';
}

function createAccumulator(collectValues: boolean): MeasureAccumulator {
  return {
    sum: 0,
    count: 0,
    min: Number.POSITIVE_INFINITY,
    max: Number.NEGATIVE_INFINITY,
    values: collectValues ? [] : null,
  };
}

function accumulate(
  accumulator: MeasureAccumulator,
  raw: unknown,
  numeric: number | null,
): void {
  if (numeric === null) return;
  accumulator.sum += numeric;
  accumulator.count += 1;
  if (numeric < accumulator.min) accumulator.min = numeric;
  if (numeric > accumulator.max) accumulator.max = numeric;
  accumulator.values?.push(raw);
}

type Finalizer = (accumulator: MeasureAccumulator) => number | null;

const FINALIZERS: Readonly<
  Record<'count' | 'sum' | 'avg' | 'min' | 'max', Finalizer>
> = {
  count: (accumulator) => accumulator.count,
  sum: (accumulator) => (accumulator.count === 0 ? null : accumulator.sum),
  avg: (accumulator) =>
    accumulator.count === 0 ? null : accumulator.sum / accumulator.count,
  min: (accumulator) => (accumulator.count === 0 ? null : accumulator.min),
  max: (accumulator) => (accumulator.count === 0 ? null : accumulator.max),
};

/**
 * Isolasi error penuh: kegagalan fungsi pengguna tidak boleh menjatuhkan build
 * cube (pelaporan detail ada di PV-018).
 */
function finalizeCustom(
  field: PivotField<unknown>,
  accumulator: MeasureAccumulator,
): number | null {
  if (!field.calculateSummary) return null;
  try {
    const result = field.calculateSummary(accumulator.values ?? []);
    return typeof result === 'number' && Number.isFinite(result)
      ? result
      : null;
  } catch {
    return null;
  }
}

function finalizeValue(
  field: PivotField<unknown>,
  accumulator: MeasureAccumulator,
): number | null {
  const type = summaryTypeOf(field);
  if (type === 'custom') return finalizeCustom(field, accumulator);
  return FINALIZERS[type](accumulator);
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

/** Member unik per field, urut kemunculan pertama. */
class MemberTracker {
  readonly #members = new Map<string, string[]>();
  readonly #seen = new Map<string, Set<string>>();

  constructor(fields: readonly PivotField<unknown>[]) {
    for (const field of fields) {
      this.#members.set(field.id, []);
      this.#seen.set(field.id, new Set());
    }
  }

  collect(
    fields: readonly PivotField<unknown>[],
    path: readonly string[],
  ): void {
    fields.forEach((field, index) => this.#add(field.id, path[index] ?? ''));
  }

  snapshot(): ReadonlyMap<string, readonly string[]> {
    return this.#members;
  }

  #add(fieldId: string, key: string): void {
    const seen = this.#seen.get(fieldId);
    if (!seen || seen.has(key)) return;
    seen.add(key);
    this.#members.get(fieldId)?.push(key);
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
    const rowPath = this.#model.rows.map((field) =>
      memberKey(readField(row, field)),
    );
    const columnPath = this.#model.columns.map((field) =>
      memberKey(readField(row, field)),
    );
    this.#rowMembers.collect(
      this.#model.rows as readonly PivotField<unknown>[],
      rowPath,
    );
    this.#columnMembers.collect(
      this.#model.columns as readonly PivotField<unknown>[],
      columnPath,
    );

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
      const numeric = numericValue(raw);
      this.#warnNonFinite(measure.id, raw, numeric);
      accumulate(accumulator, raw, numeric);
    }
  }

  #warnNonFinite(fieldId: string, raw: unknown, numeric: number | null): void {
    if (!this.#devMode || numeric !== null) return;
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
        createAccumulator(this.#customMeasures.has(measure.id)),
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
        ? finalizeValue(measure as PivotField<unknown>, accumulator)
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

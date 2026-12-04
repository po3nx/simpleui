import type {
  PivotDataType,
  PivotErrorCode,
  PivotField,
  PivotFieldArea,
  PivotSummaryType,
} from '../api/types.js';

/**
 * Field model PivotGrid (PV-004): normalisasi, validasi, sorting, dan filter
 * member. Murni tanpa DOM (README §4.1).
 */

export const MAX_PIVOT_LEVELS = 10;
export const MAX_PIVOT_MEASURES = 20;

export interface PivotFieldIssue {
  readonly code: PivotErrorCode;
  readonly message: string;
  readonly fieldId?: string;
}

export class PivotFieldError extends Error {
  readonly code: PivotErrorCode;
  readonly issues: readonly PivotFieldIssue[];

  constructor(issues: readonly PivotFieldIssue[]) {
    super(issues[0]?.message ?? 'Field PivotGrid tidak valid.');
    this.name = 'PivotFieldError';
    this.code = issues[0]?.code ?? 'SUI-PV-003';
    this.issues = issues;
  }
}

export interface PivotFieldModel<T = unknown> {
  readonly fields: readonly PivotField<T>[];
  readonly byId: ReadonlyMap<string, PivotField<T>>;
  readonly rows: readonly PivotField<T>[];
  readonly columns: readonly PivotField<T>[];
  readonly measures: readonly PivotField<T>[];
  readonly filters: readonly PivotField<T>[];
  readonly levelCount: number;
}

const AREAS: readonly PivotFieldArea[] = [
  'row',
  'column',
  'data',
  'filter',
  'hidden',
];
const SUMMARY_TYPES: readonly PivotSummaryType[] = [
  'sum',
  'count',
  'min',
  'max',
  'avg',
  'custom',
];
const DATA_TYPES: readonly PivotDataType[] = [
  'string',
  'number',
  'date',
  'boolean',
];

function issue(
  code: PivotErrorCode,
  message: string,
  fieldId?: string,
): PivotFieldIssue {
  return fieldId === undefined ? { code, message } : { code, message, fieldId };
}

/** id default dari dataField, lalu indeks agar tetap unik dan stabil. */
function resolveId(field: PivotField<unknown>, index: number): string {
  const candidate = field.id ?? field.dataField;
  return typeof candidate === 'string' && candidate.length > 0
    ? candidate
    : `field_${index}`;
}

function validateShape(
  field: PivotField<unknown>,
  id: string,
  index: number,
): PivotFieldIssue[] {
  return [
    ...validateEnums(field, id),
    ...validateSource(field, id),
    ...validateCaption(field, id, index),
  ];
}

function validateEnums(
  field: PivotField<unknown>,
  id: string,
): PivotFieldIssue[] {
  const issues: PivotFieldIssue[] = [];
  if (!AREAS.includes(field.area)) {
    issues.push(issue('SUI-PV-003', `Area field "${id}" tidak dikenal.`, id));
  }
  if (
    field.summaryType !== undefined &&
    !SUMMARY_TYPES.includes(field.summaryType)
  ) {
    issues.push(issue('SUI-PV-003', `summaryType "${id}" tidak dikenal.`, id));
  }
  if (field.dataType !== undefined && !DATA_TYPES.includes(field.dataType)) {
    issues.push(issue('SUI-PV-003', `dataType "${id}" tidak dikenal.`, id));
  }
  return issues;
}

function validateSource(
  field: PivotField<unknown>,
  id: string,
): PivotFieldIssue[] {
  const issues: PivotFieldIssue[] = [];
  const hasSource = typeof field.dataField === 'string';
  const hasCalculator = typeof field.calculateSummary === 'function';
  if (field.area === 'data') {
    if (!hasSource && !hasCalculator) {
      issues.push(
        issue(
          'SUI-PV-003',
          `Measure "${id}" butuh dataField atau calculateSummary.`,
          id,
        ),
      );
    }
    if (field.summaryType === 'custom' && !hasCalculator) {
      issues.push(
        issue(
          'SUI-PV-003',
          `Measure "${id}" bertipe custom tanpa calculateSummary.`,
          id,
        ),
      );
    }
    return issues;
  }
  const needsSource =
    field.area === 'row' || field.area === 'column' || field.area === 'filter';
  if (needsSource && !hasSource) {
    issues.push(issue('SUI-PV-003', `Field "${id}" butuh dataField.`, id));
  }
  return issues;
}

function validateCaption(
  field: PivotField<unknown>,
  id: string,
  index: number,
): PivotFieldIssue[] {
  if (field.caption === '' && field.dataField === undefined) {
    return [
      issue('SUI-PV-003', `Field indeks ${index} tanpa caption/dataField.`, id),
    ];
  }
  return [];
}

function normalizeField<T>(field: PivotField<T>, index: number): PivotField<T> {
  const raw = field as PivotField<unknown>;
  const id = resolveId(raw, index);
  const isMeasure = raw.area === 'data';
  const summaryType: PivotSummaryType = isMeasure
    ? (raw.summaryType ?? 'sum')
    : (raw.summaryType ?? 'count');
  const normalized = {
    ...field,
    id,
    caption: raw.caption === '' || raw.caption === undefined ? id : raw.caption,
    dataType: raw.dataType ?? (isMeasure ? 'number' : 'string'),
    summaryType,
    allowSorting: raw.allowSorting ?? true,
    allowFiltering: raw.allowFiltering ?? true,
    allowExpanding: raw.allowExpanding ?? true,
    visible: raw.visible ?? raw.area !== 'hidden',
  } as PivotField<T>;
  return normalized;
}

function collectIssues(
  fields: readonly PivotField<unknown>[],
): PivotFieldIssue[] {
  const issues: PivotFieldIssue[] = [];
  const ids = new Set<string>();
  const sources = new Set<string>();
  let measures = 0;
  let levels = 0;
  fields.forEach((field, index) => {
    const id = resolveId(field, index);
    issues.push(...validateShape(field, id, index));
    if (ids.has(id)) {
      issues.push(issue('SUI-PV-003', `id "${id}" duplikat.`, id));
    }
    ids.add(id);
    if (field.area === 'data') {
      measures += 1;
      return;
    }
    if (field.area === 'row' || field.area === 'column') {
      levels += 1;
    }
    const source = field.dataField;
    if (typeof source === 'string' && field.area !== 'hidden') {
      if (sources.has(source)) {
        issues.push(
          issue(
            'SUI-PV-003',
            `dataField "${source}" dipakai lebih dari sekali.`,
            id,
          ),
        );
      }
      sources.add(source);
    }
  });
  if (measures === 0) {
    issues.push(
      issue('SUI-PV-001', 'Minimal satu field area "data" diperlukan.'),
    );
  }
  if (measures > MAX_PIVOT_MEASURES) {
    issues.push(
      issue('SUI-PV-003', `Measure melebihi batas ${MAX_PIVOT_MEASURES}.`),
    );
  }
  if (levels > MAX_PIVOT_LEVELS) {
    issues.push(
      issue(
        'SUI-PV-003',
        `Level baris+kolom melebihi batas ${MAX_PIVOT_LEVELS}.`,
      ),
    );
  }
  return issues;
}

/** Validasi lengkap; mengembalikan semua masalah tanpa melempar. */
export function validatePivotFields<T>(
  fields: readonly PivotField<T>[],
): readonly PivotFieldIssue[] {
  if (!Array.isArray(fields)) {
    return [issue('SUI-PV-003', 'fields harus berupa array.')];
  }
  return collectIssues(fields as readonly PivotField<unknown>[]);
}

export function createPivotFieldModel<T>(
  fields: readonly PivotField<T>[],
): PivotFieldModel<T> {
  const issues = validatePivotFields(fields);
  if (issues.length > 0) {
    throw new PivotFieldError(issues);
  }
  const normalized = fields.map((field, index) => normalizeField(field, index));
  const byId = new Map(normalized.map((field) => [field.id, field] as const));
  const pick = (area: PivotFieldArea): readonly PivotField<T>[] =>
    normalized.filter((field) => field.area === area);
  const rows = pick('row');
  const columns = pick('column');
  return {
    fields: normalized,
    byId,
    rows,
    columns,
    measures: pick('data'),
    filters: pick('filter'),
    levelCount: rows.length + columns.length,
  };
}

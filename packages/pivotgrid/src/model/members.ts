import type { PivotDataType } from '../api/types.js';

/** Sorting & filtering member PivotGrid (PV-004). Murni tanpa DOM. */

export interface PivotSortOptions {
  readonly desc?: boolean;
  readonly dataType?: PivotDataType;
  readonly locale?: string;
  readonly blankLast?: boolean;
}

const collators = new Map<string, Intl.Collator>();

function collatorFor(locale?: string): Intl.Collator {
  const key = locale ?? '';
  const cached = collators.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const created = new Intl.Collator(locale, {
    numeric: true,
    sensitivity: 'base',
  });
  collators.set(key, created);
  return created;
}

export function isPivotBlank(value: unknown): boolean {
  return value === null || value === undefined || value === '';
}

function toTime(value: unknown): number {
  if (value instanceof Date) {
    return value.getTime();
  }
  return new Date(String(value)).getTime();
}

function toNumber(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'boolean') {
    return value ? 1 : 0;
  }
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareTyped(
  left: unknown,
  right: unknown,
  dataType: PivotDataType,
  locale?: string,
): number {
  switch (dataType) {
    case 'number':
      return toNumber(left) - toNumber(right);
    case 'date': {
      const diff = toTime(left) - toTime(right);
      return diff < 0 ? -1 : diff > 0 ? 1 : 0;
    }
    case 'boolean':
      return Number(Boolean(left)) - Number(Boolean(right));
    default:
      return collatorFor(locale).compare(String(left), String(right));
  }
}

/**
 * Sortir member; blank (null/undefined/'') selalu di akhir bila
 * `blankLast` (default true). `desc` membalik hanya nilai non-blank.
 */
export function sortPivotMembers<T>(
  values: readonly T[],
  options: PivotSortOptions = {},
): readonly T[] {
  const dataType = options.dataType ?? 'string';
  const blankLast = options.blankLast ?? true;
  const direction = options.desc === true ? -1 : 1;
  const sorted = [...values].sort((left, right) => {
    const leftBlank = isPivotBlank(left);
    const rightBlank = isPivotBlank(right);
    if (leftBlank && rightBlank) {
      return 0;
    }
    if (leftBlank) {
      return blankLast ? 1 : -direction;
    }
    if (rightBlank) {
      return blankLast ? -1 : direction;
    }
    return direction * compareTyped(left, right, dataType, options.locale);
  });
  return sorted;
}

/** Filter member: hanya nilai yang ada di `filterValues` (SameValueZero). */
export function filterPivotMembers<T>(
  values: readonly T[],
  filterValues: readonly unknown[] | undefined,
): readonly T[] {
  if (filterValues === undefined) {
    return values;
  }
  const allowed = new Set(filterValues);
  return values.filter((value) => allowed.has(value));
}

type PivotTally = {
  numbers: number;
  dates: number;
  booleans: number;
  filled: number;
};

function tallyValue(value: unknown, tally: PivotTally): void {
  if (isPivotBlank(value)) {
    return;
  }
  tally.filled += 1;
  if (value instanceof Date) {
    tally.dates += 1;
  } else if (typeof value === 'number' || typeof value === 'boolean') {
    if (typeof value === 'number') {
      tally.numbers += 1;
    } else {
      tally.booleans += 1;
    }
  } else if (
    typeof value === 'string' &&
    value.trim() !== '' &&
    !Number.isNaN(Number(value))
  ) {
    tally.numbers += 1;
  }
}

/** Tebak tipe data dari sampel (dipakai field chooser & auto-detect). */
export function inferPivotDataType(sample: readonly unknown[]): PivotDataType {
  const tally: PivotTally = { numbers: 0, dates: 0, booleans: 0, filled: 0 };
  for (const value of sample) {
    tallyValue(value, tally);
  }
  if (tally.filled === 0) {
    return 'string';
  }
  if (tally.booleans === tally.filled) {
    return 'boolean';
  }
  if (tally.dates === tally.filled) {
    return 'date';
  }
  return tally.numbers === tally.filled ? 'number' : 'string';
}

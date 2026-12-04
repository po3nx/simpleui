/**
 * Validasi dan encoding path PivotGrid (PV-003).
 *
 * Path dari pengguna/server tidak boleh dipakai mentah sebagai kunci cube,
 * selector DOM, atau query. Encoding length-prefixed bebas tabrakan dan tidak
 * memakai JSON/HTML.
 */

export const MAX_PIVOT_PATH_DEPTH = 10;
export const MAX_PIVOT_PATH_SEGMENT_LENGTH = 1024;
/** Karakter kontrol C0/C1 tidak boleh ada di path (dibangun tanpa literal). */
function hasControlCharacter(text: string): boolean {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    const isC0 =
      code <= 0x1f && code !== 0x09 && code !== 0x0a && code !== 0x0d;
    if (isC0 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export class PivotPathError extends Error {
  readonly code = 'SUI-PV-002';

  constructor(message: string) {
    super(message);
    this.name = 'PivotPathError';
  }
}

export function validatePivotPath(
  path: readonly unknown[],
  maxDepth = MAX_PIVOT_PATH_DEPTH,
): readonly string[] {
  if (!Array.isArray(path)) {
    throw new PivotPathError('Path harus berupa array.');
  }
  if (path.length > maxDepth) {
    throw new PivotPathError(`Path melebihi ${maxDepth} level.`);
  }
  const result: string[] = [];
  for (const segment of path) {
    if (typeof segment !== 'string') {
      throw new PivotPathError('Segmen path harus string.');
    }
    if (segment.length > MAX_PIVOT_PATH_SEGMENT_LENGTH) {
      throw new PivotPathError('Segmen path terlalu panjang.');
    }
    if (hasControlCharacter(segment)) {
      throw new PivotPathError('Segmen path mengandung karakter kontrol.');
    }
    result.push(segment);
  }
  return result;
}

/** Encoding length-prefixed: `2:2:ab|1:c` untuk `['ab','c']`. */
export function encodePivotPath(path: readonly unknown[]): string {
  const valid = validatePivotPath(path);
  return `${valid.length}:${valid.map((segment) => `${segment.length}:${segment}`).join('')}`;
}

/** Kunci sel unik dari dua path; tidak dapat ditabrakkan segmen ber-delimiter. */
export function pivotCellKey(
  rowPath: readonly unknown[],
  columnPath: readonly unknown[],
): string {
  return `${encodePivotPath(rowPath)}#${encodePivotPath(columnPath)}`;
}

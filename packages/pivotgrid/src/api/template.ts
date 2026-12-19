import type { TemplateContext } from '@simpleuijs/core';

/**
 * Konteks template sel PivotGrid (superset `TemplateContext` dari
 * `@simpleuijs/core`). Dipakai renderer `cellTemplate` dan adapter framework;
 * `data`/`row` berisi baris sumber yang cocok dengan path baris (`[]` di mode
 * cube), `column` memakai measure aktif, dan `index` adalah indeks baris data
 * absolut (0-based).
 */
export interface PivotCellTemplateContext<T = unknown> extends TemplateContext<
  readonly T[]
> {
  /** Path baris layout sel (absolut, tidak terpengaruh window). */
  readonly rowPath: readonly string[];
  /** Path kolom layout sel (absolut, tidak terpengaruh window). */
  readonly columnPath: readonly string[];
  /** Id measure aktif; `undefined` bila cube tidak punya measure. */
  readonly measure: string | undefined;
}

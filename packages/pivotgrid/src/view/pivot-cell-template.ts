import {
  TemplateBridge,
  type TemplateColumn,
  type TemplateContext,
  type TemplateHandle,
  type TemplatePhase,
  type TemplateRenderer,
} from '@simpleuijs/core';

import type { PivotCube } from '../data/cube.js';

/**
 * Lifecycle `cellTemplate` sel data PivotGrid (template bridge bagian 1) —
 * internal.
 *
 * Kontrak yang ditegakkan:
 * - R-TPL-01: container adalah elemen DOM sel; tidak pernah HTML string dan
 *   tidak pernah `innerHTML` dari data.
 * - R-TPL-02: handle di-dispose saat sel keluar window, template diganti/dilepas,
 *   atau grid di-destroy. Sel yang sama (kunci absolut baris:kolom + renderer
 *   sama) memakai `update`, bukan mount ulang.
 * - R-TPL-04: error mount/update/dispose diisolasi; sel jatuh ke teks default.
 *
 * Sel DOM dipakai ulang saat kunci + renderer sama sehingga container yang
 * dipegang handle tetap sama antar-render. Sel yang keluar dari window
 * kehilangan entri pada `endRender`; handle-nya di-dispose dan isi sel
 * dibersihkan.
 */

/** Konteks template sel PivotGrid: superset `TemplateContext` dari core. */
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

/** Input pembentuk konteks sel; semua berasal dari state render. */
export interface PivotCellTemplateContextInput<T = unknown> {
  readonly cube: PivotCube<T>;
  readonly measureId: string | undefined;
  readonly rowPath: readonly string[];
  readonly columnPath: readonly string[];
  readonly rowData: readonly T[];
  readonly index: number;
  readonly value: number | null;
}

/**
 * Bangun konteks template sel. `data`/`row` berisi baris sumber yang cocok
 * dengan path baris (`[]` di mode cube/tanpa data sumber); `column` memakai
 * measure aktif sebagai field dan caption field measure tersebut bila ada
 * (tidak pernah dikarang); `index` = indeks baris data absolut (0-based).
 */
export function createPivotCellTemplateContext<T>(
  input: PivotCellTemplateContextInput<T>,
): PivotCellTemplateContext<T> {
  const { cube, measureId } = input;
  const measure =
    measureId === undefined
      ? undefined
      : cube.measures.find((field) => field.id === measureId);
  let column: TemplateColumn | undefined;
  if (measureId !== undefined) {
    column =
      measure === undefined
        ? { field: measureId }
        : { field: measureId, caption: measure.caption };
  }
  return {
    data: input.rowData,
    row: input.rowData,
    ...(column === undefined ? {} : { column }),
    index: input.index,
    value: input.value,
    rowPath: input.rowPath,
    columnPath: input.columnPath,
    measure: measureId,
  };
}

interface MountedCell {
  readonly cell: HTMLElement;
  readonly template: TemplateRenderer;
  readonly handle: TemplateHandle;
}

interface CapturedError {
  readonly phase: TemplatePhase;
}

/** Input satu sel template pada render aktif. */
export interface PivotCellTemplateApply {
  readonly key: string;
  readonly template: TemplateRenderer;
  readonly cell: HTMLElement;
  readonly context: TemplateContext<unknown>;
  readonly fallbackText: string;
}

export class PivotCellTemplateManager {
  readonly #bridges = new Map<TemplateRenderer, TemplateBridge<unknown>>();
  readonly #cells = new Map<string, MountedCell>();
  readonly #seen = new Set<string>();
  #lastError: CapturedError | null = null;
  #disposed = false;

  /** Mulai satu siklus render; kunci yang tampil ditandai lewat `apply`. */
  beginRender(): void {
    if (this.#disposed) return;
    this.#seen.clear();
  }

  /** Akhiri render: dispose semua sel yang tidak lagi dirender. */
  endRender(): void {
    if (this.#disposed) {
      this.#seen.clear();
      return;
    }
    for (const [key, mounted] of [...this.#cells]) {
      if (!this.#seen.has(key)) this.#release(key, mounted);
    }
    this.#seen.clear();
  }

  /**
   * Sel DOM untuk dipakai ulang bila kunci + renderer sama; bila renderer
   * berbeda, entri lama langsung di-dispose dan dibersihkan. `null` berarti
   * pemanggil membuat sel baru.
   */
  acquire(key: string, template: TemplateRenderer): HTMLElement | null {
    if (this.#disposed) return null;
    const mounted = this.#cells.get(key);
    if (mounted === undefined) return null;
    if (mounted.template === template) return mounted.cell;
    this.#release(key, mounted);
    return null;
  }

  /**
   * Mount template baru atau update handle yang sudah ada untuk `key`. Error
   * render/update diisolasi; sel diisi teks default `fallbackText`.
   */
  apply(input: PivotCellTemplateApply): void {
    const { key, template, cell, context, fallbackText } = input;
    if (this.#disposed) return;
    this.#seen.add(key);
    const mounted = this.#cells.get(key);
    if (
      mounted !== undefined &&
      mounted.cell === cell &&
      mounted.template === template
    ) {
      this.#lastError = null;
      mounted.handle.update(context);
      if (this.#lastError !== null) {
        this.#failCell(key, mounted, fallbackText);
      }
      return;
    }
    if (mounted !== undefined) this.#release(key, mounted);
    cell.replaceChildren();
    this.#lastError = null;
    const handle = this.#bridge(template).createHandle(cell, context);
    if (this.#lastError !== null) {
      cell.replaceChildren();
      cell.textContent = fallbackText;
      return;
    }
    this.#cells.set(key, { cell, template, handle });
  }

  /** Dispose seluruh handle hidup; idempoten dan aman setelah destroy. */
  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    for (const [key, mounted] of [...this.#cells]) this.#release(key, mounted);
    for (const bridge of this.#bridges.values()) bridge.dispose();
    this.#bridges.clear();
    this.#seen.clear();
  }

  #bridge(template: TemplateRenderer): TemplateBridge<unknown> {
    const existing = this.#bridges.get(template);
    if (existing !== undefined) return existing;
    const bridge = new TemplateBridge<unknown>(template, {
      onError: (_error, phase) => {
        this.#lastError = { phase };
      },
    });
    this.#bridges.set(template, bridge);
    return bridge;
  }

  #release(key: string, mounted: MountedCell): void {
    this.#cells.delete(key);
    mounted.handle.dispose();
    mounted.cell.replaceChildren();
  }

  #failCell(key: string, mounted: MountedCell, fallbackText: string): void {
    this.#cells.delete(key);
    mounted.handle.dispose();
    mounted.cell.replaceChildren();
    mounted.cell.textContent = fallbackText;
  }
}

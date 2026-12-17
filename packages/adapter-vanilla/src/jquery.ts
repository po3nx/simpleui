import {
  createDataGrid,
  type VanillaDataGrid,
  type VanillaDataGridOptions,
} from './grid.js';
import {
  createVanillaPivotGrid,
  type VanillaPivotGrid,
  type VanillaPivotGridOptions,
} from './pivot-grid.js';

/**
 * Bridge jQuery opsional (DG-053, PV-023 bagian 2):
 * `$(el).simpleuiDataGrid(options)` dan `$(el).simpleuiPivotGrid(options)`.
 *
 * Pola plugin mengikuti DataGrid: panggilan pertama membuat instance pada
 * elemen, panggilan berikutnya meneruskan opsi ke `update()`. Plugin tidak
 * memasang hook `.remove()`; instance diambil lewat `getDataGridInstance` /
 * `getPivotGridInstance` lalu dibersihkan dengan `destroy()`.
 */

export interface JQueryStaticLike {
  readonly fn: Record<string, unknown>;
}

interface JQueryElementLike {
  readonly 0?: HTMLElement;
}

const dataGridInstances = new WeakMap<HTMLElement, VanillaDataGrid>();
const pivotGridInstances = new WeakMap<HTMLElement, VanillaPivotGrid>();

export function getDataGridInstance(
  element: HTMLElement,
): VanillaDataGrid | undefined {
  return dataGridInstances.get(element);
}

export function getPivotGridInstance<T = unknown>(
  element: HTMLElement,
): VanillaPivotGrid<T> | undefined {
  return pivotGridInstances.get(element) as unknown as
    VanillaPivotGrid<T> | undefined;
}

function installDataGridPlugin($: JQueryStaticLike): void {
  ($.fn as Record<string, unknown>)['simpleuiDataGrid'] = function (
    this: JQueryElementLike,
    options: VanillaDataGridOptions,
  ): unknown {
    const element = this[0];
    if (!element) return this;
    const existing = dataGridInstances.get(element);
    if (existing) {
      if (options) existing.update(options);
    } else {
      dataGridInstances.set(element, createDataGrid(element, options));
    }
    return this;
  };
}

function installPivotGridPlugin($: JQueryStaticLike): void {
  ($.fn as Record<string, unknown>)['simpleuiPivotGrid'] = function (
    this: JQueryElementLike,
    options: VanillaPivotGridOptions,
  ): unknown {
    const element = this[0];
    if (!element) return this;
    const existing = pivotGridInstances.get(element);
    if (existing) {
      if (options) existing.update(options);
    } else {
      pivotGridInstances.set(element, createVanillaPivotGrid(element, options));
    }
    return this;
  };
}

export function registerJQueryPlugin(jquery?: JQueryStaticLike): boolean {
  const $ = jquery ?? (globalThis as { jQuery?: JQueryStaticLike }).jQuery;
  if (!$ || typeof $.fn !== 'object' || $.fn === null) return false;
  installDataGridPlugin($);
  installPivotGridPlugin($);
  return true;
}

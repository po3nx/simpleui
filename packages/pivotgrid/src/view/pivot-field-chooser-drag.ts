import type { PivotField, PivotFieldArea } from '../api/types.js';
import {
  PIVOT_FIELD_CHOOSER_AREA_ORDER,
  PIVOT_FIELD_CHOOSER_AREA_SELECTOR,
  PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
  PIVOT_FIELD_CHOOSER_ITEM_SELECTOR,
  findPivotFieldChooserButton,
} from './pivot-field-chooser-dom.js';

/**
 * Helper drag pointer internal dialog field chooser PivotGrid (PV-013 bagian 2).
 *
 * Modul ini menghitung target drop dari posisi pointer (area dan indeks
 * penyisipan), lalu memasang/menghapus indikator drop-target. Semua keputusan
 * perubahan field tetap diarahkan ke `movePivotField`/`reorderPivotField` di
 * pemanggil sehingga validasinya identik dengan aksi keyboard.
 */

export const PIVOT_CHOOSER_AREA_DROP_CLASS =
  'sui-pivot__chooser-area--drop-target';
export const PIVOT_CHOOSER_FIELD_DRAGGING_CLASS =
  'sui-pivot__chooser-field--dragging';
export const PIVOT_CHOOSER_DRAG_THRESHOLD = 5;

const ITEM_DROP_PREFIX = 'sui-pivot__chooser-item--drop-';

export type PivotDropPosition = 'before' | 'after';

export interface PivotDropTarget {
  readonly area: PivotFieldArea;
  readonly targetIndex?: number | undefined;
  readonly itemId?: string | undefined;
  readonly position?: PivotDropPosition | undefined;
}

export interface PivotChooserDrag {
  readonly fieldId: string;
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly button: HTMLButtonElement;
  active: boolean;
  target: PivotDropTarget | undefined;
}

interface SameAreaContext<T> {
  readonly fields: readonly PivotField<T>[];
  readonly fieldId: string;
  readonly area: PivotFieldArea;
  readonly hit: Element;
  readonly section: HTMLElement;
  readonly clientY: number;
}

export function samePivotDropTarget(
  previous: PivotDropTarget | undefined,
  next: PivotDropTarget | undefined,
): boolean {
  if (previous === next) return true;
  if (previous === undefined || next === undefined) return false;
  return (
    previous.area === next.area &&
    previous.targetIndex === next.targetIndex &&
    previous.itemId === next.itemId &&
    previous.position === next.position
  );
}

function hitAt(element: HTMLElement, event: PointerEvent): Element | null {
  const fromPoint = element.ownerDocument.elementFromPoint(
    event.clientX,
    event.clientY,
  );
  if (fromPoint && element.contains(fromPoint)) return fromPoint;
  const target = event.target as Element | null;
  if (target && typeof target.closest === 'function') return target;
  return null;
}

function resolveSameAreaTarget<T>(
  context: SameAreaContext<T>,
): PivotDropTarget | undefined {
  const { fields, fieldId, area, hit, section, clientY } = context;
  const areaFields = fields.filter((field) => field.area === area);
  const sourceIndex = areaFields.findIndex((field) => field.id === fieldId);
  if (sourceIndex < 0) return undefined;
  let boundary = areaFields.length;
  let itemId: string | undefined;
  let position: PivotDropPosition | undefined;
  const item = hit.closest<HTMLElement>(PIVOT_FIELD_CHOOSER_ITEM_SELECTOR);
  if (item && section.contains(item)) {
    const candidateId = item.querySelector<HTMLButtonElement>(
      PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
    )?.dataset['fieldId'];
    const itemIndex = areaFields.findIndex((field) => field.id === candidateId);
    if (candidateId !== undefined && itemIndex >= 0) {
      const rect = item.getBoundingClientRect();
      const after = clientY > rect.top + rect.height / 2;
      boundary = itemIndex + (after ? 1 : 0);
      itemId = candidateId;
      position = after ? 'after' : 'before';
    }
  }
  const targetIndex = boundary - (sourceIndex < boundary ? 1 : 0);
  return { area, targetIndex, itemId, position };
}

/**
 * Tentukan target drop dari pointer. Beda area selalu berarti append ke akhir
 * area tujuan; area yang sama menghitung indeks akhir dari posisi item.
 */
export function resolvePivotDropTarget<T>(
  fields: readonly PivotField<T>[],
  element: HTMLElement,
  event: PointerEvent,
  fieldId: string,
): PivotDropTarget | undefined {
  const source = fields.find((field) => field.id === fieldId);
  if (!source) return undefined;
  const hit = hitAt(element, event);
  if (!hit || !element.contains(hit)) return undefined;
  const section = hit.closest<HTMLElement>(PIVOT_FIELD_CHOOSER_AREA_SELECTOR);
  if (!section || !element.contains(section)) return undefined;
  const area = section.dataset['area'] as PivotFieldArea | undefined;
  if (area === undefined || !PIVOT_FIELD_CHOOSER_AREA_ORDER.includes(area)) {
    return undefined;
  }
  if (area !== source.area) return { area };
  return resolveSameAreaTarget({
    fields,
    fieldId,
    area,
    hit,
    section,
    clientY: event.clientY,
  });
}

function clearPivotDropIndicators(element: HTMLElement): void {
  for (const area of element.querySelectorAll<HTMLElement>(
    '[data-drop-target]',
  )) {
    area.classList.remove(PIVOT_CHOOSER_AREA_DROP_CLASS);
    delete area.dataset['dropTarget'];
  }
  for (const item of element.querySelectorAll<HTMLElement>(
    '[data-drop-position]',
  )) {
    const position = item.dataset['dropPosition'];
    if (position !== undefined) {
      item.classList.remove(`${ITEM_DROP_PREFIX}${position}`);
    }
    delete item.dataset['dropPosition'];
  }
}

/** Pasang indikator drop-target; target `undefined` menghapus semua indikator. */
export function setPivotDropIndicator(
  element: HTMLElement,
  body: HTMLElement,
  target: PivotDropTarget | undefined,
): void {
  clearPivotDropIndicators(element);
  if (!target) return;
  const area = body.querySelector<HTMLElement>(
    `${PIVOT_FIELD_CHOOSER_AREA_SELECTOR}[data-area="${target.area}"]`,
  );
  if (!area) return;
  area.classList.add(PIVOT_CHOOSER_AREA_DROP_CLASS);
  area.dataset['dropTarget'] = 'true';
  if (target.itemId === undefined || target.position === undefined) return;
  const button = findPivotFieldChooserButton(body, target.itemId);
  const item = button?.closest<HTMLElement>(PIVOT_FIELD_CHOOSER_ITEM_SELECTOR);
  if (!item) return;
  item.classList.add(`${ITEM_DROP_PREFIX}${target.position}`);
  item.dataset['dropPosition'] = target.position;
}

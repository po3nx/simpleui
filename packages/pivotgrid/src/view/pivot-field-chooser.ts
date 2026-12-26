import type { PivotField } from '../api/types.js';
import {
  movePivotField,
  reorderPivotField,
  type PivotFieldMoveResult,
} from '../model/field-moves.js';
import {
  PIVOT_FIELD_CHOOSER_AREA_LABELS,
  PIVOT_FIELD_CHOOSER_AREA_ORDER,
  PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
  findPivotFieldChooserButton,
  isPivotFieldChooserAreaKey,
  isPivotFieldChooserReorderKey,
  pivotFieldChooserFieldsChanged,
  renderPivotFieldChooserBody,
  resolvePivotFieldChooserFieldId,
} from './pivot-field-chooser-dom.js';
import {
  PIVOT_CHOOSER_DRAG_THRESHOLD,
  PIVOT_CHOOSER_FIELD_DRAGGING_CLASS,
  resolvePivotDropTarget,
  samePivotDropTarget,
  setPivotDropIndicator,
  type PivotChooserDrag,
  type PivotDropTarget,
} from './pivot-field-chooser-drag.js';

/**
 * Dialog field chooser PivotGrid (PV-013 bagian 1 & 2) — modul internal.
 *
 * Komponen murni DOM: menerima daftar field, menampilkan kelompok per area
 * sesuai urutan array, dan memanggil `onChange(nextFields)` setelah aksi yang
 * sah. Chooser TIDAK membangun ulang cube/layout; pemanggil yang melakukannya.
 *
 * Peta keyboard saat fokus pada tombol field:
 * - `Alt+ArrowLeft` / `Alt+ArrowRight`: pindah ke area sebelumnya/berikutnya
 *   dengan urutan berputar row → column → data → filter → hidden → row.
 *   Field disisipkan di akhir area tujuan.
 * - `ArrowUp` / `ArrowDown`: geser urutan naik/turun di dalam area yang sama.
 * - `Escape`: sembunyikan dialog, kembalikan fokus, dan panggil `onClose`.
 *
 * Drag memakai pointer events agar dapat diuji di browser headless:
 * - Beda area: `movePivotField` menyisipkan field di akhir area tujuan.
 * - Area sama: `reorderPivotField` memindahkan field ke posisi drop.
 * Indikator drop-target berupa kelas dan atribut data pada area/item.
 *
 * Dialog bersifat modal: `aria-modal="true"`, fokus awal ke field pertama
 * (atau dialog bila tidak ada field), Tab/Shift+Tab berputar di dalam dialog,
 * klik di luar menutup, dan fokus dikembalikan ke elemen sebelumnya.
 *
 * Semua teks ditulis lewat `textContent` (tanpa `innerHTML`). Aksi tidak sah
 * tidak memanggil `onChange`; pesannya ditampilkan di region status.
 */

let chooserSequence = 0;

export interface PivotFieldChooserOptions<T = unknown> {
  readonly fields: readonly PivotField<T>[];
  readonly onChange: (fields: readonly PivotField<T>[]) => void;
  readonly onClose?: () => void;
  readonly document?: Document;
}

export interface PivotFieldChooser<T = unknown> {
  readonly element: HTMLElement;
  update(fields: readonly PivotField<T>[]): void;
  destroy(): void;
}

class PivotFieldChooserImpl<T> implements PivotFieldChooser<T> {
  readonly element: HTMLElement;
  readonly #doc: Document;
  readonly #options: PivotFieldChooserOptions<T>;
  readonly #titleId: string;
  readonly #body: HTMLElement;
  readonly #status: HTMLElement;
  #fields: readonly PivotField<T>[];
  #destroyed = false;
  #globalsBound = false;
  #returnFocus: HTMLElement | null = null;
  #suppressClick = false;
  #drag: PivotChooserDrag | null = null;

  constructor(options: PivotFieldChooserOptions<T>) {
    this.#options = options;
    this.#doc = options.document ?? globalThis.document;
    this.#fields = options.fields;
    chooserSequence += 1;
    const prefix = `sui-pivot-chooser-${chooserSequence}`;
    this.#titleId = `${prefix}-title`;

    const doc = this.#doc;
    this.element = doc.createElement('div');
    this.element.className = 'sui-pivot__chooser';
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-modal', 'true');
    this.element.setAttribute('aria-labelledby', this.#titleId);
    this.element.tabIndex = -1;

    const title = doc.createElement('h2');
    title.id = this.#titleId;
    title.className = 'sui-pivot__chooser-title';
    title.textContent = 'Field chooser';

    const help = doc.createElement('p');
    help.className = 'sui-pivot__chooser-help';
    help.textContent =
      'Seret field untuk memindah area atau urutan; Alt+Panah Kiri/Kanan: pindah area; Panah Atas/Bawah: geser urutan; Escape: tutup.';

    this.#body = doc.createElement('div');
    this.#body.className = 'sui-pivot__chooser-body';
    this.#status = doc.createElement('p');
    this.#status.className = 'sui-pivot__chooser-status';
    this.#status.setAttribute('role', 'status');
    this.#status.setAttribute('aria-live', 'polite');
    this.#status.setAttribute('aria-atomic', 'true');
    this.#status.setAttribute('aria-label', 'Status field chooser');

    this.element.append(title, help, this.#body, this.#status);
    this.element.addEventListener('keydown', this.#onKeyDown);
    this.element.addEventListener('pointerdown', this.#onPointerDown);
    this.element.addEventListener('click', this.#onClick, true);
    this.#returnFocus = this.#captureReturnFocus();
    this.#bindGlobal();
    this.#render();
    this.#scheduleInitialFocus();
  }

  #render(focusFieldId?: string): void {
    renderPivotFieldChooserBody(
      this.#body,
      this.#fields,
      this.#doc,
      this.#titleId,
    );
    if (focusFieldId === undefined) return;
    findPivotFieldChooserButton(this.#body, focusFieldId)?.focus();
  }

  #setStatus(message: string): void {
    this.#status.textContent = message;
  }

  #activeFieldId(): string | undefined {
    const active = this.#doc.activeElement as HTMLElement | null;
    const button = active?.closest<HTMLButtonElement>(
      PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
    );
    return button?.dataset['fieldId'];
  }

  #captureReturnFocus(): HTMLElement | null {
    const active = this.#doc.activeElement;
    if (
      active === null ||
      active === this.#doc.body ||
      active === this.#doc.documentElement ||
      this.element.contains(active)
    ) {
      return null;
    }
    return active as HTMLElement;
  }

  #focusInitial(): void {
    const first = this.#body.querySelector<HTMLButtonElement>(
      PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
    );
    if (first) {
      first.focus();
      return;
    }
    this.element.focus();
  }

  #scheduleInitialFocus(): void {
    const focusIfNeeded = (): void => {
      if (this.#destroyed || this.element.hidden) return;
      if (!this.element.isConnected) return;
      if (this.element.contains(this.#doc.activeElement)) return;
      this.#focusInitial();
    };
    if (this.element.isConnected) focusIfNeeded();
    else queueMicrotask(focusIfNeeded);
  }

  #focusableElements(): HTMLButtonElement[] {
    return [
      ...this.#body.querySelectorAll<HTMLButtonElement>(
        PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
      ),
    ];
  }

  #restoreFocus(): void {
    const target = this.#returnFocus;
    this.#returnFocus = null;
    if (target === null || !target.isConnected) return;
    if (target === this.#doc.activeElement) return;
    target.focus();
  }

  #bindGlobal(): void {
    if (this.#globalsBound) return;
    this.#globalsBound = true;
    this.#doc.addEventListener('keydown', this.#onDocumentKeyDown);
    this.#doc.addEventListener('focusin', this.#onDocumentFocusIn);
    this.#doc.addEventListener('pointerdown', this.#onDocumentPointerDown);
  }

  #unbindGlobal(): void {
    if (!this.#globalsBound) return;
    this.#globalsBound = false;
    this.#doc.removeEventListener('keydown', this.#onDocumentKeyDown);
    this.#doc.removeEventListener('focusin', this.#onDocumentFocusIn);
    this.#doc.removeEventListener('pointerdown', this.#onDocumentPointerDown);
  }

  #apply(
    result: PivotFieldMoveResult<T>,
    fieldId: string,
    message: string,
  ): void {
    if (!result.ok) {
      this.#setStatus(result.error.message);
      return;
    }
    const previous = this.#fields;
    this.#fields = result.fields;
    if (!pivotFieldChooserFieldsChanged(previous, result.fields)) {
      this.#setStatus('Urutan field tidak berubah.');
      return;
    }
    this.#render(fieldId);
    this.#setStatus(message);
    this.#options.onChange(result.fields);
  }

  #moveArea(fieldId: string, direction: number): void {
    const field = this.#fields.find((candidate) => candidate.id === fieldId);
    if (!field) return;
    const currentIndex = PIVOT_FIELD_CHOOSER_AREA_ORDER.indexOf(field.area);
    if (currentIndex < 0) {
      this.#setStatus('Area field tidak dikenal.');
      return;
    }
    const target =
      PIVOT_FIELD_CHOOSER_AREA_ORDER[
        (currentIndex + direction + PIVOT_FIELD_CHOOSER_AREA_ORDER.length) %
          PIVOT_FIELD_CHOOSER_AREA_ORDER.length
      ];
    if (!target) return;
    const result = movePivotField(this.#fields, fieldId, target);
    this.#apply(
      result,
      fieldId,
      `Field dipindah ke area ${PIVOT_FIELD_CHOOSER_AREA_LABELS[target]}.`,
    );
  }

  #reorder(fieldId: string, offset: number): void {
    const result = reorderPivotField(this.#fields, fieldId, offset);
    this.#apply(result, fieldId, 'Urutan field diubah.');
  }

  #finishDrag(suppressClick: boolean): void {
    const drag = this.#drag;
    if (drag) {
      drag.button.classList.remove(PIVOT_CHOOSER_FIELD_DRAGGING_CLASS);
      delete drag.button.dataset['dragging'];
    }
    setPivotDropIndicator(this.element, this.#body, undefined);
    this.#doc.removeEventListener('pointermove', this.#onPointerMove);
    this.#doc.removeEventListener('pointerup', this.#onPointerUp);
    this.#doc.removeEventListener('pointercancel', this.#onPointerCancel);
    this.#drag = null;
    this.#suppressClick = suppressClick;
  }

  #cancelDrag(): void {
    this.#finishDrag(false);
  }

  #performDrop(fieldId: string, target: PivotDropTarget): void {
    const field = this.#fields.find((candidate) => candidate.id === fieldId);
    if (!field) return;
    if (target.area === field.area) {
      if (target.targetIndex === undefined) return;
      const currentAreaFields = this.#fields.filter(
        (candidate) => candidate.area === field.area,
      );
      const currentIndex = currentAreaFields.findIndex(
        (candidate) => candidate.id === fieldId,
      );
      const result = reorderPivotField(
        this.#fields,
        fieldId,
        target.targetIndex - currentIndex,
      );
      this.#apply(
        result,
        fieldId,
        `Field ${field.caption} dipindah ke posisi ${target.targetIndex + 1} di area ${PIVOT_FIELD_CHOOSER_AREA_LABELS[field.area]}.`,
      );
      return;
    }
    const result = movePivotField(this.#fields, fieldId, target.area);
    const position = result.ok
      ? result.fields
          .filter((candidate) => candidate.area === target.area)
          .findIndex((candidate) => candidate.id === fieldId) + 1
      : 0;
    this.#apply(
      result,
      fieldId,
      `Field ${field.caption} dipindah ke area ${PIVOT_FIELD_CHOOSER_AREA_LABELS[target.area]}, posisi ${position}.`,
    );
  }

  readonly #onPointerDown = (event: PointerEvent): void => {
    if (this.#destroyed || this.element.hidden) return;
    this.#suppressClick = false;
    if (event.button !== 0) return;
    const target = event.target as Element | null;
    const button =
      target?.closest<HTMLButtonElement>(PIVOT_FIELD_CHOOSER_FIELD_SELECTOR) ??
      null;
    if (!button || !this.element.contains(button)) return;
    const fieldId = button.dataset['fieldId'];
    if (fieldId === undefined) return;
    this.#cancelDrag();
    this.#drag = {
      fieldId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      button,
      active: false,
      target: undefined,
    };
    this.#doc.addEventListener('pointermove', this.#onPointerMove);
    this.#doc.addEventListener('pointerup', this.#onPointerUp);
    this.#doc.addEventListener('pointercancel', this.#onPointerCancel);
  };

  readonly #onPointerMove = (event: PointerEvent): void => {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.active) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (dx * dx + dy * dy < PIVOT_CHOOSER_DRAG_THRESHOLD ** 2) return;
      drag.active = true;
      drag.button.classList.add(PIVOT_CHOOSER_FIELD_DRAGGING_CLASS);
      drag.button.dataset['dragging'] = 'true';
    }
    if (event.cancelable) event.preventDefault();
    const target = resolvePivotDropTarget(
      this.#fields,
      this.element,
      event,
      drag.fieldId,
    );
    if (samePivotDropTarget(drag.target, target)) return;
    drag.target = target;
    setPivotDropIndicator(this.element, this.#body, target);
  };

  readonly #onPointerUp = (event: PointerEvent): void => {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const wasActive = drag.active;
    const target = wasActive
      ? resolvePivotDropTarget(this.#fields, this.element, event, drag.fieldId)
      : undefined;
    const { fieldId } = drag;
    this.#finishDrag(wasActive);
    if (!wasActive) return;
    if (!target) {
      this.#setStatus('Drag dibatalkan: area tujuan tidak ditemukan.');
      return;
    }
    this.#performDrop(fieldId, target);
  };

  readonly #onPointerCancel = (event: PointerEvent): void => {
    const drag = this.#drag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const wasActive = drag.active;
    this.#finishDrag(wasActive);
    if (wasActive) this.#setStatus('Drag dibatalkan.');
  };

  readonly #onClick = (event: MouseEvent): void => {
    if (!this.#suppressClick) return;
    this.#suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  };

  readonly #onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (this.#destroyed || this.element.hidden) return;
    if (event.key !== 'Tab') return;
    const focusables = this.#focusableElements();
    if (focusables.length === 0) {
      event.preventDefault();
      this.element.focus();
      return;
    }
    const active = this.#doc.activeElement as HTMLElement | null;
    const current = active
      ? focusables.indexOf(active as HTMLButtonElement)
      : -1;
    const next = event.shiftKey
      ? current <= 0
        ? focusables.length - 1
        : current - 1
      : current === -1 || current === focusables.length - 1
        ? 0
        : current + 1;
    event.preventDefault();
    focusables[next]?.focus();
  };

  readonly #onDocumentFocusIn = (event: FocusEvent): void => {
    if (this.#destroyed || this.element.hidden) return;
    const target = event.target as Node | null;
    if (target && this.element.contains(target)) return;
    this.#focusInitial();
  };

  readonly #onDocumentPointerDown = (event: PointerEvent): void => {
    if (this.#destroyed || this.element.hidden) return;
    const target = event.target as Node | null;
    if (target && this.element.contains(target)) return;
    this.#close();
  };

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (this.#destroyed) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.#close();
      return;
    }
    const fieldId = resolvePivotFieldChooserFieldId(event);
    if (fieldId === undefined) return;
    if (isPivotFieldChooserAreaKey(event)) {
      event.preventDefault();
      this.#moveArea(fieldId, event.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (isPivotFieldChooserReorderKey(event)) {
      event.preventDefault();
      this.#reorder(fieldId, event.key === 'ArrowDown' ? 1 : -1);
    }
  };

  #close(): void {
    if (this.element.hidden) return;
    this.#cancelDrag();
    this.element.hidden = true;
    this.#setStatus('');
    this.#unbindGlobal();
    this.#restoreFocus();
    this.#options.onClose?.();
  }

  update(fields: readonly PivotField<T>[]): void {
    if (this.#destroyed) return;
    const wasHidden = this.element.hidden;
    const activeId = this.#activeFieldId();
    this.#cancelDrag();
    if (wasHidden) this.#returnFocus = this.#captureReturnFocus();
    this.#fields = fields;
    this.element.hidden = false;
    this.#setStatus('');
    if (wasHidden) this.#bindGlobal();
    this.#render(wasHidden ? undefined : activeId);
    if (wasHidden) this.#scheduleInitialFocus();
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    const focusWasInside = this.element.contains(this.#doc.activeElement);
    this.#cancelDrag();
    this.#unbindGlobal();
    this.element.removeEventListener('keydown', this.#onKeyDown);
    this.element.removeEventListener('pointerdown', this.#onPointerDown);
    this.element.removeEventListener('click', this.#onClick, true);
    this.element.replaceChildren();
    this.element.remove();
    if (focusWasInside) this.#restoreFocus();
    else this.#returnFocus = null;
  }
}

export function createPivotFieldChooser<T = unknown>(
  options: PivotFieldChooserOptions<T>,
): PivotFieldChooser<T> {
  return new PivotFieldChooserImpl(options);
}

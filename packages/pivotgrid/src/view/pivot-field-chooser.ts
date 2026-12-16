import type { PivotField, PivotFieldArea } from '../api/types.js';
import {
  movePivotField,
  reorderPivotField,
  type PivotFieldMoveResult,
} from '../model/field-moves.js';

/**
 * Dialog field chooser PivotGrid (PV-013 bagian 1) — modul internal.
 *
 * Komponen murni DOM tanpa drag dan tanpa focus trap. Ia menerima daftar
 * field, menampilkan kelompok per area sesuai urutan array, dan memanggil
 * `onChange(nextFields)` setelah aksi keyboard yang sah. Chooser TIDAK
 * membangun ulang cube/layout; pemanggil yang melakukannya.
 *
 * Peta keyboard saat fokus pada tombol field:
 * - `Alt+ArrowLeft` / `Alt+ArrowRight`: pindah ke area sebelumnya/berikutnya
 *   dengan urutan berputar row → column → data → filter → hidden → row.
 *   Field disisipkan di akhir area tujuan.
 * - `ArrowUp` / `ArrowDown`: geser urutan naik/turun di dalam area yang sama.
 * - `Escape`: sembunyikan dialog dan panggil `onClose` bila ada.
 *
 * Semua teks ditulis lewat `textContent` (tanpa `innerHTML`). Aksi tidak sah
 * tidak memanggil `onChange`; pesannya ditampilkan di region status.
 */

const AREA_ORDER: readonly PivotFieldArea[] = [
  'row',
  'column',
  'data',
  'filter',
  'hidden',
];

const AREA_LABELS: Readonly<Record<PivotFieldArea, string>> = {
  row: 'Baris',
  column: 'Kolom',
  data: 'Data',
  filter: 'Filter',
  hidden: 'Tersembunyi',
};

const FIELD_SELECTOR = '.sui-pivot__chooser-field';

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

function createFieldButton<T>(
  doc: Document,
  field: PivotField<T>,
): HTMLButtonElement {
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'sui-pivot__chooser-field';
  button.textContent = field.caption;
  button.dataset['fieldId'] = field.id;
  return button;
}

function createAreaSection<T>(
  doc: Document,
  area: PivotFieldArea,
  areaFields: readonly PivotField<T>[],
  idPrefix: string,
): HTMLElement {
  const section = doc.createElement('section');
  section.className = 'sui-pivot__chooser-area';
  section.dataset['area'] = area;
  const heading = doc.createElement('h3');
  heading.id = `${idPrefix}-area-${area}`;
  heading.className = 'sui-pivot__chooser-area-title';
  heading.textContent = AREA_LABELS[area];
  section.setAttribute('aria-labelledby', heading.id);
  section.append(heading);
  if (areaFields.length === 0) {
    const empty = doc.createElement('p');
    empty.className = 'sui-pivot__chooser-empty';
    empty.textContent = 'Tidak ada field.';
    section.append(empty);
    return section;
  }
  const list = doc.createElement('ul');
  list.className = 'sui-pivot__chooser-list';
  for (const field of areaFields) {
    const item = doc.createElement('li');
    item.className = 'sui-pivot__chooser-item';
    item.append(createFieldButton(doc, field));
    list.append(item);
  }
  section.append(list);
  return section;
}

function renderBody<T>(
  body: HTMLElement,
  fields: readonly PivotField<T>[],
  doc: Document,
  idPrefix: string,
): void {
  const sections = AREA_ORDER.map((area) =>
    createAreaSection(
      doc,
      area,
      fields.filter((field) => field.area === area),
      idPrefix,
    ),
  );
  body.replaceChildren(...sections);
}

function findFieldButton(
  container: ParentNode,
  fieldId: string,
): HTMLButtonElement | undefined {
  const buttons = container.querySelectorAll<HTMLButtonElement>(FIELD_SELECTOR);
  for (const button of buttons) {
    if (button.dataset['fieldId'] === fieldId) return button;
  }
  return undefined;
}

function resolveFieldId(event: KeyboardEvent): string | undefined {
  const target = event.target as HTMLElement | null;
  const button = target?.closest<HTMLButtonElement>(FIELD_SELECTOR) ?? null;
  return button?.dataset['fieldId'];
}

function isAreaKey(event: KeyboardEvent): boolean {
  return (
    event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
  );
}

function isReorderKey(event: KeyboardEvent): boolean {
  return (
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    (event.key === 'ArrowUp' || event.key === 'ArrowDown')
  );
}

function fieldsChanged<T>(
  previous: readonly PivotField<T>[],
  next: readonly PivotField<T>[],
): boolean {
  if (previous.length !== next.length) return true;
  return next.some((field, index) => {
    const before = previous[index];
    return (
      before === undefined ||
      before.id !== field.id ||
      before.area !== field.area
    );
  });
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
    this.element.setAttribute('aria-labelledby', this.#titleId);

    const title = doc.createElement('h2');
    title.id = this.#titleId;
    title.className = 'sui-pivot__chooser-title';
    title.textContent = 'Field chooser';

    const help = doc.createElement('p');
    help.className = 'sui-pivot__chooser-help';
    help.textContent =
      'Alt+Panah Kiri/Kanan: pindah area; Panah Atas/Bawah: geser urutan; Escape: tutup.';

    this.#body = doc.createElement('div');
    this.#body.className = 'sui-pivot__chooser-body';
    this.#status = doc.createElement('p');
    this.#status.className = 'sui-pivot__chooser-status';
    this.#status.setAttribute('role', 'status');
    this.#status.setAttribute('aria-live', 'polite');

    this.element.append(title, help, this.#body, this.#status);
    this.element.addEventListener('keydown', this.#onKeyDown);
    this.#render();
  }

  #render(focusFieldId?: string): void {
    renderBody(this.#body, this.#fields, this.#doc, this.#titleId);
    if (focusFieldId === undefined) return;
    findFieldButton(this.#body, focusFieldId)?.focus();
  }

  #setStatus(message: string): void {
    this.#status.textContent = message;
  }

  #activeFieldId(): string | undefined {
    const active = this.#doc.activeElement as HTMLElement | null;
    const button = active?.closest<HTMLButtonElement>(FIELD_SELECTOR);
    return button?.dataset['fieldId'];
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
    if (!fieldsChanged(previous, result.fields)) {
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
    const currentIndex = AREA_ORDER.indexOf(field.area);
    if (currentIndex < 0) {
      this.#setStatus('Area field tidak dikenal.');
      return;
    }
    const target =
      AREA_ORDER[
        (currentIndex + direction + AREA_ORDER.length) % AREA_ORDER.length
      ];
    if (!target) return;
    const result = movePivotField(this.#fields, fieldId, target);
    this.#apply(
      result,
      fieldId,
      `Field dipindah ke area ${AREA_LABELS[target]}.`,
    );
  }

  #reorder(fieldId: string, offset: number): void {
    const result = reorderPivotField(this.#fields, fieldId, offset);
    this.#apply(result, fieldId, 'Urutan field diubah.');
  }

  readonly #onKeyDown = (event: KeyboardEvent): void => {
    if (this.#destroyed) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.#close();
      return;
    }
    const fieldId = resolveFieldId(event);
    if (fieldId === undefined) return;
    if (isAreaKey(event)) {
      event.preventDefault();
      this.#moveArea(fieldId, event.key === 'ArrowRight' ? 1 : -1);
      return;
    }
    if (isReorderKey(event)) {
      event.preventDefault();
      this.#reorder(fieldId, event.key === 'ArrowDown' ? 1 : -1);
    }
  };

  #close(): void {
    if (this.element.hidden) return;
    this.element.hidden = true;
    this.#setStatus('');
    this.#options.onClose?.();
  }

  update(fields: readonly PivotField<T>[]): void {
    if (this.#destroyed) return;
    const activeId = this.#activeFieldId();
    this.#fields = fields;
    this.element.hidden = false;
    this.#setStatus('');
    this.#render(activeId);
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.element.removeEventListener('keydown', this.#onKeyDown);
    this.element.replaceChildren();
    this.element.remove();
  }
}

export function createPivotFieldChooser<T = unknown>(
  options: PivotFieldChooserOptions<T>,
): PivotFieldChooser<T> {
  return new PivotFieldChooserImpl(options);
}

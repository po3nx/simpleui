import type { PivotField, PivotFieldArea } from '../api/types.js';

/**
 * Helper DOM internal dialog field chooser PivotGrid (PV-013).
 *
 * Modul ini hanya berisi konstanta tampilan dan fungsi render/keyboard kecil
 * agar `pivot-field-chooser.ts` tetap di bawah batas ukuran berkas.
 */

export const PIVOT_FIELD_CHOOSER_AREA_ORDER: readonly PivotFieldArea[] = [
  'row',
  'column',
  'data',
  'filter',
  'hidden',
];

export const PIVOT_FIELD_CHOOSER_AREA_LABELS: Readonly<
  Record<PivotFieldArea, string>
> = {
  row: 'Baris',
  column: 'Kolom',
  data: 'Data',
  filter: 'Filter',
  hidden: 'Tersembunyi',
};

export const PIVOT_FIELD_CHOOSER_FIELD_SELECTOR = '.sui-pivot__chooser-field';
export const PIVOT_FIELD_CHOOSER_AREA_SELECTOR = '.sui-pivot__chooser-area';
export const PIVOT_FIELD_CHOOSER_ITEM_SELECTOR = '.sui-pivot__chooser-item';

function createFieldButton<T>(
  doc: Document,
  field: PivotField<T>,
): HTMLButtonElement {
  const button = doc.createElement('button');
  button.type = 'button';
  button.className = 'sui-pivot__chooser-field';
  // Nama aksesibel tidak boleh kosong: caption kosong/spasi jatuh ke id field
  // (PV-021 bagian 1). Teks yang terlihat tetap caption bila tersedia.
  const caption = field.caption.trim();
  button.textContent = caption.length > 0 ? field.caption : field.id;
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
  heading.textContent = PIVOT_FIELD_CHOOSER_AREA_LABELS[area];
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

export function renderPivotFieldChooserBody<T>(
  body: HTMLElement,
  fields: readonly PivotField<T>[],
  doc: Document,
  idPrefix: string,
): void {
  const sections = PIVOT_FIELD_CHOOSER_AREA_ORDER.map((area) =>
    createAreaSection(
      doc,
      area,
      fields.filter((field) => field.area === area),
      idPrefix,
    ),
  );
  body.replaceChildren(...sections);
}

export function findPivotFieldChooserButton(
  container: ParentNode,
  fieldId: string,
): HTMLButtonElement | undefined {
  const buttons = container.querySelectorAll<HTMLButtonElement>(
    PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
  );
  for (const button of buttons) {
    if (button.dataset['fieldId'] === fieldId) return button;
  }
  return undefined;
}

export function resolvePivotFieldChooserFieldId(
  event: KeyboardEvent,
): string | undefined {
  const target = event.target as HTMLElement | null;
  const button =
    target?.closest<HTMLButtonElement>(PIVOT_FIELD_CHOOSER_FIELD_SELECTOR) ??
    null;
  return button?.dataset['fieldId'];
}

export function isPivotFieldChooserAreaKey(event: KeyboardEvent): boolean {
  return (
    event.altKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
  );
}

export function isPivotFieldChooserReorderKey(event: KeyboardEvent): boolean {
  return (
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    (event.key === 'ArrowUp' || event.key === 'ArrowDown')
  );
}

export function pivotFieldChooserFieldsChanged<T>(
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

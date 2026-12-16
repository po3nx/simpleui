import type { PivotField } from '../api/types.js';

import {
  createPivotFieldChooser,
  type PivotFieldChooser,
} from './pivot-field-chooser.js';
import { PIVOT_FIELD_CHOOSER_FIELD_SELECTOR } from './pivot-field-chooser-dom.js';

/**
 * Integrasi field chooser ke renderer PivotGrid (PV-013 bagian 3) — internal.
 *
 * Modul ini memasang tombol pembuka (`Field chooser`) di toolbar saudara root
 * grid (di luar `role="grid"`) dan membuat dialog chooser saat dibuka. Dialog
 * dihancurkan lagi ketika ditutup sehingga tidak ada listener/elemen yang
 * menumpuk. Semua perubahan field diteruskan ke pemanggil lewat `onChange`;
 * modul ini tidak membangun cube/layout.
 *
 * Kontrak tombol:
 * - `aria-haspopup="dialog"`, `aria-expanded` mencerminkan dialog terbuka, dan
 *   `aria-controls` menunjuk id dialog hanya selama dialog ada.
 * - Enter/Space ditangani lewat `keydown` (default dicegah) dan mouse lewat
 *   `click`, jadi tombol dapat dioperasikan keyboard maupun pointer tanpa
 *   aktivasi ganda.
 * - Klik tombol saat dialog terbuka menutup dialog (pointerdown di tombol
 *   ditangkap lebih dulu oleh chooser sebagai klik luar; klik susulan yang
 *   sama tidak membuka ulang dialog).
 *
 * `sync()` idempoten: membuat tombol hanya bila `canShow()` true dan daftar
 * field tidak kosong, menghapus tombol + dialog bila syarat tidak lagi
 * terpenuhi, dan memperbarui dialog yang sedang terbuka bila daftar field
 * berubah dari luar.
 */

const TRIGGER_LABEL = 'Field chooser';

export interface PivotGridChooserOptions<T = unknown> {
  /** Container tempat toolbar dipasang (saudara root grid). */
  readonly container: HTMLElement;
  /** Root grid; toolbar disisipkan tepat sebelum elemen ini. */
  readonly anchor: HTMLElement;
  /** Nomor instance renderer untuk id dialog yang stabil. */
  readonly instanceId: number;
  /** Daftar field terbaru; `undefined` berarti belum ada field. */
  readonly getFields: () => readonly PivotField<T>[] | undefined;
  /** Apakah opsi mengizinkan chooser (enabled + sumber data tersedia). */
  readonly canShow: () => boolean;
  /** Dipanggil dengan daftar field baru setelah aksi chooser yang sah. */
  readonly onChange: (fields: readonly PivotField<T>[]) => void;
}

export interface PivotGridChooser {
  /** Sinkronkan tombol/dialog dengan opsi renderer terbaru. */
  sync(): void;
  /** Lepas tombol, dialog, dan seluruh listener; idempoten. */
  destroy(): void;
}

class PivotGridChooserImpl<T> implements PivotGridChooser {
  readonly #options: PivotGridChooserOptions<T>;
  #toolbar: HTMLElement | null = null;
  #button: HTMLButtonElement | null = null;
  #chooser: PivotFieldChooser<T> | null = null;
  #chooserFields: readonly PivotField<T>[] | null = null;
  #suppressClick = false;
  #destroyed = false;

  constructor(options: PivotGridChooserOptions<T>) {
    this.#options = options;
  }

  #dialogId(): string {
    return `sui-pivot-${this.#options.instanceId}-field-chooser`;
  }

  sync(): void {
    if (this.#destroyed) return;
    const fields = this.#options.getFields();
    const show =
      this.#options.canShow() && fields !== undefined && fields.length > 0;
    if (!show) {
      this.#closeChooser();
      this.#removeTrigger();
      return;
    }
    if (this.#button === null) this.#createTrigger();
    if (this.#chooser !== null && fields !== this.#chooserFields) {
      this.#chooser.update(fields);
      this.#chooserFields = fields;
    }
  }

  destroy(): void {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.#closeChooser();
    this.#removeTrigger();
  }

  #createTrigger(): void {
    const doc = this.#options.container.ownerDocument;
    const toolbar = doc.createElement('div');
    toolbar.className = 'sui-pivot__toolbar';
    toolbar.dataset['pivotPart'] = 'toolbar';

    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'sui-pivot__chooser-trigger';
    button.dataset['pivotPart'] = 'field-chooser-button';
    button.textContent = TRIGGER_LABEL;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.addEventListener('click', this.#onTriggerClick);
    button.addEventListener('keydown', this.#onTriggerKeyDown);
    button.addEventListener('pointerdown', this.#onTriggerPointerDown);

    toolbar.append(button);
    this.#options.container.insertBefore(toolbar, this.#options.anchor);
    this.#toolbar = toolbar;
    this.#button = button;
  }

  #removeTrigger(): void {
    const button = this.#button;
    if (button !== null) {
      button.removeEventListener('click', this.#onTriggerClick);
      button.removeEventListener('keydown', this.#onTriggerKeyDown);
      button.removeEventListener('pointerdown', this.#onTriggerPointerDown);
    }
    this.#toolbar?.remove();
    this.#toolbar = null;
    this.#button = null;
    this.#suppressClick = false;
  }

  #open(): void {
    if (this.#destroyed || this.#chooser !== null) return;
    const button = this.#button;
    const fields = this.#options.getFields();
    if (button === null || fields === undefined || fields.length === 0) return;
    // Fokus ke tombol dulu supaya chooser menangkapnya sebagai target
    // pengembalian fokus, termasuk saat dibuka lewat `click()` programatik.
    button.focus();
    const chooser = createPivotFieldChooser<T>({
      fields,
      document: button.ownerDocument,
      onChange: (next) => {
        this.#options.onChange(next);
      },
      onClose: () => {
        this.#handleClosed();
      },
    });
    chooser.element.id = this.#dialogId();
    this.#chooser = chooser;
    this.#chooserFields = fields;
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-controls', chooser.element.id);
    this.#options.container.append(chooser.element);
    // Chooser menjadwalkan fokus awal lewat microtask; fokuskan sekarang agar
    // kontrak "fokus awal ke field pertama" sudah benar secara sinkron.
    const first = chooser.element.querySelector<HTMLElement>(
      PIVOT_FIELD_CHOOSER_FIELD_SELECTOR,
    );
    (first ?? chooser.element).focus();
  }

  /** Panggil `destroy()` chooser; fokus dikembalikan ke tombol oleh chooser. */
  #closeChooser(): void {
    const chooser = this.#chooser;
    if (chooser === null) return;
    this.#chooser = null;
    this.#chooserFields = null;
    chooser.destroy();
    this.#markClosed();
  }

  /** Callback setelah dialog menutup sendiri (Escape/klik luar). */
  #handleClosed(): void {
    const chooser = this.#chooser;
    this.#chooser = null;
    this.#chooserFields = null;
    if (chooser !== null) chooser.destroy();
    this.#markClosed();
  }

  #markClosed(): void {
    const button = this.#button;
    if (button === null) return;
    button.setAttribute('aria-expanded', 'false');
    button.removeAttribute('aria-controls');
  }

  #onTriggerPointerDown = (): void => {
    // Pointerdown di tombol saat dialog terbuka adalah "klik luar" bagi
    // chooser: dialog akan ditutup sebelum event click menyusul.
    this.#suppressClick = this.#chooser !== null;
  };

  #onTriggerClick = (): void => {
    if (this.#destroyed) return;
    if (this.#suppressClick) {
      this.#suppressClick = false;
      return;
    }
    if (this.#chooser !== null) this.#closeChooser();
    else this.#open();
  };

  #onTriggerKeyDown = (event: KeyboardEvent): void => {
    if (
      event.key !== 'Enter' &&
      event.key !== ' ' &&
      event.key !== 'Spacebar'
    ) {
      return;
    }
    event.preventDefault();
    if (this.#destroyed) return;
    if (this.#chooser !== null) this.#closeChooser();
    else this.#open();
  };
}

export function createPivotGridChooser<T>(
  options: PivotGridChooserOptions<T>,
): PivotGridChooser {
  return new PivotGridChooserImpl(options);
}

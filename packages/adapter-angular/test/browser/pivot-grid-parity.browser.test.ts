import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import '@angular/compiler';
import {
  ApplicationRef,
  createComponent,
  provideZonelessChangeDetection,
  type ComponentRef,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import type * as PivotGridModule from '@simpleuijs/pivotgrid';
import type { PivotGridApi } from '@simpleuijs/pivotgrid';
import {
  describePivotGridParity,
  type PivotGridHarness,
  type PivotGridParityOptions,
  type PivotParityRow,
} from '@simpleuijs/testing/pivot-grid-parity';
import { vi } from 'vitest';
import { PivotGridComponent } from '../../src/index.js';

/**
 * Wrapper Angular untuk parity PivotGrid. Adapter Angular belum mengekspos
 * `PivotGridApi` lewat instance/ref, jadi test ini menangkap instance API yang
 * dibuat adapter lewat mock test-only pada `createPivotGrid` (tanpa mengubah
 * API publik adapter). Skenario state (21–23) memakai instance tersebut.
 */
const capture = vi.hoisted(() => ({ api: undefined as unknown }));

vi.mock('@simpleuijs/pivotgrid', async (importOriginal) => {
  const actual = await importOriginal<typeof PivotGridModule>();
  return {
    ...actual,
    createPivotGrid: (...args: Parameters<typeof actual.createPivotGrid>) => {
      const api = actual.createPivotGrid(...args);
      capture.api = api;
      return api;
    },
  };
});

function inputs(options: PivotGridParityOptions): Record<string, unknown> {
  return {
    dataSource: options.dataSource,
    fields: options.fields,
    showGrandTotals: options.showGrandTotals,
    grandTotalsPosition: options.grandTotalsPosition,
    showSubtotals: options.showSubtotals,
    expandAll: options.expandAll,
    rowHeaderWidth: options.rowHeaderWidth,
    columnHeaderHeight: options.columnHeaderHeight,
    fieldChooser: options.fieldChooser,
    stateStoring: options.stateStoring,
    rtlEnabled: options.rtlEnabled,
    locale: options.locale,
    cellTemplate: options.cellTemplate,
    export: options.export,
    onCellClick: options.onCellClick,
    onCellPrepared: options.onCellPrepared,
    onFieldValueExpanded: options.onFieldValueExpanded,
    onFieldValueCollapsed: options.onFieldValueCollapsed,
    onExported: options.onExported,
    onStateChanged: options.onStateChanged,
    onDisposing: options.onDisposing,
  };
}

describePivotGridParity('Angular', (container): PivotGridHarness => {
  let app: Awaited<ReturnType<typeof createApplication>> | undefined;
  let appRef: ApplicationRef | undefined;
  let host: HTMLElement | undefined;
  let ref: ComponentRef<PivotGridComponent> | undefined;

  const apply = (options: PivotGridParityOptions): void => {
    if (!ref) return;
    for (const [key, value] of Object.entries(inputs(options))) {
      ref.setInput(key, value);
    }
    ref.changeDetectorRef.detectChanges();
  };

  const teardown = (): void => {
    const currentRef = ref;
    const currentAppRef = appRef;
    const currentApp = app;
    const currentHost = host;
    ref = undefined;
    appRef = undefined;
    app = undefined;
    host = undefined;
    if (currentRef) {
      currentRef.destroy();
      currentAppRef?.detachView(currentRef.hostView);
    }
    currentApp?.destroy();
    currentHost?.remove();
  };

  return {
    container,
    get element() {
      return (
        container.querySelector<HTMLElement>('.sui-pivot__grid') ?? container
      );
    },
    get api() {
      return capture.api as PivotGridApi<PivotParityRow> | undefined;
    },
    async mount(options) {
      teardown();
      capture.api = undefined;
      app = await createApplication({
        providers: [provideZonelessChangeDetection()],
      });
      appRef = app.injector.get(ApplicationRef);
      host = document.createElement('div');
      host.style.width = '100%';
      host.style.height = '100%';
      container.append(host);
      ref = createComponent(PivotGridComponent, {
        environmentInjector: app.injector,
        hostElement: host,
      });
      appRef.attachView(ref.hostView);
      apply(options);
    },
    async update(options) {
      apply(options);
    },
    async destroy() {
      teardown();
    },
  };
});

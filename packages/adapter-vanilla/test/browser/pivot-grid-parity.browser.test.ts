import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import {
  describePivotGridParity,
  type PivotGridHarness,
  type PivotParityRow,
} from '@simpleuijs/testing/pivot-grid-parity';
import {
  createVanillaPivotGrid,
  type VanillaPivotGrid,
  type VanillaPivotGridPatch,
} from '../../src/index.js';

/**
 * Opsi non-wajib yang di-reset ke default renderer saat `update(options)`
 * mengganti seluruh opsi (kontrak harness). `dataSource`/`fields` wajib dan
 * callback yang tidak disebut dipertahankan adapter.
 */
const RESETTABLE_OPTION_KEYS = [
  'showGrandTotals',
  'grandTotalsPosition',
  'showSubtotals',
  'expandAll',
  'rowHeaderWidth',
  'columnHeaderHeight',
  'fieldChooser',
  'stateStoring',
  'rtlEnabled',
  'locale',
  'cellTemplate',
  'export',
] as const;

/**
 * Wrapper vanilla untuk parity PivotGrid. `createVanillaPivotGrid`
 * mengembalikan `api` secara langsung sehingga skenario state (21–23) tidak
 * memerlukan mock. `element` adalah root grid `.sui-pivot__grid` milik
 * instance aktif.
 */
describePivotGridParity('vanilla', (container): PivotGridHarness => {
  let grid: VanillaPivotGrid<PivotParityRow> | undefined;

  return {
    container,
    get element() {
      return (
        grid?.element ??
        container.querySelector<HTMLElement>('.sui-pivot__grid') ??
        container
      );
    },
    get api() {
      return grid?.api;
    },
    async mount(options) {
      grid?.destroy();
      grid = createVanillaPivotGrid<PivotParityRow>(container, options);
    },
    async update(options) {
      if (grid === undefined) return;
      const patch: Record<string, unknown> = {};
      for (const key of RESETTABLE_OPTION_KEYS) patch[key] = undefined;
      Object.assign(patch, options);
      grid.update(patch as VanillaPivotGridPatch<PivotParityRow>);
    },
    async destroy() {
      grid?.destroy();
      grid = undefined;
    },
  };
});

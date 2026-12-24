import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import {
  createApp,
  defineComponent,
  h,
  nextTick,
  onMounted,
  onUnmounted,
  reactive,
  type App,
  type PropType,
} from 'vue';
import type * as PivotGridModule from '@simpleuijs/pivotgrid';
import type {
  PivotCellTemplateContext,
  PivotGridApi,
} from '@simpleuijs/pivotgrid';
import {
  describePivotGridParity,
  pivotParityOptions,
  PIVOT_PARITY_ROWS,
  type PivotGridHarness,
  type PivotGridParityOptions,
  type PivotParityRow,
} from '@simpleuijs/testing/pivot-grid-parity';
import { describe, expect, it, vi } from 'vitest';
import { PivotGrid, type VuePivotGridProps } from '../../src/index.js';

/**
 * Wrapper Vue untuk parity PivotGrid. Adapter Vue belum mengekspos
 * `PivotGridApi` lewat ref/instance, jadi test ini menangkap instance API yang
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

describePivotGridParity('Vue', (container): PivotGridHarness => {
  const state = reactive<{ options: PivotGridParityOptions }>({
    options: { dataSource: [], fields: [] },
  });
  let app: App | undefined;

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
      capture.api = undefined;
      state.options = options;
      app = createApp(
        defineComponent({
          setup() {
            return () =>
              h(
                PivotGrid,
                state.options as unknown as VuePivotGridProps<
                  Record<string, unknown>
                >,
              );
          },
        }),
      );
      app.mount(container);
      await nextTick();
    },
    async update(options) {
      state.options = options;
      await nextTick();
    },
    async destroy() {
      if (app === undefined) return;
      const current = app;
      app = undefined;
      current.unmount();
      await nextTick();
    },
  };
});

/**
 * Verifikasi slot `#cell` Vue (template 29–31): konteks diteruskan, update
 * data memakai ulang komponen slot (bukan mount ulang), dan unmount
 * me-dispose VNode slot.
 */
describe('Vue PivotGrid — slot #cell', () => {
  it('merender konteks, update tanpa mount ulang, dan dispose saat unmount', async () => {
    const mounted: string[] = [];
    const unmounted: string[] = [];
    const cellKey = (
      context: PivotCellTemplateContext<PivotParityRow>,
    ): string => `${context.rowPath.join('/')}|${context.columnPath.join('/')}`;
    const SlotCell = defineComponent({
      props: {
        context: {
          type: Object as PropType<PivotCellTemplateContext<PivotParityRow>>,
          required: true,
        },
      },
      setup(props) {
        onMounted(() => mounted.push(cellKey(props.context)));
        onUnmounted(() => unmounted.push(cellKey(props.context)));
        return () =>
          h(
            'span',
            { class: 'slot-cell' },
            `slot:${String(props.context.value)}`,
          );
      },
    });
    const container = document.createElement('div');
    container.style.width = '800px';
    container.style.height = '400px';
    document.body.append(container);
    const state = reactive<{ options: PivotGridParityOptions }>({
      options: pivotParityOptions(),
    });
    const app = createApp(
      defineComponent({
        setup() {
          return () =>
            h(
              PivotGrid,
              state.options as unknown as VuePivotGridProps<
                Record<string, unknown>
              >,
              {
                cell: (context: unknown) =>
                  h(SlotCell, {
                    context: context as PivotCellTemplateContext<
                      readonly PivotParityRow[]
                    >,
                  }),
              },
            );
        },
      }),
    );
    try {
      app.mount(container);
      await nextTick();
      expect(container.querySelectorAll('.slot-cell')).toHaveLength(63);
      expect(
        [...container.querySelectorAll('.slot-cell')].some(
          (cell) => cell.textContent === 'slot:10',
        ),
      ).toBe(true);
      const mountsBefore = mounted.length;
      const updated = PIVOT_PARITY_ROWS.map((row) =>
        row.region === 'A' &&
        row.city === 'X' &&
        row.year === '2024' &&
        row.quarter === 'Q1'
          ? { ...row, amount: 110 }
          : row,
      );
      state.options = pivotParityOptions({ dataSource: updated });
      await nextTick();
      expect(mounted).toHaveLength(mountsBefore);
      expect(
        [...container.querySelectorAll('.slot-cell')].some(
          (cell) => cell.textContent === 'slot:110',
        ),
      ).toBe(true);
      app.unmount();
      await nextTick();
      expect(unmounted).toHaveLength(mounted.length);
    } finally {
      app.unmount();
      container.remove();
    }
  });
});

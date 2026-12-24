import '../../../theme/src/tokens.css';
import '../../../pivotgrid/src/styles/pivot-grid.css';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type * as PivotGridModule from '@simpleuijs/pivotgrid';
import {
  describePivotGridParity,
  type PivotGridHarness,
  type PivotGridParityOptions,
  type PivotParityRow,
} from '@simpleuijs/testing/pivot-grid-parity';
import { vi } from 'vitest';
import { PivotGrid, type PivotGridProps } from '../../src/index.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Wrapper React untuk parity PivotGrid. Adapter React belum mengekspos
 * `PivotGridApi` lewat ref, jadi test ini menangkap instance API yang dibuat
 * adapter lewat mock test-only pada `createPivotGrid` (tanpa mengubah API
 * publik adapter). Skenario state (21–23) memakai instance tersebut.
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

describePivotGridParity('React', (container): PivotGridHarness => {
  let root: Root | undefined;

  const render = async (options: PivotGridParityOptions): Promise<void> => {
    const element = createElement(
      PivotGrid,
      options as unknown as PivotGridProps<Record<string, unknown>>,
    );
    await act(async () => {
      root?.render(element);
    });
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
      capture.api = undefined;
      root = createRoot(container);
      await render(options);
    },
    async update(options) {
      await render(options);
    },
    async destroy() {
      if (root === undefined) return;
      const current = root;
      root = undefined;
      await act(async () => {
        current.unmount();
      });
    },
  };
});

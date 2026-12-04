import type { FilterExpression, Key } from '@simpleuijs/core';
import {
  createDataGrid,
  type VanillaDataGrid,
  type VanillaDataGridOptions,
} from '@simpleuijs/vanilla';
import { DEMO_SCENARIOS, type DatagridDemo } from './datagrid-demos.js';
import {
  computeDemoView,
  type DemoSortDescriptor,
  type DemoViewState,
} from './datagrid-pipeline.js';

/**
 * Galeri demo interaktif (DG-086). Adapter DataGrid bersifat controlled: view
 * hanya mengirim kejadian, jadi galeri ini memegang state + data dan memanggil
 * `update` pada setiap interaksi agar sort/filter/cari/paging benar-benar
 * mengubah isi grid.
 */

type Row = Record<string, unknown>;

interface DemoHandlers {
  readonly onSortChange: (sortBy: readonly DemoSortDescriptor[]) => void;
  readonly onPageChange: (next: {
    pageIndex: number;
    pageSize: number;
  }) => void;
  readonly onSearchChange: (query: string) => void;
  readonly onFilterChange: (filter: FilterExpression | null) => void;
}

interface DemoRenderContext {
  readonly data: readonly Row[];
  readonly state: DemoViewState;
  readonly handlers: DemoHandlers;
  readonly onCommit: (key: Key, changes: Record<string, unknown>) => void;
}

const SEARCH_FIELDS = ['name', 'city'] as const;
const DEFAULT_PAGE_SIZE = 20;

function searchFieldsOf(
  options: DatagridDemo['options'] | undefined,
): readonly string[] {
  const fields = options?.viewOptions?.['searchFields'];
  return Array.isArray(fields) ? (fields as readonly string[]) : SEARCH_FIELDS;
}

function editingWith(
  editing: VanillaDataGridOptions['editing'],
  onCommit: (key: Key, changes: Record<string, unknown>) => void,
): VanillaDataGridOptions['editing'] {
  return editing ? { ...editing, onCommit } : undefined;
}

/** Opsi lengkap satu render: state interaksi + baris hasil pipeline. */
function buildOptions(
  scenario: DatagridDemo,
  context: DemoRenderContext,
): VanillaDataGridOptions {
  const { data, state, handlers, onCommit } = context;
  const view = computeDemoView(data, state, searchFieldsOf(scenario.options));
  const editing = scenario.options?.editing;
  const summary = scenario.options?.viewOptions?.['summaryItems'];
  return {
    ...scenario.options,
    columns: scenario.columns,
    rows: view.rows,
    keyExpr: 'id',
    pageIndex: view.pageIndex,
    pageSize: state.pageSize,
    totalCount: view.totalCount,
    sortBy: state.sortBy,
    onSortChange: handlers.onSortChange,
    onPageChange: handlers.onPageChange,
    onSearchChange: handlers.onSearchChange,
    ...(editing ? { editing: editingWith(editing, onCommit) } : {}),
    viewOptions: {
      ...scenario.options?.viewOptions,
      ...(summary ? { summaryRows: view.filteredRows } : {}),
      onFilterChange: handlers.onFilterChange,
    },
  };
}

function initialStateOf(scenario: DatagridDemo): DemoViewState {
  return {
    query: '',
    filter: null,
    sortBy: scenario.options?.sortBy ?? [],
    pageIndex: 0,
    pageSize: scenario.options?.pageSize ?? DEFAULT_PAGE_SIZE,
  };
}

function createHandlers(
  update: (patch: Partial<DemoViewState>) => void,
): DemoHandlers {
  return {
    onSortChange: (sortBy) => {
      update({ sortBy, pageIndex: 0 });
    },
    onPageChange: (next) => {
      update(next);
    },
    onSearchChange: (query) => {
      update({ query, pageIndex: 0 });
    },
    onFilterChange: (filter) => {
      update({ filter, pageIndex: 0 });
    },
  };
}

const EMPTY_STATE: DemoViewState = {
  query: '',
  filter: null,
  sortBy: [],
  pageIndex: 0,
  pageSize: DEFAULT_PAGE_SIZE,
};

function commitRow(
  data: readonly Row[],
  key: Key,
  changes: Record<string, unknown>,
): Row[] {
  return data.map((row) => (row['id'] === key ? { ...row, ...changes } : row));
}

interface DemoSession {
  readonly renderScenario: (id: string) => void;
  readonly destroy: () => void;
}

/** Satu sesi galeri: menyimpan state interaksi dan data yang bisa diedit. */
function createSession(
  host: HTMLElement,
  description: HTMLParagraphElement,
): DemoSession {
  let grid: VanillaDataGrid | null = null;
  let scenario: DatagridDemo | null = null;
  let data: Row[] = [];
  let state = EMPTY_STATE;

  function apply(): void {
    if (!grid || !scenario) {
      return;
    }
    grid.update(
      buildOptions(scenario, {
        data,
        state,
        handlers,
        onCommit: (key, changes) => {
          data = commitRow(data, key, changes);
          apply();
        },
      }),
    );
  }

  function update(patch: Partial<DemoViewState>): void {
    state = { ...state, ...patch };
    apply();
  }

  const handlers = createHandlers(update);

  function renderScenario(id: string): void {
    const next =
      DEMO_SCENARIOS.find((entry) => entry.id === id) ?? DEMO_SCENARIOS[0];
    if (!next) {
      return;
    }
    grid?.destroy();
    host.replaceChildren();
    scenario = next;
    data = next.rows.map((row) => ({ ...row }));
    state = initialStateOf(next);
    description.textContent = `${next.description} (${String(data.length)} baris)`;
    grid = createDataGrid(
      host,
      buildOptions(next, { data, state, handlers, onCommit: apply }),
    );
  }

  return {
    renderScenario,
    destroy: () => {
      grid?.destroy();
      grid = null;
    },
  };
}

interface DemoControls {
  readonly select: HTMLSelectElement;
  readonly description: HTMLParagraphElement;
  readonly host: HTMLElement;
}

function createControls(root: HTMLElement): DemoControls {
  const controls = document.createElement('div');
  controls.className = 'sui-docs-demo__controls';
  const label = document.createElement('label');
  label.textContent = 'Skenario';
  label.htmlFor = 'demo-scenario';
  const select = document.createElement('select');
  select.id = 'demo-scenario';
  for (const [index, scenario] of DEMO_SCENARIOS.entries()) {
    const option = document.createElement('option');
    option.value = scenario.id;
    option.textContent = `${String(index + 1)}. ${scenario.title}`;
    select.append(option);
  }
  label.append(select);
  const description = document.createElement('p');
  description.className = 'sui-docs-demo__description';
  controls.append(label, description);
  const host = document.createElement('div');
  host.className = 'sui-docs-demo__grid';
  root.append(controls, host);
  return { select, description, host };
}

/** Pasang galeri demo; mengembalikan cleanup untuk router dokumentasi. */
export function mountDatagridDemos(root: HTMLElement): () => void {
  root.replaceChildren();
  const { select, description, host } = createControls(root);
  const session = createSession(host, description);
  select.addEventListener('change', () => {
    session.renderScenario(select.value);
  });
  session.renderScenario(DEMO_SCENARIOS[0]?.id ?? 'dasar');
  return () => {
    session.destroy();
    root.replaceChildren();
  };
}

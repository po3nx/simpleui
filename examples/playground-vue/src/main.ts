import { createApp, h, reactive } from 'vue';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';
import './style.css';
import { DataGrid, createVueBridge } from '@simpleuijs/vue';
import { COLUMNS, createRows, sortByTotalDesc, type Row } from './demo.js';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Elemen ${selector} tidak ditemukan`);
  return element;
}

/* ---------- DataGrid ---------- */

const gridHost = requireElement<HTMLElement>('#grid');
const gridState = reactive<{ rows: Row[]; sortDesc: boolean }>({
  rows: createRows(6),
  sortDesc: false,
});

createApp({
  setup() {
    return () =>
      h(DataGrid, {
        columns: COLUMNS,
        rows: gridState.sortDesc
          ? sortByTotalDesc(gridState.rows)
          : gridState.rows,
        keyExpr: 'id',
        pageSize: 6,
        selectionMode: 'single',
        sortBy: gridState.sortDesc ? [{ selector: 'total', desc: true }] : [],
      });
  },
}).mount(gridHost);

document
  .querySelector<HTMLButtonElement>('#add-row')
  ?.addEventListener('click', () => {
    gridState.rows = [
      ...gridState.rows,
      ...createRows(1, gridState.rows.length),
    ];
  });

document
  .querySelector<HTMLButtonElement>('#sort-total')
  ?.addEventListener('click', () => {
    gridState.sortDesc = !gridState.sortDesc;
  });

/* ---------- Harness adapter (bridge lifecycle) ---------- */

const host = requireElement<HTMLElement>('#host');
const status = requireElement<HTMLElement>('#status');

const bridge = createVueBridge();
let items = ['Baris 1', 'Baris 2'];
let mounted = false;

const LABEL = 'Daftar playground';

function updateStatus(): void {
  status.textContent = mounted ? `mounted: ${items.length} item` : 'unmounted';
}

function mount(): void {
  bridge.mount(host, { items, label: LABEL });
  mounted = true;
  updateStatus();
}

function rerender(): void {
  if (mounted) void bridge.update({ items, label: LABEL });
  updateStatus();
}

document
  .querySelector<HTMLButtonElement>('#add')
  ?.addEventListener('click', () => {
    items = [...items, `Baris ${items.length + 1}`];
    rerender();
  });

document
  .querySelector<HTMLButtonElement>('#clear')
  ?.addEventListener('click', () => {
    items = [];
    rerender();
  });

document
  .querySelector<HTMLButtonElement>('#unmount')
  ?.addEventListener('click', () => {
    bridge.unmount();
    mounted = false;
    updateStatus();
  });

document
  .querySelector<HTMLButtonElement>('#mount')
  ?.addEventListener('click', () => {
    if (!mounted) mount();
  });

mount();

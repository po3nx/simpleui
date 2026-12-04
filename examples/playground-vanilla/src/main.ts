import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';
import './style.css';
import {
  createDataGrid,
  createVanillaBridge,
  type VanillaDataGrid,
} from '@simpleuijs/vanilla';
import { COLUMNS, createRows, sortByTotalDesc, type Row } from './demo.js';

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Elemen ${selector} tidak ditemukan`);
  return element;
}

/* ---------- DataGrid ---------- */

const gridHost = requireElement<HTMLElement>('#grid');
let rows: Row[] = createRows(6);
let sortDesc = false;

const grid: VanillaDataGrid = createDataGrid(gridHost, {
  columns: COLUMNS,
  rows,
  keyExpr: 'id',
  pageSize: 6,
  selectionMode: 'single',
});

function refreshGrid(): void {
  const display = sortDesc ? sortByTotalDesc(rows) : rows;
  grid.update({
    columns: COLUMNS,
    rows: display,
    sortBy: sortDesc ? [{ selector: 'total', desc: true }] : [],
  });
}

document
  .querySelector<HTMLButtonElement>('#add-row')
  ?.addEventListener('click', () => {
    rows = [...rows, ...createRows(1, rows.length)];
    refreshGrid();
  });

document
  .querySelector<HTMLButtonElement>('#sort-total')
  ?.addEventListener('click', () => {
    sortDesc = !sortDesc;
    refreshGrid();
  });

/* ---------- Harness adapter (bridge lifecycle) ---------- */

const host = requireElement<HTMLElement>('#host');
const status = requireElement<HTMLElement>('#status');

const bridge = createVanillaBridge();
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
  if (mounted) bridge.update({ items, label: LABEL });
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

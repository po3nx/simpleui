import { createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';
import './style.css';
import { DataGrid, createReactBridge } from '@simpleuijs/react';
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

const root: Root = createRoot(gridHost);

function renderGrid(): void {
  root.render(
    createElement(DataGrid<Row>, {
      columns: COLUMNS,
      rows: sortDesc ? sortByTotalDesc(rows) : rows,
      keyExpr: 'id',
      pageSize: 6,
      selectionMode: 'single',
      sortBy: sortDesc ? [{ selector: 'total', desc: true }] : [],
    }),
  );
}

renderGrid();

document
  .querySelector<HTMLButtonElement>('#add-row')
  ?.addEventListener('click', () => {
    rows = [...rows, ...createRows(1, rows.length)];
    renderGrid();
  });

document
  .querySelector<HTMLButtonElement>('#sort-total')
  ?.addEventListener('click', () => {
    sortDesc = !sortDesc;
    renderGrid();
  });

/* ---------- Harness adapter (bridge lifecycle) ---------- */

const host = requireElement<HTMLElement>('#host');
const status = requireElement<HTMLElement>('#status');

const bridge = createReactBridge();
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

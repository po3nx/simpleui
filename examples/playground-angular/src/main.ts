import '@angular/compiler';

import {
  createComponent,
  provideZonelessChangeDetection,
  type ApplicationRef,
  type ComponentRef,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import '@simpleuijs/theme/styles.css';
import '@simpleuijs/datagrid/styles.css';
import './style.css';
import { DataGridComponent, createAngularBridge } from '@simpleuijs/angular';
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
let gridRef: ComponentRef<DataGridComponent> | null = null;

function applyGrid(): void {
  if (!gridRef) return;
  gridRef.setInput('columns', COLUMNS);
  gridRef.setInput('rows', sortDesc ? sortByTotalDesc(rows) : rows);
  gridRef.setInput(
    'sortBy',
    sortDesc ? [{ selector: 'total', desc: true }] : [],
  );
  gridRef.changeDetectorRef.detectChanges();
}

async function mountGrid(): Promise<void> {
  const appRef: ApplicationRef = await createApplication({
    providers: [provideZonelessChangeDetection()],
  });
  const hostElement = document.createElement('div');
  hostElement.className = 'sui-angular-grid-host';
  gridHost.append(hostElement);
  const ref = createComponent(DataGridComponent, {
    environmentInjector: appRef.injector,
    hostElement,
  });
  ref.setInput('keyExpr', 'id');
  ref.setInput('pageSize', 6);
  ref.setInput('selectionMode', 'single');
  gridRef = ref;
  applyGrid();
  appRef.attachView(ref.hostView);
  ref.changeDetectorRef.detectChanges();
}

void mountGrid();

document
  .querySelector<HTMLButtonElement>('#add-row')
  ?.addEventListener('click', () => {
    rows = [...rows, ...createRows(1, rows.length)];
    applyGrid();
  });

document
  .querySelector<HTMLButtonElement>('#sort-total')
  ?.addEventListener('click', () => {
    sortDesc = !sortDesc;
    applyGrid();
  });

/* ---------- Harness adapter (bridge lifecycle) ---------- */

const host = requireElement<HTMLElement>('#host');
const status = requireElement<HTMLElement>('#status');

const bridge = createAngularBridge();
let items = ['Baris 1', 'Baris 2'];
let mounted = false;

const LABEL = 'Daftar playground';

function updateStatus(): void {
  status.textContent = mounted ? `mounted: ${items.length} item` : 'unmounted';
}

function mount(): void {
  void bridge.mount(host, { items, label: LABEL }).then(updateStatus);
  mounted = true;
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

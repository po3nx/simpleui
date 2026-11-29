/* global SimpleUI, document */
const rows = Array.from({ length: 20 }, (_, index) => ({
  id: index + 1,
  name: `Karyawan ${String(index + 1).padStart(2, '0')}`,
  total: (index + 1) * 10,
}));

SimpleUI.createDataGrid(document.getElementById('grid'), {
  columns: [
    { dataField: 'name', caption: 'Nama' },
    { dataField: 'total', caption: 'Total', dataType: 'number' },
  ],
  rows,
  keyExpr: 'id',
  pageIndex: 0,
  pageSize: 10,
  totalCount: rows.length,
  viewOptions: { searchPanel: true, filterRow: true },
});

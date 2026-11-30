---
'@simpleui/datagrid': patch
---

Perf: cache hasil grouping per array baris sehingga expand/collapse tidak
membangun ulang grup 100k; benchmark 100k (mount/scroll/sort/filter/group/
toggle/heap) dan gate CI ditambahkan.

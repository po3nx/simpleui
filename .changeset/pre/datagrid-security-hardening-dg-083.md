---
'@simpleui/datagrid': patch
---

Hardening keamanan: korpus XSS/fuzz deterministik untuk sel/caption/summary,
uji CSV/XLSX formula guard, state korup/oversize, filter injection, static
hygiene (tanpa innerHTML/eval), dan E2E CSP `script-src 'self'` tanpa inline
script.

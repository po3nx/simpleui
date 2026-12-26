---
'@simpleuijs/pivotgrid': patch
---

Tingkatkan aksesibilitas PivotGrid: live region mengumumkan hasil toggle ekspansi UI
(klik/keyboard) dengan label hierarki tanpa mengumumkan inisialisasi, restore, scroll,
atau method API; header memakai `aria-label` berhierarki (bukan `aria-level`/treegrid)
sehingga member bernama sama di level berbeda dapat dibedakan; `aria-sort` tidak
dipasang karena tidak ada sorting kolom interaktif; dan label field chooser/status
diperjelas.

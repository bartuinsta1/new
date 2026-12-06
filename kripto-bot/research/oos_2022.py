"""Seçilen ayarları hiç görülmemiş 2022-2024 döneminde test eder.  LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/oos_2022.py"""
import numpy as np, pandas as pd
from research import lab, portfolio, limits
cut = pd.Timestamp("2024-12-06", tz="UTC")
k = int(np.searchsorted(lab.TS, cut))
print(f"Görülmemiş dönem: {lab.TS[200]:%Y-%m-%d} → {cut:%Y-%m-%d} ({k} saat); veri {len(lab.C.columns)} coin")
trades = {n: fn() for n, fn in portfolio.CHOSEN.items()}
for n, ts in trades.items():
    df = lab.run(ts); a = df[df.i < k]; b = df[df.i >= k]
    print(f"{n:24s} ESKİ (2022-24): {len(a):4d} işlem ort {a.R.mean():+.3f}R top {a.R.sum():+6.1f}R | YENİ (2025-26): {len(b):4d} ort {b.R.mean():+.3f}R top {b.R.sum():+6.1f}R")
for mo, ms, lbl in ((999, 999, "limitsiz"), (20, 8, "en çok 20 açık")):
    df = limits.capped(trades, mo, ms)
    for nm, part in (("2022-24", df[df.i < k]), ("2025-26", df[df.i >= k])):
        m = lab.monthly_R(part); m = m[(m.index >= lab.TS[200].strftime("%Y-%m")) & ((m.index < cut.strftime("%Y-%m")) if nm == "2022-24" else (m.index >= cut.strftime("%Y-%m")))]
        eq = part.sort_values("j").R.cumsum(); dd = (eq.cummax() - eq).max()
        print(f"{lbl:15s} {nm}: {len(part)} işlem · ort {part.R.mean():+.3f}R · ortanca ay {m.median():+.1f}R · ortalama ay {m.mean():+.1f}R · en kötü ay {m.min():+.1f}R · zararlı ay {int((m<0).sum())}/{len(m)} · en büyük düşüş {dd:.1f}R")
    m = lab.monthly_R(df[df.i < k]); print("  yıllık R (2022-24):", m.groupby(m.index.str[:4]).sum().round(1).to_dict())

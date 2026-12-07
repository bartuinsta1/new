"""Kırılım LONG'u sadece "geniş yükseliş" dönemlerinde çalıştırmak: evrenin yüzde kaçı 50g ortalamasının üstünde?
Eşik 2022-24'te seçilir, 2025-26'da (görülmemiş) denenir.  LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/breadth.py"""
import numpy as np, pandas as pd
from research import lab
cut = int(np.searchsorted(lab.TS, pd.Timestamp("2024-12-06", tz="UTC")))
sma = lab.C.rolling(24 * 50, min_periods=24 * 40).mean()
valid = sma.notna() & lab.C.notna()
breadth = ((lab.C > sma) & valid).sum(axis=1) / valid.sum(axis=1).replace(0, np.nan)
base = lab.s_breakout(days=20, sl=0.08, trail=0.10, regime=True)
rows = []
for th in (0.0, 0.3, 0.4, 0.5, 0.6, 0.7):
    df = lab.run([t for t in base if breadth.iat[t.i] >= th])
    a, b = df[df.i < cut], df[df.i >= cut]
    ma, mb = lab.monthly_R(a), lab.monthly_R(b)
    ma, mb = ma[(ma.index >= "2022-01") & (ma.index < "2024-12")], mb[mb.index >= "2024-12"]
    rows.append(dict(eşik=th, sec_n=len(a), sec_R=round(a.R.sum(), 1), sec_ort=round(a.R.mean(), 3), sec_zararlı_ay=f"{(ma<0).sum()}/{len(ma)}",
                     test_n=len(b), test_R=round(b.R.sum(), 1), test_ort=round(b.R.mean(), 3), test_zararlı_ay=f"{(mb<0).sum()}/{len(mb)}"))
print(pd.DataFrame(rows).to_string(index=False))
print("Şu anki genişlik:", round(float(breadth.iloc[-1]), 2))

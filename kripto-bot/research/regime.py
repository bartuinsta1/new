"""Plan 2b: short stratejilerine piyasa rejimi filtresi. Ayar 2025-26'da seçilir, 2022-24'te (görülmemiş) denenir.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/regime.py
Not: 2022-24'te short'ların battığını gördükten sonra filtre eklemek hafif "veri gözetleme"dir; sonuç buna göre yorumlanmalı.
"""
import itertools
import numpy as np
import pandas as pd
from research import lab

cut = int(np.searchsorted(lab.TS, pd.Timestamp("2024-12-06", tz="UTC")))
btc = lab.C["BTCUSDT"]
REG = {
    "filtre yok": np.ones(lab.N, bool),
    "BTC < 50g ort": (btc < btc.rolling(24 * 50, min_periods=24 * 40).mean()).values,
    "BTC < 200g ort": (btc < btc.rolling(24 * 200, min_periods=24 * 150).mean()).values,
    "BTC 30g getiri < 0": (btc / btc.shift(24 * 30) - 1 < 0).values,
}
FAM = {
    "sönen pompa SHORT": (lab.s_fade_short, dict(c7min=[0.3, 0.5], c24max=[-0.10, -0.20], sl=[0.15, 0.25], tp=[0.3, 0.5], hz=[72, 168])),
    "haftalık tersine SHORT": (lambda **k: lab.s_weekly("reversal", **k), dict(top=[3, 5], sl=[0.15, 0.30], hz=[72, 168])),
}
rows = []
for fam, (fn, space) in FAM.items():
    for vals in itertools.product(*space.values()):
        p = dict(zip(space, vals))
        trades = fn(**p)
        for rn, mask in REG.items():
            df = lab.run([t for t in trades if mask[t.i]])
            a, b = df[df.i >= cut], df[df.i < cut]       # a = seçim (2025-26), b = görülmemiş (2022-24)
            rows.append(dict(aile=fam, rejim=rn, **p, sec_n=len(a), sec_R=a.R.sum(), sec_ort=a.R.mean() if len(a) else 0,
                             gor_n=len(b), gor_R=b.R.sum(), gor_ort=b.R.mean() if len(b) else 0))
r = pd.DataFrame(rows)
for fam in FAM:
    x = r[(r.aile == fam) & (r.sec_n >= 15)]
    print(f"\n### {fam}")
    for rn in REG:
        y = x[x.rejim == rn].sort_values("sec_ort", ascending=False)
        if y.empty:
            continue
        best = y.iloc[0]
        good = y[y.sec_ort > 0]
        print(f"{rn:20s} seçilen: {dict((k, best[k]) for k in FAM[fam][1])} | 2025-26: {best.sec_n:3.0f} işlem {best.sec_R:+6.1f}R | "
              f"2022-24: {best.gor_n:3.0f} işlem {best.gor_R:+6.1f}R | seçimde kârlı {len(good)} ayarın görülmemişte kârlı olanı {int((good.gor_R > 0).sum())}")

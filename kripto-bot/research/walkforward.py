"""Plan 2: kayan pencereli (walk-forward) ayar seçimi, 5 yıl.
Her 6 ayda bir: önceki 18 ayda en iyi ortalama R'yi veren ayarı seç (en az 10 işlem), sonraki 6 ayda onu kullan.
Böylece her işlem, seçildiği anda henüz görülmemiş veride yapılmış olur.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/walkforward.py
"""
import itertools
import numpy as np
import pandas as pd
from research import lab

btc = lab.C["BTCUSDT"]
bear = (btc / btc.shift(24 * 30) - 1 < 0).values
f = lambda ts: [t for t in ts if bear[t.i]]
FAM = {
    "kırılım LONG": (lambda **k: lab.s_breakout(**k), dict(days=[20, 40], sl=[0.08, 0.15], trail=[0.10, 0.20], regime=[True, False])),
    "trend LONG": (lambda **k: lab.s_trend_majors(**k), dict(fast=[10, 20], slow=[50, 100], sl=[0.08, 0.15], trail=[0.10, 0.20])),
    "korku dibi LONG": (lambda **k: lab.s_fear_long(**k), dict(th=[-0.06, -0.08], sl=[0.06, 0.10], tp=[0.08, 0.15], hz=[72, 168])),
    "sönen pompa SHORT*": (lambda **k: f(lab.s_fade_short(**k)), dict(c7min=[0.3, 0.5], c24max=[-0.10, -0.20], sl=[0.15, 0.25], tp=[0.3, 0.5], hz=[72, 168])),
    "haftalık tersine SHORT*": (lambda **k: f(lab.s_weekly("reversal", **k)), dict(top=[3, 5], sl=[0.15, 0.30], hz=[72, 168])),
}
H6 = 24 * 182
starts = list(range(24 * 548 + 200, lab.N, H6))          # ilk 18 ay sadece eğitim
oos = []
for fam, (fn, space) in FAM.items():
    res = {vals: lab.run(fn(**dict(zip(space, vals)))) for vals in itertools.product(*space.values())}
    picks = []
    for s0 in starts:
        best, bv = None, -1e9
        for vals, df in res.items():
            tr = df[(df.i >= s0 - 24 * 548) & (df.i < s0)]
            if len(tr) >= 10 and tr.R.mean() > bv:
                best, bv = vals, tr.R.mean()
        if best is None or bv <= 0:
            picks.append("—")          # eğitimde kârlı ayar yoksa bu 6 ay o strateji çalışmaz
            continue
        te = res[best][(res[best].i >= s0) & (res[best].i < s0 + H6)]
        oos.append(te.assign(aile=fam))
        picks.append(f"{lab.TS[s0]:%Y-%m}:{dict(zip(space, best))}")
    print(f"{fam}: {len(picks)} pencere, seçimler → " + " | ".join(str(p) for p in picks[:2]) + " …")
df = pd.concat(oos)
m = lab.monthly_R(df)
m = m[m.index >= lab.TS[starts[0]].strftime("%Y-%m")]
print(f"\nWALK-FORWARD (tamamen görülmemiş): {len(df)} işlem, {len(m)} ay")
print("Aile bazında R:", df.groupby("aile").R.sum().round(1).to_dict())
print("Yıllık R:", m.groupby(m.index.str[:4]).sum().round(1).to_dict())
print(f"Aylık: ortanca {m.median():+.1f}R · ortalama {m.mean():+.1f}R · en kötü {m.min():+.1f}R · zararlı ay {int((m<0).sum())}/{len(m)}")

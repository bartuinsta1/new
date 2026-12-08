"""Plan 2c: v2 portföyde aylık dalgalanmayı azaltma.
Ağırlıklar ve düşüş freni 2022–2024'te seçilir, 2025–26'da (görülmemiş) sınanır.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/smooth.py
"""
import numpy as np
import pandas as pd
from research import lab, limits
from research.v2 import V2

SPLIT = "2025-01"


def stats(m, dd):
    return (f"ort {m.mean():+5.2f}R · ortanca {m.median():+5.2f}R · std {m.std():4.1f} · en kötü {m.min():+6.1f} · "
            f"zararlı {int((m < 0).sum()):2d}/{len(m)} · düşüş {dd:5.1f}R · ort/std {m.mean()/m.std():.2f}")


def evaluate(df, w, brake=None):
    """w: strateji→risk çarpanı. brake=(eşik_R, çarpan): tepeden düşüş eşiği aşınca yeni işlemler çarpanla küçülür."""
    df = df.sort_values("i").copy()
    df["Rw"] = df.R * df.strateji.map(w)
    if brake:
        th, k = brake
        # sadece giriş anında KAPANMIŞ işlemlerin bilgisini kullan (ileriye bakış yok)
        rows = df.reset_index(drop=True)
        events = sorted([(r.i, 0, k_) for k_, r in rows.iterrows()] + [(r.j, -1, k_) for k_, r in rows.iterrows()])
        eq, peak, mult, final = 0.0, 0.0, {}, {}
        for t, typ, k_ in events:
            if typ == -1:
                if k_ in mult:
                    final[k_] = rows.Rw[k_] * mult[k_]
                    eq += final[k_]
                    peak = max(peak, eq)
            else:
                mult[k_] = k if peak - eq > th else 1.0
        rows["Rw"] = [final.get(k_, rows.Rw[k_] * mult.get(k_, 1)) for k_ in rows.index]
        df = rows
    m = lab.monthly_R(df.assign(R=df.Rw))
    m = m[m.index >= "2022-01"]
    eq = df.sort_values("j").Rw.cumsum()
    return m, (eq.cummax() - eq).max()


def main():
    df = limits.capped({n: fn() for n, fn in V2.items()}, 20, 12)
    df["ay"] = [lab.TS[i].strftime("%Y-%m") for i in df.i]
    tr = df[df.ay < SPLIT]
    names = list(V2)
    # 1) ters-oynaklık ağırlığı (eğitim döneminde strateji aylık R std'si)
    sd = {n: lab.monthly_R(tr[tr.strateji == n]).reindex(sorted(tr.ay.unique()), fill_value=0).std() for n in names}
    inv = {n: (1 / sd[n]) for n in names}
    s = sum(inv.values()) / len(names)
    schemes = {
        "eşit (mevcut)": {n: 1.0 for n in names},
        "ters-oynaklık": {n: inv[n] / s for n in names},
        "short'lar yarım": {n: (0.5 if "SHORT" in n else 1.0) for n in names},
        "korku dibi ×2": {n: (2.0 if "korku" in n else 1.0) for n in names},
        "trend+korku ×1.5, kırılım ×0.75": {n: {"kırılım LONG": 0.75}.get(n, 1.5 if ("trend" in n or "korku" in n) else 1.0) for n in names},
    }
    print("Eğitim (2022–24) strateji aylık std:", {n: round(v, 2) for n, v in sd.items()})
    res = {}
    for lbl, w in schemes.items():
        for br in (None, (10, 0.5), (20, 0.5)):
            m, dd = evaluate(df, w, br)
            mtr, mte = m[m.index < SPLIT], m[m.index >= SPLIT]
            key = f"{lbl}" + (f" + fren {br[0]}R→×{br[1]}" if br else "")
            res[key] = (mtr.mean() / mtr.std(), m, dd)
            print(f"\n{key}\n  eğitim 22–24: {stats(mtr, 0)}\n  sınav 25–26 : {stats(mte, 0)}\n  tümü        : {stats(m, dd)}")
    best = max(res, key=lambda k: res[k][0])
    print(f"\nEĞİTİMDE en iyi ort/std: {best}")


if __name__ == "__main__":
    main()

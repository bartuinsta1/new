"""Nihai sistemde hayatta kalma yanlılığı: sadece 5 yıllık dönemin başında (Ara 2021) zaten listelenmiş coinler.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/survivor_final.py
"""
import numpy as np
from research import lab, limits
from research.v2 import V2
from research.smooth import evaluate, stats
from research.funding import SL, W

old = {s for s in lab.C.columns if np.isfinite(lab.Ca[250, lab.COL[s]])}


def main():
    print(f"Başta var olan coin: {len(old)}/{len(lab.C.columns)}")
    for lbl, keep in (("tüm coinler", lambda s: True), ("sadece başta var olanlar", lambda s: s in old)):
        tr = {n: [t for t in fn() if keep(t.sym)] for n, fn in V2.items()}
        df = limits.capped(tr, 20, 12)
        df["R"] = df.R - 0.0001 * (df.j - df.i) / 8 / df.strateji.map(SL)
        m, dd = evaluate(df, W)
        print(f"{lbl:26s} {len(df):4d} işlem · {stats(m, dd)}")
        print("   strateji R:", df.assign(Rw=df.R * df.strateji.map(W)).groupby("strateji").Rw.sum().round(1).to_dict())


if __name__ == "__main__":
    main()

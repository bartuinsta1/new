"""Nihai sistem (v2 + ters-oynaklık, sönen pompa ≤×1,5, fonlama %0,01/8s) için blok-bootstrap Monte Carlo:
geçmiş 60 aydan 3'er aylık bloklar çekip 10.000 yıl üretir.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/final_mc.py
"""
import numpy as np
from research import lab, limits
from research.v2 import V2
from research.smooth import evaluate
from research.funding import SL, W

USDTTRY, TARGET = 51.11, 30_000


def main(rate=0.0001, risk=0.014):
    df = limits.capped({n: fn() for n, fn in V2.items()}, 20, 12)
    df["R"] = df.R - rate * (df.j - df.i) / 8 / df.strateji.map(SL)
    m, dd = evaluate(df, W)
    v = m.values
    rng = np.random.default_rng(1)
    years = np.array([np.concatenate([v[s:s + 3] for s in rng.integers(0, len(v) - 3, 4)]) for _ in range(10_000)])
    yr = years.sum(1)
    print(f"Ay sayısı {len(v)} · ort {v.mean():+.2f}R · en büyük düşüş {dd:.1f}R")
    print(f"Yıllık R yüzdelik (5/25/50/75/95): {np.round(np.percentile(yr, [5, 25, 50, 75, 95]), 1)} · yıl zararda olasılığı %{(yr < 0).mean()*100:.0f}")
    for cap in (10_000, 25_000, 38_000, 60_000):
        u = cap * risk * USDTTRY
        hit = (years * u >= TARGET).mean()
        print(f"  {cap:>6,} $ ({cap*USDTTRY/1e6:.2f} M TL, R=%{risk*100:.1f}): yıllık ortanca {np.median(yr)*u:>10,.0f} TL · "
              f"kötü yıl (%5) {np.percentile(yr, 5)*u:>10,.0f} TL · bir ayın ≥30k TL olma olasılığı %{hit*100:.0f} · "
              f"12 ayın HEPSİ ≥30k: %{((years*u >= TARGET).all(1)).mean()*100:.1f}")


if __name__ == "__main__":
    main()

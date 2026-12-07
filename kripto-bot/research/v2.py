"""v2 portföy: long'lar (kırılım, trend, korku dibi) + BTC 30g < 0 filtreli short'lar. 5 yıl, en çok 20 açık.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/v2.py
"""
import numpy as np
import pandas as pd
from research import lab, limits

USDTTRY, TARGET_TL = 51.11, 30_000
btc = lab.C["BTCUSDT"]
bear = (btc / btc.shift(24 * 30) - 1 < 0).values


def filt(ts):
    return [t for t in ts if bear[t.i]]


V2 = {
    "kırılım LONG": lambda: lab.s_breakout(days=20, sl=0.08, trail=0.10, regime=True),
    "büyüklerde trend LONG": lambda: lab.s_trend_majors(fast=20, slow=50, sl=0.08, trail=0.10),
    "korku dibi LONG": lambda: lab.s_fear_long(th=-0.08, sl=0.06, tp=0.15, hz=72),
    "sönen pompa SHORT (filtreli)": lambda: filt(lab.s_fade_short(c7min=0.5, c24max=-0.10, sl=0.15, tp=0.3, hz=168)),
    "haftalık tersine SHORT (filtreli)": lambda: filt(lab.s_weekly("reversal", top=3, sl=0.15, hz=168)),
}


def main(max_open=20, per=12, risk=0.005):
    trades = {n: fn() for n, fn in V2.items()}
    df = limits.capped(trades, max_open, per)
    m = lab.monthly_R(df)
    m = m[m.index >= "2022-01"]
    print(f"v2 portföy · {len(df)} işlem · {len(m)} ay · en çok {max_open} açık")
    print("Strateji bazında toplam R:", df.groupby("strateji").R.sum().round(1).to_dict())
    print("Yıllık R:", m.groupby(m.index.str[:4]).sum().round(1).to_dict())
    print("Yıllık zararlı ay:", (m < 0).groupby(m.index.str[:4]).sum().to_dict())
    eq = df.sort_values("j").R.cumsum()
    dd = (eq.cummax() - eq).max()
    print(f"Aylık: ortanca {m.median():+.1f}R · ortalama {m.mean():+.1f}R · en iyi {m.max():+.1f}R · en kötü {m.min():+.1f}R · "
          f"zararlı ay {int((m < 0).sum())}/{len(m)} · en büyük düşüş {dd:.1f}R")
    q = np.percentile(m, [10, 25, 50, 75, 90])
    print("Aylık R yüzdelik (10/25/50/75/90):", np.round(q, 1))
    for cap in (10_000, 25_000, 50_000):
        u = cap * risk * USDTTRY
        print(f"  {cap:>6,} $ (%{risk*100:.1f} risk): ortalama ay {m.mean()*u:>9,.0f} TL · ortanca {m.median()*u:>9,.0f} TL · "
              f"10 aydan 1 kötü ay {q[0]*u:>9,.0f} TL · en kötü ay {m.min()*u:>9,.0f} TL · en büyük düşüş {dd*u:>10,.0f} TL")
    need = TARGET_TL / USDTTRY / (m.mean() * risk)
    print(f"ORTALAMA ayda 30.000 TL için sermaye ≈ {need:,.0f} $ ({need*USDTTRY/1e6:.1f} M TL); "
          f"12 aylık kayan toplamı eksi olan dönem oranı %{(m.rolling(12).sum() < 0).mean()*100:.0f}")
    return df, m


if __name__ == "__main__":
    main()

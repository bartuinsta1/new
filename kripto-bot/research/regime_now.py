"""Şimdiki rejime benzeyen dönemlerde (BTC 30g getirisi kovaları) strateji başına işlem sonucu. 5 yıl.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/regime_now.py
"""
import numpy as np
import pandas as pd
from research import lab, limits
from research.v2 import V2

btc = lab.C["BTCUSDT"]
r30 = (btc / btc.shift(24 * 30) - 1).values


def main():
    df = limits.capped({n: fn() for n, fn in V2.items()}, 20, 12)
    df["btc30"] = pd.cut(r30[df.i], [-1, -0.25, -0.10, 0, 0.10, 9], labels=["<−25%", "−25…−10%", "−10…0%", "0…+10%", ">+10%"])
    t = df.groupby(["strateji", "btc30"], observed=False).R.agg(["count", "mean", "sum"]).round(2)
    print(t.to_string())
    print(f"\nBTC 30g < −25 yüzde olan saat oranı: {np.nanmean(r30 < -0.25) * 100:.1f}")


if __name__ == "__main__":
    main()

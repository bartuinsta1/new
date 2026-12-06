"""Seçilen stratejileri birleştirir: aylık R dağılımı, eşzamanlı risk, Monte Carlo ve gereken sermaye.

python -m research.portfolio
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import lab

USDTTRY = 51.11
TARGET_TL = 30_000

# Eğitim döneminde (ilk %70) seçilen ayarlar — sınav dönemine bakılarak DEĞİŞTİRİLMEDİ.
CHOSEN = {
    "kırılım LONG": lambda: lab.s_breakout(days=20, sl=0.08, trail=0.10, regime=True),
    "haftalık tersine SHORT": lambda: lab.s_weekly("reversal", top=5, sl=0.15, hz=168),
    "sönen pompa SHORT": lambda: lab.s_fade_short(c7min=0.3, c24max=-0.10, sl=0.15, tp=0.5, hz=168),
    "büyüklerde trend LONG": lambda: lab.s_trend_majors(fast=20, slow=50, sl=0.08, trail=0.10),
    "korku dibi LONG": lambda: lab.s_fear_long(th=-0.08, sl=0.06, tp=0.15, hz=72),
}


def concurrency(df):
    ev = np.zeros(lab.N + 2)
    for i, j in zip(df.i, df.j):
        ev[i] += 1
        ev[j] -= 1
    return np.cumsum(ev)


def survivorship_check():
    """Kırılımı sadece dönemin başında zaten işlem gören coinlerde dene (sonradan listelenen 'kazananlar' hariç)."""
    old = [s for s in lab.C.columns if np.isfinite(lab.Ca[250, lab.COL[s]])]
    tr = [t for t in lab.s_breakout(days=20, sl=0.08, trail=0.10, regime=True) if t.sym in old]
    df = lab.run(tr)
    return len(old), lab.stats(df[df.i < lab.SPLIT]), lab.stats(df[df.i >= lab.SPLIT])


def windows(df, n=6):
    edges = np.linspace(200, lab.N, n + 1).astype(int)
    return [round(df[(df.i >= a) & (df.i < b)].R.sum(), 1) for a, b in zip(edges[:-1], edges[1:])]


def main():
    print(f"Hedef: ayda {TARGET_TL:,} TL ≈ {TARGET_TL / USDTTRY:,.0f} $ (1 USDT = {USDTTRY} TL)\n")
    dfs, monthly = {}, {}
    for name, fn in CHOSEN.items():
        df = lab.run(fn())
        dfs[name] = df
        m = lab.monthly_R(df)
        monthly[name] = m
        print(f"{name:24s} {len(df):4d} işlem · ort {df.R.mean():+.3f}R · 6 dönem toplam R: {windows(df)} · "
              f"en çok aynı anda açık: {int(concurrency(df).max())}")
    M = pd.DataFrame(monthly).fillna(0)
    print("\nAylık toplam R (her işlem 1R riskle):")
    M["TOPLAM"] = M.sum(axis=1)
    print(M.round(1).to_string())
    print("\nStratejiler arası aylık korelasyon:")
    print(M.drop(columns="TOPLAM").corr().round(2).to_string())

    allt = pd.concat(dfs.values())
    conc = concurrency(allt)
    tot = M["TOPLAM"]
    test_months = M.index >= lab.TS[lab.SPLIT].strftime("%Y-%m")
    print(f"\nPortföy: {len(allt)} işlem, ayda ~{len(allt) / len(M):.0f} · en çok aynı anda açık: {int(conc.max())} (ort {conc[200:].mean():.1f})")
    for lbl, s in (("Tüm dönem", tot), ("Sınav dönemi", tot[test_months])):
        print(f"{lbl:13s}: ay sayısı {len(s)}, ortanca {s.median():+.1f}R, ortalama {s.mean():+.1f}R, "
              f"en kötü {s.min():+.1f}R, zararlı ay {int((s < 0).sum())}/{len(s)}")

    # Monte Carlo: işlemleri rastgele karıştırıp yeniden örnekleyerek 10.000 "ay" üret
    rng = np.random.default_rng(0)
    R = allt.R.values
    per_month = len(allt) / len(M)
    sims = np.array([rng.choice(R, rng.poisson(per_month)).sum() for _ in range(10_000)])
    q = np.percentile(sims, [1, 5, 10, 25, 50, 75, 90])
    print("\nMonte Carlo aylık R yüzdelikleri (1/5/10/25/50/75/90):", np.round(q, 1), f"· zararlı ay olasılığı %{(sims < 0).mean() * 100:.0f}")

    # Drawdown (R cinsinden, işlem sırasıyla)
    eq = allt.sort_values("j").R.cumsum()
    dd = (eq.cummax() - eq).max()
    print(f"Geçmişteki en büyük düşüş (tepe→dip): {dd:.1f}R")

    print("\nSermaye senaryoları (işlem başı risk = sermayenin %0,5'i; aynı anda açık en kötü durumda risk ≈ "
          f"%{0.5 * conc.max():.0f}):")
    for cap in (5_000, 10_000, 25_000, 50_000, 100_000):
        r_usd = cap * 0.005
        med, p10, p5 = q[4] * r_usd, q[2] * r_usd, q[1] * r_usd
        print(f"  {cap:>7,} $ ({cap * USDTTRY / 1e6:.2f} M TL): ortanca ay {med * USDTTRY:>9,.0f} TL · kötü ay (%10) {p10 * USDTTRY:>9,.0f} TL · "
              f"çok kötü ay (%5) {p5 * USDTTRY:>9,.0f} TL · en büyük düşüş ≈ {dd * r_usd * USDTTRY:,.0f} TL")
    need = TARGET_TL / USDTTRY / (q[4] * 0.005)
    print(f"\nOrtanca ayda 30.000 TL için gereken sermaye ≈ {need:,.0f} $ ({need * USDTTRY / 1e6:.1f} M TL)")
    if q[2] <= 0:
        print("Kötü ayların %10'unda sonuç sıfırın altında → 'her koşulda en az 30.000 TL' hiçbir sermayeyle garanti edilemez.")

    print("\nHayatta kalma yanlılığı kontrolü (kırılım, sadece başta var olan coinler):", survivorship_check())
    return M, allt


if __name__ == "__main__":
    main()

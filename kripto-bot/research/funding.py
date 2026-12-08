"""Plan 4 eki: fonlama (funding) maliyeti stres testi. Binance vadeli API'si bu ortamda engelli,
bu yüzden gerçek oran yerine her pozisyona 8 saatte bir sabit oran maliyet yazılır (en kötü durum:
her iki yön de öder). Maliyet R cinsinden = oran × (saat/8) / stop_mesafesi.

LAB_DATA=state/k1h_1825 PYTHONPATH=. python research/funding.py
"""
from research import lab, limits
from research.v2 import V2
from research.smooth import evaluate, stats

SL = {"kırılım LONG": 0.08, "büyüklerde trend LONG": 0.08, "korku dibi LONG": 0.06,
      "sönen pompa SHORT (filtreli)": 0.15, "haftalık tersine SHORT (filtreli)": 0.15}
W = {"kırılım LONG": 0.15, "büyüklerde trend LONG": 0.87, "korku dibi LONG": 0.66,
     "sönen pompa SHORT (filtreli)": 1.5, "haftalık tersine SHORT (filtreli)": 0.60}   # 2,72 → 1,5 sınırlı


def main():
    base = limits.capped({n: fn() for n, fn in V2.items()}, 20, 12)
    print(f"Ortalama tutma süresi (saat): {base.assign(h=base.j - base.i).groupby('strateji').h.mean().round(0).to_dict()}")
    for rate in (0.0, 0.0001, 0.0003, 0.0005):
        df = base.copy()
        df["R"] = df.R - rate * (df.j - df.i) / 8 / df.strateji.map(SL)
        m, dd = evaluate(df, W)
        print(f"fonlama %{rate*100:.2f}/8s → {stats(m, dd)}")


if __name__ == "__main__":
    main()

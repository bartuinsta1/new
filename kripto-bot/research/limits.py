"""Plan madde 3-4: aynı anda açık pozisyon limiti ve maliyet duyarlılığı.

python -m research.limits
"""
from __future__ import annotations

import numpy as np
import pandas as pd

from . import lab, portfolio


def capped(trades_by_strat, max_open, max_per_strat):
    """Zaman sırasıyla işlemleri açar; limit doluysa yeni sinyali atlar."""
    allt = sorted(((t, n) for n, ts in trades_by_strat.items() for t in ts), key=lambda x: x[0].i)
    open_: list[tuple[int, str, str]] = []     # (çıkış_j, sembol, strateji)
    busy: dict[str, int] = {}
    out = []
    for t, name in allt:
        open_ = [o for o in open_ if o[0] > t.i]
        if busy.get(t.sym, -1) > t.i or t.i >= lab.N - 2:
            continue
        if len(open_) >= max_open or sum(o[2] == name for o in open_) >= max_per_strat:
            continue
        r = lab.simulate(t)
        if r is None:
            continue
        R, j, why = r
        busy[t.sym] = j + 24
        open_.append((j, t.sym, name))
        out.append((t.i, j, t.sym, name, R))
    return pd.DataFrame(out, columns=["i", "j", "sym", "strateji", "R"])


def summarize(df, label):
    m = lab.monthly_R(df)
    test = m[m.index >= lab.TS[lab.SPLIT].strftime("%Y-%m")]
    eq = df.sort_values("j").R.cumsum()
    dd = (eq.cummax() - eq).max()
    print(f"{label:34s} işlem {len(df):4d} · ort {df.R.mean():+.3f}R · ortanca ay {m.median():+5.1f}R · en kötü ay {m.min():+6.1f}R · "
          f"zararlı ay {int((m < 0).sum())}/{len(m)} · sınav ortanca {test.median():+5.1f}R · en büyük düşüş {dd:5.1f}R")


def main():
    base_cost = lab.COST
    for cost in (0.002, 0.003, 0.004):
        lab.COST = cost
        trades = {n: fn() for n, fn in portfolio.CHOSEN.items()}
        print(f"\n## Maliyet %{cost * 100:.1f} gidiş-dönüş")
        summarize(capped(trades, 999, 999), "limitsiz")
        for mo, ms in ((20, 8), (12, 5), (8, 3)):
            summarize(capped(trades, mo, ms), f"en çok {mo} açık, strateji başı {ms}")
    lab.COST = base_cost


if __name__ == "__main__":
    main()

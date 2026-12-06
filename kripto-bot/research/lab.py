"""Strateji laboratuvarı: farklı kural ailelerini aynı veride, aynı maliyetlerle test eder.

Veri: state/k1h_730/*.csv (Binance spot, 1 saatlik; scripts/elle_simulasyon.py ile DAYS=730 çekilir).
Her işlemin sonucu "R" cinsinden ölçülür: 1R = stop'a kadar olan kayıp. Böylece sermaye ve
kaldıraçtan bağımsız karşılaştırılır; aylık kazanç = işlem başı risk ($) × aylık toplam R.

Çalıştır:  python -m research.lab            (kripto-bot klasöründen)
"""
from __future__ import annotations

import itertools
import os
from dataclasses import dataclass

import numpy as np
import pandas as pd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
DATA = os.environ.get("LAB_DATA") or os.path.join(ROOT, "state", "k1h_730")
COST = 0.002          # gidiş-dönüş komisyon + kayma (notional'ın %0,2'si)
TRAIN_FRAC = 0.7
EXCLUDE = {"BTCDOMUSDT"}


def load():
    frames = {}
    for f in sorted(os.listdir(DATA)):
        if not f.endswith(".csv") or f[:-4] in EXCLUDE:
            continue
        frames[f[:-4]] = pd.read_csv(os.path.join(DATA, f), index_col=0)
    idx = pd.Index(sorted(set().union(*[d.index for d in frames.values()])))
    panel = {k: pd.DataFrame({s: d[k] for s, d in frames.items()}).reindex(idx) for k in ("o", "h", "l", "c", "qv")}
    return idx, panel


IDX, P = load()
C, H, L, QV = P["c"], P["h"], P["l"], P["qv"]
N = len(IDX)
SPLIT = int(N * TRAIN_FRAC)
TS = pd.to_datetime(IDX, unit="ms", utc=True)
CH = {n: C / C.shift(n) - 1 for n in (4, 24, 72, 168)}
VOL24 = QV.rolling(24, min_periods=20).sum()
Ca, Ha, La = C.values, H.values, L.values
COL = {s: k for k, s in enumerate(C.columns)}
MAJORS = [s for s in ("BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT") if s in COL]


@dataclass
class Trade:
    i: int
    sym: str
    side: int          # +1 long, -1 short
    sl: float
    tp: float | None
    hz: int
    trail: float | None = None   # zirveden geri çekilme oranı (kârdayken)


def simulate(t: Trade):
    """(R, çıkış_indeksi, neden). Aynı mumda stop ve hedef varsa stop sayılır (kötümser)."""
    k = COL[t.sym]
    e = Ca[t.i, k]
    if not np.isfinite(e) or e <= 0:
        return None
    s = t.side
    stop = e * (1 - s * t.sl)
    tgt = e * (1 + s * t.tp) if t.tp else None
    best = e
    j_end = min(t.i + t.hz, N - 1)
    x, why, j = None, "süre", t.i
    for j in range(t.i + 1, j_end + 1):
        h, l = Ha[j, k], La[j, k]
        if not np.isfinite(h):
            continue
        adverse, favor = (l, h) if s > 0 else (h, l)
        if (adverse - stop) * s <= 0:
            x, why = stop, "stop"
            break
        if tgt is not None and (favor - tgt) * s >= 0:
            x, why = tgt, "hedef"
            break
        if t.trail:
            best = max(best, favor) if s > 0 else min(best, favor)
            tr = best * (1 - s * t.trail)
            if (tr - e) * s > 0 and (tr - stop) * s > 0:
                stop = tr            # iz süren stop sadece kârdayken ve stoptan iyiyse
    if x is None:
        x = Ca[j, k]
        if not np.isfinite(x):
            return None
    ret = (x / e - 1) * s - COST
    return ret / t.sl, j, why


def run(trades, cooldown=24):
    """Aynı coinde çakışan işlemleri atlar. DataFrame: i, j, sym, side, R, why."""
    busy: dict[str, int] = {}
    out = []
    for t in sorted(trades, key=lambda t: t.i):
        if busy.get(t.sym, -1) > t.i or t.i >= N - 2:
            continue
        r = simulate(t)
        if r is None:
            continue
        R, j, why = r
        busy[t.sym] = j + cooldown
        out.append((t.i, j, t.sym, t.side, R, why))
    return pd.DataFrame(out, columns=["i", "j", "sym", "side", "R", "why"])


# ---------------------------------------------------------------- stratejiler
def liquid(i, min_vol=5e6):
    v = VOL24.values[i]
    return np.isfinite(v) & (v > min_vol)


def s_fade_short(c7min=0.5, c24max=-0.10, sl=0.25, tp=0.30, hz=72):
    """Sönen pompa: 7g çok yükselmiş, son 24s sert düşüyor → short."""
    m = (CH[168] > c7min) & (CH[24] < c24max) & (VOL24 > 5e6)
    ii, kk = np.nonzero(m.values)
    return [Trade(i, C.columns[k], -1, sl, tp, hz) for i, k in zip(ii, kk) if i > 200 and C.columns[k] != "BTCUSDT"]


def s_fear_long(th=-0.08, sl=0.06, tp=0.15, hz=72, coins=("BTCUSDT", "ETHUSDT", "SOLUSDT")):
    """BTC 24s sert düştü → büyükleri al (günde en fazla bir kez)."""
    b = CH[24]["BTCUSDT"].values
    out, last = [], -999
    for i in range(200, N - 2):
        if b[i] < th and i - last >= 24:
            last = i
            out += [Trade(i, s, 1, sl, tp, hz) for s in coins if s in COL]
    return out


def s_dump_bounce(drop=-0.15, btc_ok=-0.02, sl=0.10, tp=0.12, hz=48):
    """Piyasa sakinken tek bir coin sert düştü → tepki alımı."""
    b = CH[24]["BTCUSDT"]
    m = (CH[24] < drop).values & (b.values > btc_ok)[:, None] & (VOL24 > 5e6).values
    ii, kk = np.nonzero(m)
    return [Trade(i, C.columns[k], 1, sl, tp, hz) for i, k in zip(ii, kk) if i > 200]


def s_pump_short(rise=0.30, sl=0.20, tp=0.20, hz=48):
    """Piyasa sakinken tek bir coin 24s'te çok yükseldi → geri çekilme short'u."""
    b = CH[24]["BTCUSDT"]
    m = (CH[24] > rise).values & (b.values.__abs__() < 0.03)[:, None] & (VOL24 > 5e6).values
    ii, kk = np.nonzero(m)
    return [Trade(i, C.columns[k], -1, sl, tp, hz) for i, k in zip(ii, kk) if i > 200 and C.columns[k] != "BTCUSDT"]


def s_breakout(days=20, sl=0.10, trail=0.15, hz=24 * 30, regime=True):
    """N günlük zirve kırılımı + hacim artışı → long, iz süren stop. regime: BTC 50g ortalamanın üstünde."""
    n = days * 24
    hi = H.rolling(n, min_periods=n).max().shift(1)
    vavg = QV.rolling(24 * 7, min_periods=24 * 5).mean()
    m = (C > hi) & (QV.rolling(24).mean() > 1.5 * vavg) & (VOL24 > 5e6)
    if regime:
        btc = C["BTCUSDT"]
        m = m & (btc > btc.rolling(24 * 50, min_periods=24 * 40).mean()).values[:, None]
    ii, kk = np.nonzero(m.values)
    return [Trade(i, C.columns[k], 1, sl, None, hz, trail) for i, k in zip(ii, kk) if i > 200]


def s_trend_majors(fast=20, slow=50, sl=0.12, trail=0.15, hz=24 * 60):
    """Büyük coinlerde günlük ortalama kesişimi: hızlı yavaşı yukarı keserse long."""
    out = []
    for s in MAJORS:
        c = C[s]
        f, w = c.rolling(fast * 24).mean(), c.rolling(slow * 24).mean()
        up = (f > w) & (f.shift(1) <= w.shift(1))
        out += [Trade(i, s, 1, sl, None, hz, trail) for i in np.nonzero(up.values)[0] if i > 200]
    return out


def s_weekly(kind="reversal", top=3, sl=0.15, hz=24 * 7):
    """Her pazartesi: 7g en çok yükselen 3 coin → reversal: short, momentum: long."""
    out = []
    for i in range(24 * 8, N - 2):
        if TS[i].weekday() != 0 or TS[i].hour != 0:
            continue
        ok = liquid(i, 1e7)
        ch = CH[168].values[i]
        cand = [(ch[k], C.columns[k]) for k in range(len(ch)) if ok[k] and np.isfinite(ch[k]) and C.columns[k] != "BTCUSDT"]
        cand.sort(reverse=True)
        side = -1 if kind == "reversal" else 1
        out += [Trade(i, s, side, sl, None, hz) for _, s in cand[:top]]
    return out


FAMILIES = {
    "sönen pompa SHORT": (s_fade_short, dict(c7min=[0.3, 0.5, 1.0], c24max=[-0.10, -0.20], sl=[0.15, 0.25], tp=[0.2, 0.3, 0.5], hz=[24, 72, 168])),
    "korku dibi LONG": (s_fear_long, dict(th=[-0.06, -0.08], sl=[0.06, 0.10], tp=[0.08, 0.15], hz=[24, 72, 168])),
    "tek coin çöküş tepkisi LONG": (s_dump_bounce, dict(drop=[-0.12, -0.20], btc_ok=[-0.02, 0.0], sl=[0.08, 0.15], tp=[0.08, 0.15], hz=[12, 48])),
    "tek coin pompa SHORT": (s_pump_short, dict(rise=[0.25, 0.40], sl=[0.15, 0.30], tp=[0.15, 0.25], hz=[24, 72])),
    "kırılım LONG (iz süren)": (s_breakout, dict(days=[20, 40], sl=[0.08, 0.15], trail=[0.10, 0.20], regime=[True, False])),
    "büyüklerde trend LONG": (s_trend_majors, dict(fast=[10, 20], slow=[50, 100], sl=[0.08, 0.15], trail=[0.10, 0.20])),
    "haftalık tersine SHORT": (lambda **k: s_weekly("reversal", **k), dict(top=[3, 5], sl=[0.15, 0.30], hz=[72, 168])),
    "haftalık momentum LONG": (lambda **k: s_weekly("momentum", **k), dict(top=[3, 5], sl=[0.15, 0.30], hz=[72, 168])),
}


# ---------------------------------------------------------------- değerlendirme
def month_of(j):
    return TS[np.clip(j, 0, N - 1)].strftime("%Y-%m")


def stats(df):
    if df.empty:
        return dict(n=0, aylık_n=0, kazanma=0, ort_R=0, top_R=0)
    months = max((df.i.max() - df.i.min()) / (24 * 30), 1)
    return dict(n=len(df), aylık_n=round(len(df) / months, 1), kazanma=round((df.R > 0).mean() * 100),
                ort_R=round(df.R.mean(), 3), top_R=round(df.R.sum(), 1))


def monthly_R(df):
    if df.empty:
        return pd.Series(dtype=float)
    m = df.assign(ay=month_of(df.j.values)).groupby("ay").R.sum()
    allm = pd.Index(sorted(set(TS[200:].strftime("%Y-%m"))))
    return m.reindex(allm, fill_value=0.0)


def search(name, fn, space, min_train=15):
    rows = []
    for vals in itertools.product(*space.values()):
        params = dict(zip(space, vals))
        df = run(fn(**params))
        tr, te = df[df.i < SPLIT], df[df.i >= SPLIT]
        a, b = stats(tr), stats(te)
        rows.append(params | {f"E_{k}": v for k, v in a.items()} | {f"S_{k}": v for k, v in b.items()})
    r = pd.DataFrame(rows)
    r = r[r.E_n >= min_train].sort_values("E_ort_R", ascending=False)
    good = r[r.E_ort_R > 0]
    robust = f"{((good.S_ort_R > 0)).sum()}/{len(good)}"
    return r, robust


def main():
    print(f"Veri: {len(C.columns)} coin, {TS[0]:%Y-%m-%d} → {TS[-1]:%Y-%m-%d}; eğitim → {TS[SPLIT]:%Y-%m-%d}; maliyet %{COST*100:.1f}")
    best = {}
    for name, (fn, space) in FAMILIES.items():
        r, robust = search(name, fn, space)
        print(f"\n### {name} · eğitimde kârlı ayarların sınavda da kârlı olanı: {robust}")
        cols = [c for c in r.columns if not c.startswith(("E_top", "S_top"))]
        print(r[cols].head(5).to_string(index=False))
        if len(r):
            best[name] = r.iloc[0]
    return best


if __name__ == "__main__":
    main()

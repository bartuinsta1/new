"""İki kuralın 2 yıllık testi.  Çalıştır: DAYS=730 PYTHONPATH=scripts python scripts/kural_testi.py"""
import itertools, numpy as np, pandas as pd
import elle_simulasyon as sim
idx, C, H, L = sim.idx, sim.C, sim.H, sim.L
ch24, ch7, vol = sim.ch24, sim.ch7d, sim.vol24
N = len(idx); split = int(N * 0.7)
FEE = 0.0005
def trade(s, i, side, sl, tp, hz):
    e = C[s].iat[i]; h_ = H[s].values; l_ = L[s].values; c_ = C[s].values
    slp = e*(1-sl) if side=="L" else e*(1+sl); tpp = e*(1+tp) if side=="L" else e*(1-tp)
    x = None; j = i
    for j in range(i+1, min(i+1+hz, N)):
        if not np.isfinite(h_[j]): continue
        if side=="L":
            if l_[j] <= slp: x=slp; break
            if h_[j] >= tpp: x=tpp; break
        else:
            if h_[j] >= slp: x=slp; break
            if l_[j] <= tpp: x=tpp; break
    if x is None:
        x = c_[j]
        if not np.isfinite(x): return None, j
    r = (x/e-1)*(1 if side=="L" else -1)
    return max(20*r - 20*FEE*2, -10), j

def signals_short(c7min, c24max):
    ok = (vol > 5e6) & (ch7 > c7min) & (ch24 < c24max)
    return ok
def run_short(c7min, c24max, sl, tp, hz):
    ok = signals_short(c7min, c24max).values; out=[]
    cols = list(C.columns)
    for k, s in enumerate(cols):
        if s in ("BTCUSDT",): continue
        free = 200
        for i in np.nonzero(ok[:, k])[0]:
            if i < free or i >= N-2: continue
            p, j = trade(s, i, "S", sl, tp, hz)
            if p is None: continue
            out.append((i, s, p)); free = j + 24
    return pd.DataFrame(out, columns=["i","s","pnl"])
def run_fear(th, sl, tp, hz, coins=("BTCUSDT","ETHUSDT","SOLUSDT")):
    b = ch24["BTCUSDT"].values; out=[]; free=200
    for i in range(200, N-2):
        if i < free or not (b[i] < th): continue
        last = i
        for s in coins:
            if s not in C or not np.isfinite(C[s].iat[i]): continue
            p, j = trade(s, i, "L", sl, tp, hz)
            if p is not None: out.append((i, s, p)); last = max(last, j)
        free = max(last, i + 24)
    return pd.DataFrame(out, columns=["i","s","pnl"])
def stats(df):
    if df.empty: return dict(n=0, win=0, tot=0, avg=0)
    return dict(n=len(df), win=round((df.pnl>0).mean()*100), tot=round(df.pnl.sum(),1), avg=round(df.pnl.mean(),3))
def grid(name, fn, space):
    rows=[]
    for params in itertools.product(*space.values()):
        df = fn(*params)
        tr, te = df[df.i < split], df[df.i >= split]
        rows.append(dict(zip(space, params)) | {f"eğitim_{k}": v for k, v in stats(tr).items()} | {f"sınav_{k}": v for k, v in stats(te).items()})
    r = pd.DataFrame(rows)
    r = r[r["eğitim_n"] >= 20].sort_values("eğitim_avg", ascending=False)
    print(f"\n### {name}: {len(rows)} ayar · eğitim {pd.to_datetime(idx[200],unit='ms'):%Y-%m-%d}→{pd.to_datetime(idx[split],unit='ms'):%Y-%m-%d}, sınav →{pd.to_datetime(idx[-1],unit='ms'):%Y-%m-%d}")
    print(r.head(8).to_string(index=False))
    print("Eğitimde kârlı ayarların sınavda da kârlı olma oranı:",
          f"{((r['eğitim_tot']>0)&(r['sınav_tot']>0)).sum()}/{(r['eğitim_tot']>0).sum()}")
    return r
print(f"{len(C.columns)} coin")
grid("KURAL 1 — sönen pompa SHORT", run_short, dict(c7min=[0.3,0.5,1.0], c24max=[-0.10,-0.20], sl=[0.13,0.25], tp=[0.17,0.30], hz=[4,24,72]))
grid("KURAL 2 — aşırı korku LONG (BTC/ETH/SOL)", run_fear, dict(th=[-0.06,-0.08,-0.10], sl=[0.06,0.10], tp=[0.08,0.15], hz=[4,24,72]))

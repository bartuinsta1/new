import json, os, ssl, time, random, urllib.request, sys
import numpy as np, pandas as pd
ctx = ssl.create_default_context(cafile=os.environ.get("REQUESTS_CA_BUNDLE", "/root/.ccr/ca-bundle.crt"))
API = "https://data-api.binance.vision/api/v3"
def get(u):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(u, context=ctx, timeout=20))
        except Exception as e: time.sleep(1 + i)
    raise RuntimeError(u)
DAYS = int(os.environ.get("DAYS", 150))
CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "state", f"k1h_{DAYS}"); os.makedirs(CACHE, exist_ok=True)
STABLE = {"USDC","FDUSD","TUSD","DAI","USDP","EUR","WBTC","USD1","RLUSD","U","USDE","PYUSD","BFUSD","XUSD","EURI","XAUT","PAXG","RWUSD","WBETH","BNSOL"}
tk = [x for x in get(f"{API}/ticker/24hr") if x["symbol"].endswith("USDT")]
def okname(b): return b.isascii() and b.isalnum() and b not in STABLE and not any(q in b for q in ("UP","DOWN","BULL","BEAR")) and (not b.endswith("B") or b in ("BNB","ORDB"))
tk = [x for x in tk if okname(x["symbol"][:-4]) and float(x["quoteVolume"]) > 0]
tk.sort(key=lambda x: -float(x["quoteVolume"]))
syms = [x["symbol"] for x in tk[:70]]
if "BTCUSDT" not in syms: syms.append("BTCUSDT")
end = int(time.time() // 3600 * 3600 * 1000); start = end - DAYS * 86400_000
data = {}
for s in syms:
    f = f"{CACHE}/{s}.csv"
    if os.path.exists(f): data[s] = pd.read_csv(f, index_col=0); continue
    rows, t = [], start
    while t < end:
        try: k = get(f"{API}/klines?symbol={s}&interval=1h&startTime={t}&limit=1000")
        except RuntimeError: break
        if not k: break
        rows += k; t = k[-1][0] + 3600_000
        if len(k) < 1000: break
    if len(rows) < 24 * 10: continue
    df = pd.DataFrame([[r[0], float(r[1]), float(r[2]), float(r[3]), float(r[4]), float(r[7])] for r in rows],
                      columns=["ts","o","h","l","c","qv"]).set_index("ts")
    df.to_csv(f); data[s] = df
idx = pd.Index(sorted(set().union(*[d.index for d in data.values()])))
C = pd.DataFrame({s: d["c"] for s, d in data.items()}).reindex(idx)
H = pd.DataFrame({s: d["h"] for s, d in data.items()}).reindex(idx)
L = pd.DataFrame({s: d["l"] for s, d in data.items()}).reindex(idx)
QV = pd.DataFrame({s: d["qv"] for s, d in data.items()}).reindex(idx)
ch24 = C / C.shift(24) - 1; ch7d = C / C.shift(168) - 1; vol24 = QV.rolling(24).sum()
print(f"{len(data)} coin, {len(idx)} saatlik mum, {pd.to_datetime(idx[0],unit='ms'):%Y-%m-%d} → {pd.to_datetime(idx[-1],unit='ms'):%Y-%m-%d}", file=sys.stderr)

LONG_SL, LONG_TP, SHORT_SL, SHORT_TP, LEV, MARGIN, FEE = 0.08, 0.15, 0.13, 0.17, 2, 10, 0.0005
def trade(s, i, side, horizon):
    e = C[s].iloc[i]
    if not np.isfinite(e): return None
    sl = e * (1 - LONG_SL) if side == "L" else e * (1 + SHORT_SL)
    tp = e * (1 + LONG_TP) if side == "L" else e * (1 - SHORT_TP)
    x, why = None, "süre"
    for j in range(i + 1, min(i + 1 + horizon, len(idx))):
        h, l = H[s].iloc[j], L[s].iloc[j]
        if not np.isfinite(h): continue
        if side == "L":
            if l <= sl: x, why = sl, "stop"; break
            if h >= tp: x, why = tp, "hedef"; break
        else:
            if h >= sl: x, why = sl, "stop"; break
            if l <= tp: x, why = tp, "hedef"; break
    if x is None:
        j = min(i + horizon, len(idx) - 1); x = C[s].iloc[j]
        if not np.isfinite(x): return None
    r = (x / e - 1) * (1 if side == "L" else -1)
    pnl = MARGIN * LEV * r - MARGIN * LEV * FEE * 2
    return dict(t=idx[i], sym=s, side=side, entry=e, exit=x, why=why, pnl=max(pnl, -MARGIN))

def picks(i):
    """Bizim elle yöntem: korku dibinde büyükler; yoksa günün en çok yükselen 4'ü long + sönen pompa short."""
    v = vol24.iloc[i]; c24 = ch24.iloc[i]; c7 = ch7d.iloc[i]
    ok = (v > 5e6) & c24.notna()
    out = []
    if ch24["BTCUSDT"].iloc[i] < -0.08:
        out = [(s, "L") for s in ("BTCUSDT", "ETHUSDT", "SOLUSDT") if s in C]
    top = c24[ok & (c24 > 0)].sort_values(ascending=False)
    out += [(s, "L") for s in top.index if (s, "L") not in out][: 5 - len(out) - 1]
    fade = c7[ok & (c24 < -0.10) & (c7 > 0.30)].sort_values(ascending=False)
    if len(fade): out.append((fade.index[0], "S"))
    return out

def run(n_times, horizon, seed=1, random_baseline=False):
    rnd = random.Random(seed)
    cand = list(range(200, len(idx) - horizon - 1))
    times = sorted(rnd.sample(cand, n_times))
    res = []
    for i in times:
        ps = picks(i)
        if random_baseline:
            pool = [s for s in C.columns if np.isfinite(C[s].iloc[i]) and vol24[s].iloc[i] > 5e6]
            ps = [(s, side) for (s, side) in zip(rnd.sample(pool, len(ps)), [p[1] for p in ps])]
        for s, side in ps:
            t = trade(s, i, side, horizon)
            if t: res.append(t)
    return pd.DataFrame(res)

def report(df, title):
    w = (df.pnl > 0).mean() * 100; gw, gl = df.pnl[df.pnl > 0].sum(), -df.pnl[df.pnl < 0].sum()
    print(f"\n## {title}\n{len(df)} işlem · kazanma %{w:.0f} · toplam {df.pnl.sum():+.2f} $ · işlem başı {df.pnl.mean():+.3f} $ · kâr faktörü {gw/gl if gl else float('inf'):.2f}")
    for side, g in df.groupby("side"):
        print(f"  {'long ' if side=='L' else 'short'}: {len(g)} işlem, kazanma %{(g.pnl>0).mean()*100:.0f}, toplam {g.pnl.sum():+.2f} $, ort {g.pnl.mean():+.3f} $  | " +
              ", ".join(f"{k} {v}" for k, v in g.why.value_counts().items()))
    return df

if __name__ == "__main__":
    out = {}
    main = report(run(30, 4), "ANA TEST: 30 rastgele an × 5 işlem, 4 saat sonra kontrol")
    report(run(30, 4, random_baseline=True), "KARŞILAŞTIRMA: aynı anlar, coinler rastgele seçilse")
    for seed in (2, 3, 4, 5):
        d = run(30, 4, seed=seed); print(f"  tekrar (tohum {seed}): {len(d)} işlem, toplam {d.pnl.sum():+.2f} $, kazanma %{(d.pnl>0).mean()*100:.0f}")
    big = report(run(600, 4, seed=7), "BÜYÜK TEST: 600 rastgele an (~3000 işlem), 4 saat")
    report(run(600, 4, seed=7, random_baseline=True), "BÜYÜK KARŞILAŞTIRMA: rastgele coin")
    report(run(600, 24, seed=7), "BÜYÜK TEST, 24 saat tutulsa")
    main["zaman"] = pd.to_datetime(main.t, unit="ms").dt.strftime("%m-%d %H:%M")
    main[["zaman","sym","side","entry","exit","why","pnl"]].to_csv(os.path.join(CACHE, "sim_150.csv"), index=False)
    print("\nEn iyi 5 / en kötü 5:")
    print(main.sort_values("pnl").iloc[[0,1,2,3,4,-5,-4,-3,-2,-1]][["zaman","sym","side","why","pnl"]].to_string(index=False))

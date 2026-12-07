"""Canlı (ileriye dönük) sanal test: güncel veriyi çeker, 5 stratejinin sinyallerini bulur,
sanal defteri (state/paper_ledger.csv) günceller.

python -m research.live            # tara + defteri güncelle + özet yaz
python -m research.live --report   # sadece özet

Defterdeki her işlem 1R risklidir; $ karşılığı = R × işlem başı risk (varsayılan 10 $ × 2x
pozisyonlarda stop mesafesine göre hesaplanır, bkz. usd_per_R).
"""
from __future__ import annotations

import json
import os
import ssl
import sys
import time
import urllib.request

import pandas as pd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
LIVE = os.path.join(ROOT, "state", "live_k1h")
LEDGER = os.path.join(ROOT, "research", "paper_ledger.csv")   # repoda tutulur, konteyner silinse de kalır
API = "https://data-api.binance.vision/api/v3"
DAYS = 60
_ctx = ssl.create_default_context(cafile=os.environ.get("REQUESTS_CA_BUNDLE") or None)


def _get(url):
    for k in range(4):
        try:
            return json.load(urllib.request.urlopen(url, context=_ctx, timeout=20))
        except Exception:
            time.sleep(1 + k)
    raise RuntimeError(url)


def refresh():
    """Araştırma evrenindeki coinlerin son 60 günlük kapanmış saatlik mumlarını indirir."""
    os.makedirs(LIVE, exist_ok=True)
    # evren: şu an Binance'te 24s hacmi 5 M $ üstü USDT çiftleri (stablecoin/kaldıraçlı/hisse token'ı hariç) + BTC
    stable = {"USDC", "FDUSD", "TUSD", "DAI", "USDP", "EUR", "WBTC", "USD1", "RLUSD", "U", "USDE", "PYUSD", "BFUSD",
              "XUSD", "EURI", "XAUT", "PAXG", "RWUSD", "WBETH", "BNSOL"}
    def ok(b):
        return (b.isascii() and b.isalnum() and b not in stable and not any(q in b for q in ("UP", "DOWN", "BULL", "BEAR"))
                and not (b.endswith("B") and (len(b) >= 4 or b == "MUB") and b != "BNB"))   # NVDAB, SOXLB… hisse token'ları
    tk = [x for x in _get(f"{API}/ticker/24hr") if x["symbol"].endswith("USDT") and ok(x["symbol"][:-4])
          and float(x["quoteVolume"]) > 5e6]
    held = set()
    if os.path.exists(LEDGER):
        led = pd.read_csv(LEDGER)
        held = set(led.loc[led.durum == "açık", "sym"])          # açık pozisyonu olan coin hacmi düşse de izlenir
    universe = sorted({x["symbol"] for x in tk} | {"BTCUSDT", "ETHUSDT", "SOLUSDT", "BNBUSDT", "XRPUSDT"} | held)
    for f in os.listdir(LIVE):
        if f[:-4] not in universe:
            os.remove(os.path.join(LIVE, f))
    now = int(time.time() // 3600 * 3600 * 1000)          # içinde bulunulan (kapanmamış) saat hariç
    start = now - DAYS * 86400_000
    for s in universe:
        rows, t = [], start
        while t < now:
            try:
                k = _get(f"{API}/klines?symbol={s}&interval=1h&startTime={t}&endTime={now - 1}&limit=1000")
            except RuntimeError:
                break
            if not k:
                break
            rows += k
            t = k[-1][0] + 3600_000
            if len(k) < 1000:
                break
        if rows:
            df = pd.DataFrame([[r[0], float(r[1]), float(r[2]), float(r[3]), float(r[4]), float(r[7])] for r in rows],
                              columns=["ts", "o", "h", "l", "c", "qv"]).set_index("ts")
            df.to_csv(os.path.join(LIVE, f"{s}.csv"))


def _lab():
    os.environ["LAB_DATA"] = LIVE
    from . import lab, portfolio
    return lab, portfolio


def scan_and_update(lookback_hours=6):
    lab, pf = _lab()
    led = pd.read_csv(LEDGER) if os.path.exists(LEDGER) else pd.DataFrame(
        columns=["strateji", "sym", "yön", "giriş_ts", "giriş", "sl", "tp", "hz", "trail", "durum", "R", "çıkış_ts", "neden"])
    ts_now = lab.TS[-1]
    known = set(zip(led.strateji, led.sym, led.giriş_ts))
    new = []
    for name, fn in pf.CHOSEN.items():
        for t in fn():
            if t.i < lab.N - lookback_hours:
                continue
            key = (name, t.sym, int(lab.IDX[lab.N - 1]))
            open_same = ((led.sym == t.sym) & (led.durum == "açık")).any() if len(led) else False
            if key in known or open_same or any(n["sym"] == t.sym for n in new):
                continue
            # sinyal birkaç saat önce oluştuysa bile giriş ŞİMDİKİ fiyattan (son kapanmış mum): geçmiş fiyattan girmek hile olur
            e = lab.N - 1
            if not (lab.Ca[e, lab.COL[t.sym]] > 0):
                continue
            new.append(dict(strateji=name, sym=t.sym, yön="long" if t.side > 0 else "short", giriş_ts=int(lab.IDX[e]),
                            giriş=float(lab.Ca[e, lab.COL[t.sym]]), sl=t.sl, tp=t.tp, hz=t.hz, trail=t.trail,
                            durum="açık", R=None, çıkış_ts=None, neden=None))
    if new:
        led = pd.concat([led, pd.DataFrame(new)], ignore_index=True)
    # açık işlemleri güncel veriyle değerlendir
    pos = {int(v): k for k, v in enumerate(lab.IDX)}
    for k, row in led[led.durum == "açık"].iterrows():
        i = pos.get(int(row.giriş_ts))
        if i is None or row.sym not in lab.COL:
            continue
        tr = lab.Trade(i, row.sym, 1 if row.yön == "long" else -1, float(row.sl),
                       None if pd.isna(row.tp) else float(row.tp), int(row.hz),
                       None if pd.isna(row.trail) else float(row.trail))
        r = lab.simulate(tr)
        if r is None:
            continue
        R, j, why = r
        if why != "süre" or j - i >= tr.hz:
            led.loc[k, ["durum", "R", "çıkış_ts", "neden"]] = ["kapalı", round(R, 3), int(lab.IDX[j]), why]
        else:
            led.loc[k, "R"] = round(R, 3)   # açık işlemin anlık R'si
    led.to_csv(LEDGER, index=False)
    return led, new, ts_now


def usd_per_R(row, margin=10.0, lev=2.0):
    return margin * lev * float(row.sl)


def report(led):
    if led.empty:
        return "Defter boş."
    led = led.copy()
    led["$"] = [None if pd.isna(r.R) else round(float(r.R) * usd_per_R(r), 2) for r in led.itertuples()]
    led["giriş_zamanı"] = pd.to_datetime(led.giriş_ts, unit="ms", utc=True).dt.tz_convert("Europe/Istanbul").dt.strftime("%d.%m %H:%M")
    cols = ["giriş_zamanı", "strateji", "sym", "yön", "giriş", "durum", "neden", "R", "$"]
    closed = led[led.durum == "kapalı"]
    s = led[cols].to_string(index=False)
    s += f"\n\nKapalı: {len(closed)} işlem, toplam {closed.R.astype(float).sum():+.2f}R ({closed['$'].astype(float).sum():+.2f} $)"
    op = led[led.durum == "açık"]
    s += f" · Açık: {len(op)} işlem, anlık {op.R.astype(float).sum():+.2f}R ({op['$'].astype(float).sum():+.2f} $)"
    return s


if __name__ == "__main__":
    if "--report" in sys.argv:
        print(report(pd.read_csv(LEDGER)) if os.path.exists(LEDGER) else "Defter boş.")
    else:
        refresh()
        led, new, ts = scan_and_update()
        print(f"Son kapanmış mum: {ts:%Y-%m-%d %H:%M} UTC · yeni sinyal: {len(new)}")
        for n in new:
            print(f"  YENİ  {n['strateji']:22s} {n['sym']:12s} {n['yön']:5s} giriş {n['giriş']:.6g} stop %{n['sl']*100:.0f}"
                  + (f" hedef %{n['tp']*100:.0f}" if n['tp'] else "") + (f" iz %{n['trail']*100:.0f}" if n['trail'] else ""))
        print(report(led))

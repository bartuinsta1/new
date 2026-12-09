"""Nihai sistem tanımı (taslak; bota ekleme kullanıcı onayına bağlı).
v2 stratejileri + ters-oynaklık risk ağırlıkları (2022–24'te seçildi; sönen pompa ≤×1,5).
"""
from research.v2 import V2 as STRATEGIES          # noqa: F401  (kurallar: research/v2.py)
from research.funding import W as WEIGHTS, SL     # noqa: F401

BASE_RISK = 0.014        # R başına sermaye riski (ağırlık × BASE_RISK = işlemin riski)
MAX_OPEN = 20            # aynı anda en çok açık işlem
MAX_PER_STRATEGY = 12
LONGS_ON_SPOT = True     # fonlama ödememek için long'lar spot'ta, short'lar vadeli (2x'i geçmez)


def position_size(capital, strategy, stop_frac):
    """Stop'ta kaybedilecek tutar = sermaye × BASE_RISK × ağırlık → pozisyon büyüklüğü."""
    risk_usd = capital * BASE_RISK * WEIGHTS[strategy]
    return risk_usd / stop_frac

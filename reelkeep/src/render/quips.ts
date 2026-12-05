// The Lord of the Reel talks: short, dry one-liners at the edge of the grid.
// Humour never interrupts play: one line, read at a glance, and a line is not
// repeated until its pool has run through. Presentation only.

const POOLS = {
  fizzle: [
    'Lanet tatlıdır, değil mi?',
    'Rün söndü. Ben üzülmedim. Sen?',
    'Alamet yalan söylemez. Bazen sadece geç kalır.',
    'Bir rün daha boşa. Not aldım.',
    'Kralın asası biraz utandı.',
  ],
  chain: [
    'Zincir! Bunu ben de beklemiyordum.',
    'Düşmeye devam. Çark bugün cömert.',
    'Şelale gibi. Islanmadın umarım.',
    'Dur, dur, daha bitmedi.',
  ],
  empty: [
    'Hiç. Tamamen hiç. Sanatsal.',
    'Çark esnedi.',
    'Bir dahakine. Belki.',
    'Bu çevirmeyi kaydetmeyi düşündün mü? Ben düşündüm.',
    'Sessizlik. Güzel değil mi?',
  ],
  repeat: [
    'Yine mi {u}? Tamam, al bakalım.',
    '{u} sendikası kuruluyor.',
    'Çark {u} sever. Neden bilmiyorum.',
  ],
  storm: [
    'FIRTINA! Şemsiyen var mı?',
    'Lanet coştu. Ben de.',
    'Bedava çevirme. Bedava! Kimse bedava bir şey vermez. Ben verdim.',
  ],
  assault: [
    'Kral en öne geçti. Ölmeye gidiyor. Ben izin vermeyeceğim.',
    'Hücum! Kral şarkı söylüyor. Ölüm şarkısı. Gerek yok.',
    'Bugün ölmek için güzel bir gün, diyor kral. Değil.',
  ],
  defied: [
    'Kral ölmeyi denedi. Sözleşmeyi okumadın mı?',
    'Ölüm kapıyı çaldı. Ben açmadım.',
    'Yine mi? Çark kazandırır. Kaybetmek de bir tür kazanmak. Benim için.',
    'Kral yaşıyor. Askerler o kadar şanslı değil.',
  ],
  alive: [
    'Kale düştü. Kral hâlâ hayatta. Kral bundan pek memnun değil.',
    'Zafer! Kral hayal kırıklığına uğradı.',
    'Hazine senin. Ölüm ise hâlâ bekleme listesinde.',
  ],
  big: [
    '×{m}! Kralın asası titriyor.',
    'Bu çarpanı annene göster.',
    '×{m}. Ben bile etkilendim.',
  ],
} as const;

export type QuipKind = keyof typeof POOLS;

const used = new Map<QuipKind, number[]>();

/** A line from the pool, never the same one twice until all have been said. */
export function quip(kind: QuipKind, vars: Record<string, string | number> = {}): string {
  const pool = POOLS[kind];
  let left = used.get(kind);
  if (!left || left.length === 0) left = pool.map((_, i) => i);
  const k = Math.floor(Math.random() * left.length);
  const i = left.splice(k, 1)[0]!;
  used.set(kind, left);
  return pool[i]!.replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? ''));
}

import { T } from '../i18n/index';
// The Lord of the Reel talks: short, dry one-liners at the edge of the grid.
// Humour never interrupts play: one line, read at a glance, and a line is not
// repeated until its pool has run through. Presentation only.

const POOLS = {
  fizzle: [
    T('Lanet tatlıdır, değil mi?'),
    T('Rün söndü. Ben üzülmedim. Sen?'),
    T('Alamet yalan söylemez. Bazen sadece geç kalır.'),
    T('Bir rün daha boşa. Not aldım.'),
    T('Kralın asası biraz utandı.'),
  ],
  chain: [
    T('Zincir! Bunu ben de beklemiyordum.'),
    T('Düşmeye devam. Çark bugün cömert.'),
    T('Şelale gibi. Islanmadın umarım.'),
    T('Dur, dur, daha bitmedi.'),
  ],
  empty: [
    T('Hiç. Tamamen hiç. Sanatsal.'),
    T('Çark esnedi.'),
    T('Bir dahakine. Belki.'),
    T('Bu çevirmeyi kaydetmeyi düşündün mü? Ben düşündüm.'),
    T('Sessizlik. Güzel değil mi?'),
  ],
  repeat: [
    T('Yine mi {u}? Tamam, al bakalım.'),
    T('{u} sendikası kuruluyor.'),
    T('Çark {u} sever. Neden bilmiyorum.'),
  ],
  storm: [
    T('FIRTINA! Şemsiyen var mı?'),
    T('Lanet coştu. Ben de.'),
    T('Bedava çevirme. Bedava! Kimse bedava bir şey vermez. Ben verdim.'),
  ],
  assault: [
    T('Kral en öne geçti. Ölmeye gidiyor. Ben izin vermeyeceğim.'),
    T('Hücum! Kral şarkı söylüyor. Ölüm şarkısı. Gerek yok.'),
    T('Bugün ölmek için güzel bir gün, diyor kral. Değil.'),
  ],
  defied: [
    T('Kral ölmeyi denedi. Sözleşmeyi okumadın mı?'),
    T('Ölüm kapıyı çaldı. Ben açmadım.'),
    T('Yine mi? Çark kazandırır. Kaybetmek de bir tür kazanmak. Benim için.'),
    T('Kral yaşıyor. Askerler o kadar şanslı değil.'),
  ],
  alive: [
    T('Kale düştü. Kral hâlâ hayatta. Kral bundan pek memnun değil.'),
    T('Zafer! Kral hayal kırıklığına uğradı.'),
    T('Hazine senin. Ölüm ise hâlâ bekleme listesinde.'),
  ],
  big: [
    T('×{m}! Kralın asası titriyor.'),
    T('Bu çarpanı annene göster.'),
    T('×{m}. Ben bile etkilendim.'),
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

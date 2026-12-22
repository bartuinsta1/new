#!/usr/bin/env python3
"""Subtitles, narration sheet and scratch sound for the saga trailer.
usage: saga-mix.py <sound dir (dist/ses)> <out dir> [narration.wav …placed by name NN.mp3 in out dir/vo]"""
import subprocess, sys, os
SRC, OUT = sys.argv[1], sys.argv[2]; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
VO = [  # from, to, scene, EN, TR
 (0.9, 4.6, 'Zar parşömende yuvarlanır', 'Sit, child. Let me tell you the story of a die.', 'Otur evlat. Sana bir zarın hikâyesini anlatayım.'),
 (8.2, 11.4, 'Köy kâğıttan yükselir', 'Once, this realm was at peace.', 'Bir zamanlar bu diyar huzurluydu.'),
 (11.9, 16.4, 'Yağmacılar, yangın', 'Then the raiders came, village by village… and no army answered.', 'Sonra yağmacılar geldi, köy köy… ve hiçbir ordu yetişmedi.'),
 (17.4, 22.2, 'Kale çarklarla kurulur', 'One castle was left standing. Reelkeep. And in it, a desperate king.', 'Ayakta tek bir kale kaldı: Reelkeep. İçinde de çaresiz bir kral.'),
 (23.2, 26.4, 'Kuyuya dalış', 'He went down, into the dark beneath the stones.', 'Kral, taşların altındaki karanlığa indi.'),
 (27.6, 32.0, 'Çark ve Efendisi', 'Down there, a Wheel was turning. And the Wheel had a Lord.', 'Orada bir Çark dönüyordu. Ve Çarkın bir Efendisi vardı.'),
 (32.8, 39.2, 'Pazarlık: taç, taç, kurukafa', '“I will give you an army,” he said. “In return, your crown is mine… and every crown after it.”', '“Sana ordu veririm,” dedi. “Karşılığında tacın benim… senden sonraki her taç da.”'),
 (40.6, 45.6, 'Ordu dizilir', 'By day, the Wheel turned, and the castle filled with soldiers.', 'Gündüz Çark döner, kale askerle dolardı.'),
 (48.6, 53.6, 'Gece kuşatması', 'But every night… the debt came to collect.', 'Ama her gece… borç, tahsile gelirdi.'),
 (59.4, 61.4, 'Baron', 'The Raider Baron.', 'Yağmacı Baron.'),
 (62.7, 64.6, 'Veba Anası', 'The Plague Mother.', 'Veba Anası.'),
 (66.0, 68.2, 'Kara Şövalye', 'The Black Knight.', 'Kara Şövalye.'),
 (70.0, 75.2, 'Krallar düşer, zar geçer', 'Kings fell. The die passed from heir to heir. And so did the debt.', 'Krallar düştü. Zar varisten varise geçti. Borç da.'),
 (77.0, 82.8, 'Beş zincir', 'Five chains bind this bloodline. No one has ever broken them… not yet.', 'Beş zincir bağlar bu soyu. Kırabilen olmadı… henüz.'),
 (87.0, 91.6, 'Diyar, Çarkın makarasıymış', 'Now it is your turn, child. Go on… give it a spin.', 'Şimdi sıra sende evlat. Hadi… çevir bakalım.'),
 (94.4, 96.6, 'Başlık', 'Reelkeep.', 'Reelkeep.'),
]
tc = lambda t: '%02d:%02d:%02d,%03d' % (t // 3600, t % 3600 // 60, t % 60, round(t % 1 * 1000))
for lang, k in (('en', 3), ('tr', 4)):
    open(f'{HERE}/saga_{lang}.srt', 'w').write('\n'.join(f'{i+1}\n{tc(v[0])} --> {tc(v[1])}\n{v[k]}\n' for i, v in enumerate(VO)))
rows = '\n'.join(f'| {i+1:02d} | {v[0]:.1f}–{v[1]:.1f} | {v[2]} | {v[4]} | {v[3]} |' for i, v in enumerate(VO))
open(f'{HERE}/SAGA_VO.md', 'w').write(f'''# Eskiz destan fragmanı (98 sn) · dede anlatıcı

Three.js sahnesi: `saga.html` (`npx vite --port 5179`, canlı izlemek için `saga.html?play=1`). Kayıt: `node scripts/trailer/saga-record.cjs <klasör>`. Ses ve altyazı: `python3 scripts/trailer/saga-mix.py dist/ses <klasör>`.

**Ses:** torununa ocak başında masal anlatan yaşlı bir dede. Alçak, sıcak, biraz çatlak; acele etmez. `…` = yarım saniye nefes.
**ElevenLabs önerisi:** Stability 0.45 · Similarity 0.8 · Style 0.35. Her satırı ayrı üret; `<klasör>/vo/01.mp3`, `02.mp3`… diye koyunca karıştırma betiği yerine yerleştirir ve müziği altında kısar.

| No | Zaman | Sahne | TR | EN |
|---|---|---|---|---|
{rows}
''')
MUS = [('muzik_menu', 0, 0, 27.5, .62), ('muzik_carkin_efendisi', 0, 26, 14, .7), ('muzik_gunduz', 0, 39.2, 8.6, .55), ('muzik_gece_2', 4, 47, 22, .7), ('muzik_menu', 28, 68, 9, .62), ('muzik_carkin_efendisi', 16, 76, 18, .8), ('muzik_zafer', 0, 93, 5, .8)]
FX = [('zar_sallanir_dongu', .1, .5), ('zar_atilir', .8, .8), ('mizrak', 2.4, .3), ('arayuz_sayfa', 3.4, .6), ('arayuz_sayfa', 7.9, .7), ('bina_kuruldu', 8.4, .6), ('bina_kuruldu', 9.3, .5),
 ('ev_yaniyor_dongu', 11.6, .7), ('dusman_olur_1', 12.2, .4), ('ev_yaniyor_dongu', 14, .6), ('bina_kuruldu', 17, .8), ('cark_kol', 17.8, .6), ('bina_kuruldu', 18.4, .7), ('demirci', 19.4, .4), ('bina_kuruldu', 20.4, .6),
 ('kalp_atisi_dongu', 25.5, .8), ('cark_doner_dongu', 27.4, .35), ('efendi_fisildar', 30.6, .8), ('cark_kol', 34.6, .9), ('cark_doner_dongu', 35, .7), ('cark_durur_1', 36, .9), ('cark_durur_2', 36.8, .9), ('cark_durur_3', 37.8, 1), ('cark_lanet', 37.9, .6), ('cark_zincir_5', 38.2, .9), ('kapi_darbe_2', 39.1, .8),
 ('asker_katildi', 40.6, .5), ('yuruyus_dongu', 41, .5), ('asker_yerlesti', 42, .5), ('yuruyus_dongu', 43.4, .5), ('gece_borusu', 46.8, .8), ('kurt_ulumasi', 48.6, .45), ('yay_1', 51.2, .7), ('yay_2', 52, .7), ('ok_saplanir', 52.6, .6), ('kilic_1', 53.2, .6), ('yay_1', 53.7, .6), ('kilic_3', 54.4, .6), ('kapi_darbe_1', 55, .6), ('kilic_2', 55.4, .5),
 ('baskan_yagmaci_baron', 58.9, .8), ('baskan_veba_anasi', 62.2, .8), ('baskan_kara_sovalye', 65.7, .8), ('para_havada', 69.6, .5), ('zar_atilir', 70.8, .6), ('zar_atilir', 72.4, .6), ('tac_devri', 74, .6), ('cark_zincir_4', 77.1, .8),
 *[(f'cark_zincir_{i+1}', 80 + i * .55, .9) for i in range(5)], ('zincir_kirildi', 82.3, 1), ('kapi_kirildi', 83.4, .7), ('cark_kol', 89.5, 1), ('cark_doner_dongu', 90, .9), ('cark_doner_dongu', 91.6, .7), ('cark_durur_3', 93.2, 1), ('cark_kazanc_buyuk', 93.5, .5)]
ins, flt, tags = [], [], []
def add(f, chain): ins.extend(['-i', f]); n = len(ins) // 2 - 1; flt.append(f'[{n}:a]aformat=sample_rates=48000:channel_layouts=stereo,{chain}[a{n}]'); return f'[a{n}]'
mus = [add(f'{SRC}/{n}.mp3', f'atrim={o}:{o+d},asetpts=PTS-STARTPTS,afade=t=in:d=1.2,afade=t=out:st={d-1.5}:d=1.5,volume={v},adelay={int(t*1000)}:all=1') for n, o, t, d, v in MUS]
fx = [add(f'{SRC}/{n}.mp3', f'volume={v},adelay={int(t*1000)}:all=1') for n, t, v in FX]
vo = [add(p, f'volume=1.5,adelay={int(v[0]*1000)}:all=1') for i, v in enumerate(VO) if os.path.exists(p := f'{OUT}/vo/{i+1:02d}.mp3')]
flt.append(f"{''.join(mus)}amix={len(mus)}:normalize=0[m]"); flt.append(f"{''.join(fx)}amix={len(fx)}:normalize=0,volume=.75[f]"); end = 'apad,atrim=0:98,afade=t=out:st=96.4:d=1.6,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[o]'
if vo: flt.append(f"{''.join(vo)}amix={len(vo)}:normalize=0,apad,asplit[v][k]"); flt.append('[m][k]sidechaincompress=threshold=.03:ratio=6:attack=80:release=600[d]'); flt.append(f'[d][f][v]amix=3:normalize=0,{end}')
else: flt.append(f'[m][f]amix=2:normalize=0,{end}')
subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(flt), '-map', '[o]', f'{OUT}/saga.wav'], check=True)

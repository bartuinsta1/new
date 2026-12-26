# Merges translation chunks ({key: [en, de, ja, zh, ko, ru, es, pt]}) into src/i18n/<lang>.json and checks
# that each translation keeps the source's {n} placeholders.
#   python3 scripts/i18n-merge.py <chunk.json>...
import json, re, sys
src = json.load(open('src/i18n/source.json'))
langs = ['en', 'de', 'ja', 'zh', 'ko', 'ru', 'es', 'pt']
dicts = {l: json.load(open(f'src/i18n/{l}.json')) for l in langs}
bad = 0
for f in sys.argv[1:]:
    for k, vals in json.load(open(f)).items():
        if k not in src: print('unknown key', k, f); bad += 1; continue
        ph = sorted(set(re.findall(r'\{\d+\}', src[k])))
        for l, v in zip(langs, vals):
            if sorted(set(re.findall(r'\{\d+\}', v))) != ph: print(f'placeholder mismatch {l} {k}: {src[k]!r} -> {v!r}'); bad += 1
            dicts[l][k] = v
for l in langs:
    json.dump(dict(sorted(dicts[l].items())), open(f'src/i18n/{l}.json', 'w'), ensure_ascii=False, indent=0)
print('merged;', 'problems:', bad)

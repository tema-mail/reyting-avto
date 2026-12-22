#!/usr/bin/env python3
"""Спрос Wordstat (XMLRiver) по нишам × городам Автобалла: частота запроса ниши в регионе города.
Кэш – data/spros/raw/<sha>.json (повтор бесплатно). Запуск: scripts/spros-ws.py [--goroda perm,kazan] [--limit N]
Итог – src/data/spros/<город>.json (в репо; кэш data/ – вне репо): {ключ ниши: {"zapros":..., "chastota":..., "reyting":[(фраза, частота) с «лучш|рейтинг|отзыв»]}}."""
import hashlib, json, pathlib, subprocess, sys, time, urllib.parse, glob
ROOT = pathlib.Path(__file__).resolve().parent.parent
ENV = dict(l.split('=', 1) for l in pathlib.Path('~/.config/xmlriver/xmlriver.env').expanduser().read_text().split() if '=' in l)
RAW = ROOT / 'data/spros/raw'; RAW.mkdir(parents=True, exist_ok=True)
# коды регионов Яндекса (lr) городов
LR = {'novosibirsk': 65, 'krasnodar': 35, 'krasnoyarsk': 62, 'omsk': 66, 'barnaul': 197, 'perm': 50, 'kazan': 43,
      'ekaterinburg': 54, 'samara': 51, 'nizhniy-novgorod': 47, 'chelyabinsk': 56, 'ufa': 172, 'rostov-na-donu': 39,
      'voronezh': 193, 'volgograd': 38}
SRC = {'novosibirsk': 'avto'}  # папка съёма Новосибирска
spent = [0]
import re
RE_VYBOR = re.compile(r'(?<![а-яё])(лучш|рейтинг|отзыв|хорош|топ(?![а-яё]))', re.I)

def curl(url):
    r = subprocess.run(['curl', '-sS', '--max-time', '120', '-K', '-'], input=f'url = "{url}"', capture_output=True, text=True)
    return r.stdout if r.returncode == 0 else ''

def ws(query, region):
    f = RAW / (hashlib.sha1(f'{query}|{region}'.encode()).hexdigest()[:16] + '.json')
    if f.exists():
        return json.loads(f.read_text())
    url = 'https://xmlriver.com/wordstat/new/json?' + urllib.parse.urlencode({'user': ENV['XMLRIVER_USER'], 'key': ENV['XMLRIVER_KEY'], 'query': query, 'regions': region})
    d = {}
    for _ in range(2):
        spent[0] += 1
        try: d = json.loads(curl(url))
        except ValueError: d = {}
        if 'popular' in d:
            out = {'query': query, 'region': region, 'taken': time.strftime('%Y-%m-%d %H:%M'), 'totalValue': d.get('totalValue'),
                   'popular': [{'text': r['text'], 'value': int(r['value'])} for r in d['popular']]}
            f.write_text(json.dumps(out, ensure_ascii=False)); return out
        time.sleep(4)
    return {'query': query, 'region': region, 'error': str(d)[:200]}

def main():
    args = sys.argv[1:]
    goroda = args[args.index('--goroda') + 1].split(',') if '--goroda' in args else list(LR)
    limit = int(args[args.index('--limit') + 1]) if '--limit' in args else 10**9
    n = 0
    for g in goroda:
        out_f = ROOT / f'src/data/spros/{g}.json'
        out = json.loads(out_f.read_text()) if out_f.exists() else {}
        for f in sorted(glob.glob(str(ROOT / f'src/data/source/{SRC.get(g, g)}/*.json'))):
            if n >= limit: break
            d = json.load(open(f)); q = d['запросы'][0]
            r = ws(q, LR[g]); n += 1
            if 'error' in r:
                print('нет данных', g, q, r['error']); continue
            pop = r['popular']
            # слова выбора – с границы слова: «топ» иначе ловится внутри «автоподбор», «автопилот» (22.12.2026)
            rey = [(p['text'], p['value']) for p in pop if RE_VYBOR.search(p['text'])]
            out[d['ключ']] = {'zapros': q, 'chastota': pop[0]['value'] if pop else 0, 'reyting': rey[:5]}
        out_f.write_text(json.dumps(out, ensure_ascii=False, indent=1))
    print('запросов к XMLRiver:', spent[0])

if __name__ == '__main__':
    main()

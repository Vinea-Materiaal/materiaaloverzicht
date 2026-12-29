# Loopt alle knoppen van de site na, per rol. Gebruik: python3 tests/test_site.py [demo|live] [blokken, bijvoorbeeld 3,4]
#   demo: de testversie met proefgegevens
#   live: dezelfde site met het echte script in een nagebootste Google Sheet, ook met storingen
import base64, json, os, re, subprocess, sys, time, traceback, urllib.request
from playwright.sync_api import sync_playwright

HIER = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HIER); SITE = os.path.join(REPO, 'docs', 'test')
LIVE = len(sys.argv) > 1 and sys.argv[1] == 'live'
ALLEEN = sys.argv[2].split(',') if len(sys.argv) > 2 else None
POORT = 8203 if LIVE else 8202
U = f'http://localhost:{POORT}/'
CODE = [None, 'test-1', 'test-2', 'test-3', 'test-4'] if LIVE else [None, '1', '2', '3', '4']
uit = []

def ok(naam, goed, extra=''):
    uit.append((bool(goed), naam, str(extra)))
    print(('OK   ' if goed else 'FOUT ') + naam + ('' if goed else '   > ' + str(extra)[:300]), flush=True)

def stuur(pad, body):
    return json.loads(urllib.request.urlopen(urllib.request.Request(U + pad, data=json.dumps(body).encode(), method='POST')).read())
ctl = lambda **k: stuur('_test', k)    # bediening van de nagebootste sheet
api = lambda **k: stuur('exec', k)     # het script zelf

def proefgegevens():
    js = os.path.join(SITE, 'js') + '/'
    return json.loads(subprocess.check_output(['node', '-e', f'require("{js}demo-lijsten.js");console.log(JSON.stringify(require("{js}demo-data.js")(new Date())))'], text=True))

def vul():
    """Lege sheet met alle proefgegevens"""
    ctl(opnieuw=1); d = proefgegevens(); ctl(zet={'tab': 'Weken', 'rijen': [['label', 'van', 'tot']]})
    for actie, sleutel, lijst, n in [('toevoegen', 'items', d['boten'], 200), ('meldingen', 'meldingen', d['meldingen'], 250), ('materiaal', 'regels', d['materiaal']['log'], 200)]:
        for i in range(0, len(lijst), n):
            r = api(actie=actie, code=CODE[4], **{sleutel: lijst[i:i + n]}); assert r['ok'], r
    ctl(zet={'tab': 'Minimum', 'rijen': [['locatie', 'artikel', 'minimum']] + [[m['locatie'], m['artikel'], m['minimum']] for m in d['materiaal']['minimum']]}); ctl(wislog=1)

if __name__ == '__main__':
    srv = subprocess.Popen(['node', os.path.join(HIER, 'server.js'), str(POORT), SITE, os.path.join(REPO, 'apps-script', 'Code-versie-6.gs') if LIVE else '-'], stdout=subprocess.PIPE)
    srv.stdout.readline()
    try:
        if LIVE: vul()
        open('/tmp/foto.png', 'wb').write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))
        with sync_playwright() as p:
            pad = '/usr/bin/google-chrome'; b = p.chromium.launch(executable_path=pad if os.path.exists(pad) else None)
            G = dict(globals()); G['b'] = b
            blokken = re.split(r'(?m)^# ---------- ', open(os.path.join(HIER, 'stappen_site.py')).read())
            exec(compile(blokken[0], 'begin', 'exec'), G)
            for blok in blokken[1:]:
                naam = blok.split('\n', 1)[0].strip(' -')
                if ALLEEN and naam.split('.')[0] not in ALLEEN: continue
                print('--', naam, flush=True)
                try: exec(compile('# ' + blok, naam, 'exec'), G)
                except Exception as e:
                    ok('AFGEBROKEN: ' + naam, False, re.sub(r'\s+', ' ', str(e))[:500])
                    try: G['pg'].evaluate("document.querySelectorAll('dialog').forEach(d=>d.close())")
                    except Exception: pass
            b.close()
    finally: srv.kill()
    fout = [x for x in uit if not x[0]]
    print(f'\n{len(uit) - len(fout)} goed, {len(fout)} fout')
    for x in fout: print('  FOUT:', x[1], '|', x[2][:400])
    sys.exit(1 if fout else 0)

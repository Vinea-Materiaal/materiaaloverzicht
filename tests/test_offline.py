# Test openen zonder bereik, vanzelf bijwerken, en de overstap van de oude naar de nieuwe site op één telefoon.
# Gebruik: python3 tests/test_offline.py
import os, shutil, subprocess, sys, tempfile, time
import test_site as T
from playwright.sync_api import sync_playwright

T.POORT = 8205; T.U = f'http://localhost:{T.POORT}/'; T.CODE = [None, 'test-1', 'test-2', 'test-3', 'test-4']
U = T.U; SCRIPT = os.path.join(T.REPO, 'apps-script', 'Code.gs')
melding = lambda: [r[9] for r in T.ctl(tab='Meldingen')['tab'][1:]]

def server(map_):
    s = subprocess.Popen(['node', os.path.join(T.HIER, 'server.js'), str(T.POORT), map_, SCRIPT], stdout=subprocess.PIPE); s.stdout.readline(); T.vul(); return s

def telefoon(b):
    c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, locale='nl-NL'); pg = c.new_page(); pg.set_default_timeout(6000)
    pg.fouten = []; pg.on('pageerror', lambda e: pg.fouten.append(str(e))); return c, pg

def schade(pg, boot, tekst):
    pg.evaluate("h=>{location.hash=h}", f'#/boot/{boot}/schade'); pg.wait_for_timeout(300)
    pg.locator('.ond .keus:visible').first.click(); pg.fill('[name=wat]', tekst); pg.locator('.janee .nee').click(); pg.click('.onderbalk button'); pg.wait_for_timeout(700)

def zonder_bereik(b, map_):
    s = server(os.path.join(map_, 'docs', 'test')); c, pg = telefoon(b)
    try:
        pg.goto(U); pg.wait_for_timeout(1500); pg.click('.welkom .knop'); pg.wait_for_timeout(200)
        pg.fill('[name=naam]', 'Tim'); pg.fill('[name=code]', T.CODE[1]); pg.click('button[type=submit]'); pg.wait_for_timeout(1500)
        T.ok('Site staat op de telefoon', pg.evaluate("async()=>(await (await caches.open((await caches.keys())[0])).keys()).length") >= 14)
        c.set_offline(True); pg.goto(U + '?b=HIEM-VALK-058'); pg.wait_for_timeout(700)
        T.ok('Zonder bereik opent een gescande code gewoon', '/boot/HIEM-VALK-058' in pg.url and '058' in pg.inner_text('h1') and 'Schade melden' in pg.inner_text('main'), pg.url)
        schade(pg, 'HIEM-VALK-058', 'zonder bereik gemeld'); T.ok('Zonder bereik schade melden', 'Geen verbinding' in pg.inner_text('#berichten') and 'zonder bereik gemeld' not in melding())
        c.set_offline(False); pg.wait_for_timeout(2500); T.ok('Bereik terug: melding vanzelf in de sheet', melding().count('zonder bereik gemeld') == 1)
        pg.evaluate("location.hash='#/ik'"); pg.wait_for_timeout(300); T.ok('Scherm Wie ben je: versie, en opent ook zonder bereik', 'opent ook zonder bereik' in pg.inner_text('.versie') and '?' not in pg.inner_text('.versie'), pg.inner_text('.versie'))
        nieuwe_versie = lambda n: subprocess.run([os.path.join(map_, 'versie.sh'), n], capture_output=True, check=True)
        nieuwe_versie('901'); pg.goto(U + '#/'); pg.reload(); pg.wait_for_timeout(3000)
        T.ok('Nieuwe versie van de site laadt vanzelf', '?v=901' in pg.content() and pg.evaluate("async()=>(await caches.keys()).length") == 1)
        nieuwe_versie('902'); pg.evaluate("location.hash='#/boot/HIEM-VALK-057/schade'"); pg.wait_for_timeout(300); pg.fill('[name=wat]', 'half getypt')
        pg.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update())"); pg.wait_for_timeout(2500)
        T.ok('Een half ingevuld formulier blijft staan', pg.input_value('[name=wat]') == 'half getypt')
        pg.evaluate("location.hash='#/'"); pg.wait_for_timeout(2500); T.ok('Daarna pas de nieuwe versie', '?v=902' in pg.content()); T.ok('Geen scriptfouten', not pg.fouten, pg.fouten)
    finally: s.kill(); c.close()

def overstap(b, map_):
    """Iemand gebruikt de oude site (docs/js zonder iconen.js) en krijgt daarna de nieuwe"""
    if os.path.exists(os.path.join(map_, 'docs', 'sw.js')): return print('     overstap overgeslagen: de nieuwe site staat al live')
    s = server(os.path.join(map_, 'docs')); c, pg = telefoon(b)
    try:
        pg.goto(U); pg.wait_for_timeout(500); pg.click('.welkom .btn'); pg.wait_for_timeout(200); pg.fill('input[name=naam]', 'Tim'); pg.locator('label:has(input[value="Instructeur"])').click(); pg.click('button[type=submit]'); pg.wait_for_timeout(300)
        if pg.locator('.modal input[name=code]').count(): pg.fill('.modal input[name=code]', T.CODE[1]); pg.click('.modal button[type=submit]')
        pg.wait_for_timeout(700); pg.evaluate("localStorage.setItem('vm_loc','VIKING')"); T.ok('Oude site werkt op het nieuwe script', 'VIKING' in pg.evaluate("localStorage.getItem('vm_live_cache_v1')||''"), pg.url)
        pg.evaluate("localStorage.setItem('vm_queue_v1', JSON.stringify([{id:'m-oud1',bootId:'VIKING-VALK-76',type:'schade',naam:'Tim',rol:'Instructeur',soort:'kapot',onderdeel:'Romp',beschrijving:'nog uit de oude site',inzetbaar:'nee',refs:[],datum:new Date().toISOString(),_code:'x'}]))")
        r = subprocess.run([os.path.join(map_, 'naar-live.sh')], capture_output=True, text=True); T.ok('naar-live.sh', r.returncode == 0, r.stdout + r.stderr)
        T.ok('Domeinnaam en adres van het script blijven staan', os.path.exists(os.path.join(map_, 'docs', 'CNAME')) and 'script.google.com' in open(os.path.join(map_, 'docs', 'js', 'config.js')).read())
        pg.goto(U + '?b=VIKING-VALK-76'); pg.wait_for_timeout(2500); tekst = pg.inner_text('body')
        T.ok('Nieuwe site: nog ingelogd, geen testbalk, direct op de boot', 'Schade melden' in tekst and 'Testversie' not in tekst and 'Tim' in tekst, tekst[:200])
        T.ok('Onverzonden melding uit de oude site is alsnog verstuurd', melding().count('nog uit de oude site') == 1)
        pg.evaluate("location.hash='#/'"); pg.wait_for_timeout(300); T.ok('Gekozen locatie is onthouden', pg.inner_text('.plekbalk .aan') == 'De Viking'); T.ok('Geen scriptfouten', not pg.fouten, pg.fouten)
    finally: s.kill(); c.close()

with tempfile.TemporaryDirectory() as t, sync_playwright() as p:
    pad = '/usr/bin/google-chrome'; b = p.chromium.launch(executable_path=pad if os.path.exists(pad) else None)
    for i, f in enumerate([zonder_bereik, overstap]):
        m = os.path.join(t, str(i)); shutil.copytree(T.REPO, m, ignore=shutil.ignore_patterns('.git', 'tests')); print('--', f.__name__); f(b, m)
    b.close()
fout = [x for x in T.uit if not x[0]]; print(f'\n{len(T.uit) - len(fout)} goed, {len(fout)} fout'); sys.exit(1 if fout else 0)

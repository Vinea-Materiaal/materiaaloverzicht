#!/bin/bash
# Zet de testversie (docs/test) op de echte site (docs). Gebruik: ./naar-live.sh
# Doe dit pas als het script in de Google Sheet op versie 6 staat, zie INSTALLATIE.md.
# Het adres van het script blijft hetzelfde. CNAME en .nojekyll blijven staan.
set -e
cd "$(dirname "$0")/docs"
API=$(grep -o "https://script.google.com/[^']*" js/config.js | head -1)
[ -n "$API" ] || { echo "Geen adres van het script gevonden in docs/js/config.js"; exit 1; }
rm -rf css js img fonts index.html sw.js site.webmanifest
cp -r test/css test/js test/img test/fonts test/index.html test/sw.js test/site.webmanifest .
sed -i "s#API_URL: ''#API_URL: '$API'#; s#PREFIX: 'vmtest_'#PREFIX: 'vm_'#" js/config.js
grep -q "API_URL: '$API'" js/config.js && grep -q "PREFIX: 'vm_'" js/config.js || { echo "config.js klopt niet"; exit 1; }
echo "Klaar. Controleer docs/, commit en push."

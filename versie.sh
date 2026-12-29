#!/bin/bash
# Nieuw versienummer voor de testversie, zodat telefoons de nieuwe bestanden ophalen. Gebruik: ./versie.sh 51
[ -n "$1" ] || { echo "Gebruik: ./versie.sh <nummer>"; exit 1; }
cd "$(dirname "$0")/${2:-docs/test}" || exit 1
sed -i "s/^const VERSIE = [0-9]*;/const VERSIE = $1;/" sw.js && sed -i "s/?v=[0-9]*/?v=$1/g" index.html
grep -n "^const VERSIE" sw.js; echo "index.html: $(grep -c "?v=$1" index.html) regels met v=$1"

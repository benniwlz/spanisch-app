#!/bin/bash
# Einmalige Anmeldungen. Codes und E-Mail werden nur hier eingegeben, nie im Chat.
cd "$(dirname "$0")/.." || exit 1
export PATH="$HOME/.local/bin:$PATH"
echo
echo "SCHRITT 1 von 2: GitHub"
echo "Gleich erscheint ein kurzer Code. Kopier ihn, drueck Enter, melde dich im Browser an und gib ihn dort ein."
echo
if ! gh auth status >/dev/null 2>&1; then
  gh auth login --hostname github.com --git-protocol https --web --scopes workflow || exit 1
fi
echo
echo "SCHRITT 2 von 2: Dexie Cloud (Abgleich zwischen iPhone und MacBook, kostenloser Tarif)"
echo "Gib deine E-Mail-Adresse ein. Du bekommst einen Code per E-Mail, den tippst du hier ein."
echo
if [ ! -f dexie-cloud.json ]; then
  npx --yes dexie-cloud@3.0.7 create || exit 1
fi
echo
echo "FERTIG. Du kannst dieses Fenster schliessen, Claude baut weiter."

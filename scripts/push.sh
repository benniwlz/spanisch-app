#!/bin/bash
# Prüft vor jedem Push, dass das Ziel wirklich das Repository "spanisch-app" ist.
cd "$(dirname "$0")/.." || exit 1
git remote -v
if [ "$(git remote)" != "origin" ] || git remote get-url --all --push origin | grep -qvE '^https://github\.com/[^/]+/spanisch-app(\.git)?$'; then
  echo "ABBRUCH: Ziel ist nicht das Repository spanisch-app." >&2; exit 1
fi
if git ls-files | grep -E '(^|/)dexie-cloud\.(json|key)$|\.key$|^\.vergleich/|(^|/)\.env'; then
  echo "ABBRUCH: Geheime oder gesperrte Dateien sind eingecheckt." >&2; exit 1
fi
git push -u origin HEAD

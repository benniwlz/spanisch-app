#!/bin/bash
# Prüft den Abgleich mit zwei Browserprofilen. Legt Testnutzer an und entfernt sie immer wieder.
set -e
cd "$(dirname "$0")/.."
trap 'node scripts/cloud-nutzer.mjs testnutzer-aus' EXIT
node scripts/cloud-nutzer.mjs testnutzer-an
VITE_TESTBAU=1 npx vite build --outDir .testdaten/dist-test --emptyOutDir > /dev/null
npx playwright test -c playwright.sync.config.ts

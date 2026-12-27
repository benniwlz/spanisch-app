// Zeigt und verwaltet die Zugänge der Dexie-Cloud-Datenbank, ohne E-Mail-Adressen auszugeben.
// node scripts/cloud-nutzer.mjs liste | fester-platz | testnutzer-an | testnutzer-aus
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
const { dbUrl } = JSON.parse(fs.readFileSync('dexie-cloud.json', 'utf8'))
const keys = JSON.parse(fs.readFileSync('dexie-cloud.key', 'utf8'))
const { clientId, clientSecret } = keys[dbUrl]
const mask = (s) => String(s).replace(/^(.).*(@.*)$/, (_, a, b) => a + '***' + (b === '@demo.local' ? b : '@…'))
const token = await fetch(`${dbUrl}/token`, {
  method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  body: JSON.stringify({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scopes: ['ACCESS_DB', 'GLOBAL_READ', 'GLOBAL_WRITE'] }),
}).then((r) => r.json())
const call = async (path, init = {}) => {
  const r = await fetch(dbUrl + path, { ...init, headers: { Authorization: `Bearer ${token.accessToken}`, 'Content-Type': 'application/json' } })
  const t = await r.text(); if (!r.ok) throw new Error(`${r.status} ${t}`); return t ? JSON.parse(t) : null
}
const cmd = process.argv[2] ?? 'liste'
if (cmd === 'fester-platz') {
  const owner = token.claims?.email ?? token.claims?.sub
  if (!/@/.test(owner ?? '')) throw new Error('Keine E-Mail im Zugang gefunden, Felder: ' + Object.keys(token.claims ?? {}))
  await call('/users', { method: 'POST', body: JSON.stringify([{ userId: owner, type: 'prod', data: { email: owner } }]) })
}
const demo = ['test-a@demo.local', 'test-b@demo.local']
if (cmd === 'testnutzer-an') {
  const f = path.join(os.tmpdir(), 'spanisch-app-testnutzer.json')
  fs.writeFileSync(f, JSON.stringify({ demoUsers: Object.fromEntries(demo.map((u) => [u, {}])) }))
  execFileSync('npx', ['dexie-cloud', 'import', f], { stdio: 'pipe' }); fs.rmSync(f)
}
if (cmd === 'testnutzer-aus') for (const u of demo) await call('/users/' + encodeURIComponent(u), { method: 'DELETE' }).catch((e) => console.log(mask(u), e.message))
for (const u of (await call('/users')).data) console.log(mask(u.userId), 'Art:', u.type, 'Testtage übrig:', u.evalDaysLeft ?? '-', u.deactivated ? 'gesperrt' : 'aktiv')

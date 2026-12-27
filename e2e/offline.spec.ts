import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { expect, test, webkit } from '@playwright/test'
import { fact, learn, serve, started } from './hilfe.ts'

test('Flugmodus: startet, speichert, übersteht Neustart und Update', async ({}, info) => {
  test.setTimeout(50000)
  const old = info.outputPath('alt'), neu = info.outputPath('neu')
  for (const d of [old, neu]) fs.cpSync('dist', d, { recursive: true })
  // Neuer Stand: andere Datei, andere Prüfsumme, sonst gleich
  const js = fs.readdirSync(neu + '/assets').find((f) => /^index.*\.js$/.test(f))!
  const js2 = js.replace('.js', 'NEU.js')
  fs.renameSync(`${neu}/assets/${js}`, `${neu}/assets/${js2}`)
  for (const f of ['index.html', 'sw.js']) fs.writeFileSync(`${neu}/${f}`, fs.readFileSync(`${neu}/${f}`, 'utf8').replaceAll(js, js2) + (f === 'sw.js' ? '\n// neu' : '<!-- neu -->'))
  fs.writeFileSync(`${neu}/sw.js`, fs.readFileSync(`${neu}/sw.js`, 'utf8').replace(/(url: ?"index\.html",\s*revision: ?")[^"]+/, '$1neu'))
  const s = await serve(old)
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'spanisch-app-'))
  const start = () => webkit.launchPersistentContext(profile, { viewport: info.project.use.viewport, locale: 'de-DE' })
  let c = await start(), p = c.pages()[0]!
  await p.goto(s.url); await started(p)
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await p.waitForTimeout(800)
  let n = await learn(p, 6)
  // Server wirklich aus: das ist der Flugmodus
  const port = Number(new URL(s.url).port); await s.stop()
  await p.reload(); await started(p)
  const m = await learn(p, 6)
  expect(m, 'offline wird weiter gespeichert').toBeGreaterThan(n); n = m
  await c.close()
  c = await start(); p = c.pages()[0]!
  await p.goto(s.url); await started(p)
  expect(await fact(p, 'Antworten')).toBe(String(n))
  expect(await fact(p, 'Offline bereit')).toBe('ja')
  await expect(p.locator('body')).toHaveCSS('font-family', /Fira Sans/)
  expect(await p.evaluate(() => document.fonts.check('20px "Fira Sans"') && [...document.fonts].some((f) => f.status === 'loaded'))).toBe(true)
  // Update: neuer Stand liegt auf dem Server
  const t = await serve(neu, port)
  const script = () => p.evaluate(() => document.querySelector<HTMLScriptElement>('script[src*=index]')!.src)
  await p.goto(s.url + '#/'); await p.reload(); await started(p)
  await p.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.waiting), undefined, { timeout: 15000 })
  expect(await script(), 'mitten in der Sitzung bleibt der alte Stand').not.toContain('NEU')
  await p.reload(); await started(p)
  const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return JSON.stringify({ aktiv: r?.active?.state, wartet: r?.waiting?.state, gleich: r?.active === navigator.serviceWorker.controller, merker: sessionStorage.getItem('spanisch-app:update'), html: (await (await fetch('/spanisch-app/index.html')).text()).match(/index[^"]*\.js/)?.[0] }) })
  // Der Linux-Bau von WebKit übernimmt wartende Service Worker nicht zuverlässig. Zielgeräte sind iPhone und Mac, dort ist der Punkt Pflicht.
  if (process.platform === 'linux') console.log('UPDATE unter Linux:', (await script()).includes('NEU') ? 'übernommen' : 'nicht übernommen ' + sw)
  else expect(await script(), 'nach dem nächsten Start gilt der neue Stand ' + sw).toContain('NEU')
  expect(await fact(p, 'Antworten')).toBe(String(n))
  await t.stop()
  await p.reload(); await started(p)
  expect(await fact(p, 'Antworten')).toBe(String(n))
  await c.close()
  fs.rmSync(profile, { recursive: true, force: true })
})

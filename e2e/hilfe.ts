import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import type { AddressInfo } from 'node:net'
import type { Page } from '@playwright/test'

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' }
/** Eigener kleiner Server, damit ein Test ihn wirklich abschalten kann (Flugmodus) und einen neuen Stand ausliefern kann. */
export async function serve(dir: string, port = 0) {
  let root = dir
  const s = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url!, 'http://x').pathname).replace(/^\/spanisch-app\//, '')
    const f = path.join(root, p || 'index.html')
    if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404).end(); return }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(fs.readFileSync(f))
  })
  await new Promise<void>((ok) => s.listen(port, '127.0.0.1', ok))
  const url = `http://localhost:${(s.address() as AddressInfo).port}/spanisch-app/`
  return { url, use: (d: string) => { root = d }, stop: () => new Promise<void>((ok) => { s.closeAllConnections(); s.close(() => ok()) }) }
}
export const ready = (page: Page) => page.waitForSelector('.home', { timeout: 10000 })
/** Irgendein Bildschirm der App steht, egal welcher. */
export const started = (page: Page) => page.waitForSelector('#app main', { timeout: 10000 })
export async function fact(page: Page, name: string): Promise<string> {
  await page.evaluate(() => { location.hash = '#/' }); await ready(page)
  await page.evaluate(() => { location.hash = '#/technik' })
  const dd = page.locator(`dl.missing div:has(dt:text-is("${name}")) dd`)
  await dd.waitFor()
  return (await dd.textContent())!.trim()
}
export async function home(page: Page) { await page.evaluate(() => { location.hash = '#/' }); await ready(page) }
/** Zählt die Antworten direkt in der Datenbank, unabhängig von der Anzeige. */
export const stored = (page: Page) => page.evaluate(() => new Promise<number>((ok, no) => { const o = indexedDB.open('spanisch-app'); o.onerror = () => no(o.error); o.onsuccess = () => { const c = o.result.transaction('reviews').objectStore('reviews').count(); c.onsuccess = () => { o.result.close(); ok(c.result) } } }))
/** Lernt so viele Schritte und gibt zurück, wie viele Antworten danach gespeichert sind. */
export async function learn(page: Page, steps: number) {
  await home(page)
  await page.getByRole('button', { name: 'Weiterlernen' }).or(page.getByRole('link', { name: 'Weiterlernen' })).click()
  const before = await stored(page)
  let n = 0
  for (let i = 0; i < steps; i++) {
    await page.waitForSelector('.run')
    const btn = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
    const good = btn('Gut'), show = btn(/ufdecken$|ansehen$/), next = btn(/^(Weiter|Mit Sätzen üben)$/), check = btn('Prüfen'), option = page.locator('.options button').first()
    await good.or(show).or(next).or(check).or(option).first().waitFor({ timeout: 8000 })
    if (await show.isVisible()) { await show.click(); await good.waitFor() }
    if (await good.isVisible()) { await good.click(); n++ }
    else if (await option.isVisible()) { await option.click(); await next.click(); n++ }
    else if (await check.isVisible()) {
      const field = page.locator('.run .field')
      if (await field.isVisible()) await field.fill('hola'); else await page.locator('.chips button').first().click()
      await check.click(); await next.click(); n++
    } else await next.click()
    await page.waitForTimeout(450) // Rahmen schließt sich sichtbar, erst dann kommt die nächste Karte
  }
  await page.getByRole('button', { name: 'Beenden' }).click()
  const after = await stored(page)
  if (after - before < n || !n) throw new Error(`${n} Antworten gegeben, aber nur ${after - before} gespeichert`)
  return after
}

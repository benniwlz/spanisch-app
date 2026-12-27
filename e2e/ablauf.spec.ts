import fs from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { fact, home, learn, ready } from './hilfe.ts'

const verbs = JSON.parse(fs.readFileSync('content/verbs.json', 'utf8')) as { id: string; checked: boolean }[]
const has = { verbs: verbs.some((v) => v.checked) }
const lessonIds = fs.existsSync('content/lessons') ? fs.readdirSync('content/lessons').filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')).filter((id) => (JSON.parse(fs.readFileSync(`content/lessons/${id}.json`, 'utf8')) as { checked: boolean }).checked) : []
const watch = (page: Page) => { const e: string[] = []; page.on('pageerror', (x) => e.push(x.message)); page.on('console', (m) => { if (m.type() === 'error') e.push(m.text()) }); return e }

test('Weiterlernen startet sofort, speichert und zeigt am Ende den Balken', async ({ page }) => {
  const errors = watch(page)
  await page.goto('./'); await ready(page)
  await expect(page.locator('[role=dialog]')).toHaveCount(0)
  const n = await learn(page, 9)
  expect(n).toBeGreaterThan(2)
  await expect(page.getByText('Weg zu fließendem Spanisch')).toBeVisible()
  await expect(page.getByText('Das fehlt noch')).toBeVisible()
  await page.getByRole('button', { name: 'Fertig' }).click(); await ready(page)
  expect(await fact(page, 'Antworten')).toBe(String(n))
  await page.reload()
  expect(await fact(page, 'Antworten')).toBe(String(n))
  expect(errors).toEqual([])
})

for (const scheme of ['light', 'dark'] as const) test(`Alle Bildschirme passen in die Breite, ${scheme}`, async ({ page }) => {
  const errors = watch(page)
  await page.emulateMedia({ colorScheme: scheme })
  await page.goto('./'); await ready(page)
  const paths = ['/', '/vokabeln', '/vokabeln/saludos', '/eigene', '/fehlerheft', '/grammatik', '/verben', '/koennen', '/einstufung', '/gespraech', '/einstellungen', '/technik', '/quellen', '/gibtsnicht']
  if (has.verbs) paths.push('/verben/tener', '/verben/ueben')
  for (const id of lessonIds) paths.push('/grammatik/' + id)
  for (const p of paths) {
    await page.evaluate((x) => { location.hash = '#' + x }, p)
    await page.waitForTimeout(60)
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    expect(wide, p).toBeLessThanOrEqual(0)
    expect((await page.locator('main').innerText()).length, p).toBeGreaterThan(10)
    expect(await page.locator('main').innerText(), p).not.toMatch(/undefined|NaN|\[object/)
  }
  expect(errors).toEqual([])
})

test('Sicherung lässt sich speichern und auf einem leeren Gerät laden', async ({ page, browser }, info) => {
  await page.goto('./'); await ready(page)
  const n = await learn(page, 9)
  await page.evaluate(() => { location.hash = '#/einstellungen' })
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: () => false }) })
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Sicherung speichern' }).click()])
  const file = info.outputPath('sicherung.json'); await d.saveAs(file)
  const c = await browser.newContext({ baseURL: info.project.use.baseURL }); const p2 = await c.newPage()
  await p2.goto('./'); await ready(p2)
  await p2.evaluate(() => { location.hash = '#/einstellungen' })
  await p2.locator('input[type=file]').setInputFiles(file)
  await expect(p2.getByRole('status')).toContainText('Sicherung geladen')
  expect(await fact(p2, 'Antworten')).toBe(String(n))
  await c.close()
})

test('Eigene Karte anlegen, sie kommt zuerst dran', async ({ page }) => {
  await page.goto('./'); await ready(page)
  await page.evaluate(() => { location.hash = '#/eigene' })
  await page.getByLabel('Spanisch').fill('molar'); await page.getByLabel('Deutsch').fill('cool sein')
  await page.getByRole('button', { name: 'Karte anlegen' }).click()
  await expect(page.getByText('cool sein')).toBeVisible()
  await home(page); await page.getByText('Weiterlernen').click()
  await expect(page.locator('.run')).toContainText('molar')
})

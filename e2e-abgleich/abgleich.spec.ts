import { expect, test, type Page } from '@playwright/test'
import type { Store } from '../src/lib/store.ts'
import { ready } from '../e2e/hilfe.ts'
declare const store: Store
const login = (p: Page, who: string) => p.evaluate((userId) => store.login({ grant_type: 'demo', userId } as never), who)
const say = (p: Page, key: string, day: number, n = 1) => p.evaluate(async ([key, day, n]) => { for (let i = 0; i < n; i++) await store.answer(key, 'r', 3, Date.parse('2027-01-04T10:00:00') + day * 86400000 + i) }, [key, day, n] as const)
const sync = (p: Page) => p.evaluate(async () => { const ok = await store.syncNow(); await store.pull(); await store.reconcile(); return ok })
const state = (p: Page) => p.evaluate(async () => ({ n: await store.db.reviews.count(), stage: store.stage('saludos-001'), rows: (await store.db.reviews.toArray()).map((r) => r.id).sort().join(), m: store.milestones.size }))
const A = 'test-a@demo.local', B = 'test-b@demo.local'

test('zwei Geräte: Antwort kommt an, offline geht nichts verloren, fremdes Konto sieht nichts', async ({ browser }, info) => {
  const device = async () => { const c = await browser.newContext({ baseURL: info.project.use.baseURL }); const p = await c.newPage(); await p.goto('./'); await ready(p); return { c, p } }
  const [x, y, z] = [await device(), await device(), await device()]
  // Vor der Anmeldung gelernt: darf bei der Anmeldung nicht verschwinden
  await say(x.p, 'saludos-009', 0, 3)
  await login(x.p, A); await login(y.p, A); await login(z.p, B)
  expect((await state(x.p)).n, 'vor der Anmeldung Gelerntes bleibt').toBeGreaterThanOrEqual(3)
  await say(x.p, 'saludos-001', 0)
  expect(await sync(x.p)).toBe(true); await sync(y.p)
  const base = await state(x.p)
  expect((await state(y.p)).rows, 'Antwort vom iPhone ist auf dem MacBook').toBe(base.rows)
  // Beide offline, lernen gleichzeitig dasselbe Wort und verschiedene andere
  await x.c.setOffline(true); await y.c.setOffline(true)
  await Promise.all([say(x.p, 'saludos-001', 0, 5), say(y.p, 'saludos-001', 1, 5), say(x.p, 'saludos-002', 0, 10), say(y.p, 'saludos-003', 0, 10)])
  expect((await state(x.p)).n).toBe(base.n + 15); expect((await state(y.p)).n).toBe(base.n + 15)
  await x.c.setOffline(false); await y.c.setOffline(false)
  await sync(x.p); await sync(y.p); await sync(x.p)
  const [sx, sy] = [await state(x.p), await state(y.p)]
  expect(sx.n, 'alle Antworten beider Geräte').toBe(base.n + 30); expect(sy).toEqual(sx)
  expect(sx.stage, 'Tag 1 und Tag 2 von zwei Geräten zählen zusammen').toBe(1)
  // Neustart: alles noch da, weiter angemeldet
  await x.p.reload(); await ready(x.p)
  expect((await state(x.p)).rows).toBe(sx.rows)
  expect(await x.p.evaluate(() => store.loggedIn)).toBe(true)
  // Fremdes Konto
  await sync(z.p); expect((await state(z.p)).n, 'ein anderes Konto sieht nichts').toBe(0)
  for (const d of [x, y, z]) await d.c.close()
})

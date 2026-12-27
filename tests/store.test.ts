import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeAll, describe, expect, it } from 'vitest'
import { AppDB, type Review } from '../src/lib/db.ts'
import { initScheduler, progress, replay, TARGETS } from '../src/lib/learn.ts'
import { Store } from '../src/lib/store.ts'
import { makeBackup, parseBackup, restoreBackup } from '../src/lib/backup.ts'
import { ActiveTimer } from '../src/lib/timer.ts'

const DAY = 86400000
const T0 = new Date('2027-01-04T10:00:00').getTime()
let n = 0
const open = async (name = 'spanisch-app-test' + n++) => { const s = new Store(new AppDB(name, undefined)); await s.load(); return s }
beforeAll(initScheduler)

describe('Stufen', () => {
  it('steigen nur mit richtigen Antworten an zwei Tagen', async () => {
    const s = await open()
    await s.answer('x-001', 'r', 3, T0); await s.answer('x-001', 'r', 3, T0 + 3600000)
    expect(s.stage('x-001')).toBe(0)
    await s.answer('x-001', 'r', 2, T0 + DAY); expect(s.stage('x-001')).toBe(1)
    await s.answer('x-001', 'p', 1, T0 + DAY); await s.answer('x-001', 'p', 3, T0 + DAY); expect(s.stage('x-001')).toBe(1)
    await s.answer('x-001', 'p', 3, T0 + 2 * DAY); expect(s.stage('x-001')).toBe(2)
    await s.answer('x-001', 's', 2, T0 + 2 * DAY); expect(s.stage('x-001')).toBe(2)
    await s.answer('x-001', 's', 3, T0 + 2 * DAY); expect(s.stage('x-001')).toBe(3)
    expect(s.progress().words).toBe(1)
  })
  it('gehen nie zurück, auch der Balken nicht', async () => {
    const s = await open()
    for (const [d, dir] of [[0, 'r'], [1, 'r'], [1, 'p'], [2, 'p'], [2, 's']] as const) await s.answer('x-001', dir, 3, T0 + d * DAY)
    const before = s.progress().percent
    for (let i = 3; i < 20; i++) { await s.answer('x-001', 'p', 1, T0 + i * DAY); expect(s.progress().percent).toBe(before); expect(s.stage('x-001')).toBe(3) }
  })
  it('zählen Lektion, Verb und Sprechaufgabe', async () => {
    const s = await open()
    const ids = Array.from({ length: 20 }, (_, i) => `a1-01-${i}`)
    s.lessonExercises = (id) => (id === 'a1-01' ? ids : undefined); s.lessonOfExercise = (id) => (id.startsWith('a1-01-') ? 'a1-01' : undefined)
    for (const id of ids.slice(0, 15)) await s.answer(id, 'u', 3, T0)
    expect(s.stage('l:a1-01')).toBe(0)
    await s.answer(ids[15]!, 'u', 2, T0); expect(s.stage('l:a1-01')).toBe(3)
    for (const t of ['pres', 'indef', 'perf']) for (const d of [0, 1]) await s.answer(`v:tener:${t}`, d ? '1' : '0', 3, T0 + d * DAY)
    expect(s.stage('v:tener')).toBe(3)
    await s.answer('sp:saludos', 's', 3, T0)
    expect(s.progress()).toMatchObject({ lessons: 1, verbs: 1, speak: 1, words: 0 })
  })
})
it('Balken erreicht genau 100 Prozent', () => {
  const ms = [...Array(TARGETS.words)].map((_, i) => ({ id: '', key: `p-${i}`, stage: 3, at: 0 })).concat([...Array(56)].map((_, i) => ({ id: '', key: `l:${i}`, stage: 3, at: 0 })), [...Array(206)].map((_, i) => ({ id: '', key: `sp:${i}`, stage: 3, at: 0 })), [...Array(200)].map((_, i) => ({ id: '', key: `v:${i}`, stage: 3, at: 0 })))
  expect(progress(ms).percent).toBeCloseTo(100)
})

describe('Speicherung', () => {
  it('übersteht einen Neustart', async () => {
    const s = await open('spanisch-app-neustart')
    for (let i = 0; i < 30; i++) await s.answer(`x-${i}`, 'r', ((i % 4) + 1) as 1, T0 + i)
    s.db.close()
    const t = await open('spanisch-app-neustart')
    expect(await t.db.reviews.count()).toBe(30)
    expect(t.get('x-5', 'r')).toEqual(s.get('x-5', 'r'))
  })
  it('berechnet den Zustand aus den Antworten neu', async () => {
    const s = await open()
    for (let i = 0; i < 12; i++) await s.answer('x-001', i % 2 ? 'r' : 'p', ((i * 7) % 4 + 1) as 1, T0 + i * DAY * 0.7)
    const want = s.get('x-001', 'r')
    await s.db.cardState.clear(); s.states.clear(); await s.reconcile()
    expect(s.get('x-001', 'r')).toEqual(want)
    const rows = await s.db.reviews.where('key').equals('x-001').toArray()
    expect(replay(rows.filter((r) => r.dir === 'r').reverse())).toMatchObject({ n: want!.n, days: want!.days, due: want!.due, fsrs: want!.fsrs })
  })
  it('verliert beim gleichzeitigen Offline-Lernen nichts', async () => {
    const a = await open(), b = await open()
    await Promise.all([0, 1, 2, 3, 4].map((i) => a.answer('x-001', 'r', 3, T0 + i)))
    await b.answer('x-001', 'r', 3, T0 + DAY); await b.answer('y-001', 'p', 1, T0 + DAY)
    const rows = async (s: Store) => (await s.db.reviews.toArray()) as Review[]
    const [ra, rb] = [await rows(a), await rows(b)]
    await a.db.reviews.bulkPut(rb); await b.db.reviews.bulkPut(ra); await a.reconcile(); await b.reconcile()
    expect(await a.db.reviews.count()).toBe(7)
    expect(a.get('x-001', 'r')).toEqual(b.get('x-001', 'r'))
    // Tag 1 auf dem einen, Tag 2 auf dem anderen Gerät ergibt zusammen „erkannt“
    expect(a.stage('x-001')).toBe(1); expect(b.stage('x-001')).toBe(1)
  })
  it('kommt vom ersten Datenbankstand ohne Verlust in den heutigen', async () => {
    const old = new Dexie('spanisch-app-alt')
    old.version(1).stores({ reviews: 'id, key, at', milestones: 'id, key', sessions: 'id, start', reports: 'id, at', ownCards: 'id, at', cardState: 'id, key', settings: 'key' })
    await old.table('reviews').add({ id: '1', key: 'x-001', dir: 'r', grade: 3, at: T0, day: '2027-01-04' }); await old.table('milestones').add({ id: '2', key: 'l:a1-01', stage: 3, at: T0 }); old.close()
    const s = await open('spanisch-app-alt')
    expect(s.get('x-001', 'r')?.n).toBe(1); expect(s.progress().lessons).toBe(1)
  })
})
describe('Sicherung', () => {
  it('lässt sich vollständig zurückladen und ergänzt nur', async () => {
    const a = await open()
    for (let i = 0; i < 40; i++) await a.answer(`x-${i % 7}`, i % 2 ? 'r' : 'p', ((i % 4) + 1) as 1, T0 + i * DAY)
    await a.addOwn({ es: 'molar', de: 'cool sein', exEs: '', exDe: '' }); await a.report('x-1'); await a.saveSession({ id: 's', start: T0, ms: 5000 })
    const raw = JSON.stringify(await makeBackup(a.db))
    expect(raw).not.toMatch(/realmId|owner/)
    const b = await open()
    await b.answer('neu-001', 'r', 3, T0)
    await restoreBackup(b.db, parseBackup(raw)); await b.reconcile()
    expect(await b.db.reviews.count()).toBe(41); expect(b.get('neu-001', 'r')?.n).toBe(1)
    for (const [id, st] of a.states) expect(b.states.get(id)).toEqual(st)
    expect(b.progress()).toEqual(a.progress()); expect(b.own.size).toBe(1)
    expect(await restoreBackup(b.db, parseBackup(raw))).toBe(0)
  })
  it('weist fremde und beschädigte Dateien ab', () => {
    expect(() => parseBackup('x')).toThrow('keine Sicherung'); expect(() => parseBackup('{"app":"anders"}')).toThrow('keine Sicherung')
    expect(() => parseBackup(JSON.stringify({ app: 'spanisch-app', format: 1, reviews: [{ id: '1' }], milestones: [], sessions: [], reports: [], ownCards: [] }))).toThrow('beschädigt')
  })
})
it('zählt nur aktive Zeit', () => {
  const t = new ActiveTimer(0)
  t.touch(60000); t.tick(400000); expect(t.ms).toBe(180000)
  t.touch(400000); t.setHidden(true, 410000); t.setHidden(false, 900000); t.tick(905000); expect(t.ms).toBe(180000 + 10000 + 5000)
})

import 'fake-indexeddb/auto'
import { beforeAll, expect, it } from 'vitest'
import { AppDB } from '../src/lib/db.ts'
import { initScheduler } from '../src/lib/learn.ts'
import { Store } from '../src/lib/store.ts'
import { buildRound, type Step, type World } from '../src/lib/round.ts'
import type { Card, Lesson, Pack, VerbData } from '../src/lib/types.ts'
import data from '../content/verbs.json'
const verbs = data as unknown as VerbData[]
const card = (p: string, i: number): Card => ({ id: `${p}-${i}`, pack: p, level: 'A1', type: 'noun', es: `la ${p}${i}`, mark: 'la', de: 'x', hint: null, example: { es: 'E.', de: 'D.' }, region: null, checked: true })
const packs = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, order): Pack => ({ id, title: id, topic: 't', level: 'A1', order, version: 1, speakChecked: true, speak: { q: '¿?', de: '', words: ['x', 'y', 'z'], model: 'm', modelDe: 'm' }, cards: Array.from({ length: 20 }, (_, i) => card(id, i)) }))
const lessons = ['a1-01', 'a1-02', 'a1-03'].map((id, n) => ({ id, level: 'A1', n, title: id, short: id, exercises: Array.from({ length: 20 }, (_, i) => ({ id: `${id}-${i}`, t: 'gap', q: '___', de: '', answers: ['x'], why: '', checked: true })), speak: { pattern: '', de: '', examples: [] }, checked: true })) as unknown as Lesson[]
const byId = new Map(packs.flatMap((p) => p.cards).map((c) => [c.id, c]))
const DAY = 86400000
beforeAll(initScheduler)
it('läuft 60 Tage durch und bringt Wörter bis „gesprochen“', async () => {
  const s = new Store(new AppDB('spanisch-app-runde', undefined)); await s.load()
  s.lessonExercises = (id) => lessons.find((l) => l.id === id)?.exercises.map((e) => e.id); s.lessonOfExercise = (id) => lessons.find((l) => id.startsWith(l.id + '-'))?.id
  const w = (now: number, lastBefore: number): World => ({ packs, lessons, verbs, own: [], states: [...s.states.values()], get: s.get, stage: s.stage, cardById: (k) => byId.get(k), exerciseById: (k) => { const l = lessons.find((x) => k.startsWith(x.id + '-')); const ex = l?.exercises.find((e) => e.id === k); return l && ex ? { ex, lesson: l } : undefined }, tenseLesson: {}, now, lastBefore, today: new Date(now).toISOString().slice(0, 10) })
  let last = 0
  const count: Record<string, number> = {}
  for (let d = 0; d < 60; d++) {
    if (d > 30 && d < 40) continue
    let now = Date.parse('2027-01-04T10:00:00Z') + d * DAY
    for (let r = 0; r < 2; r++) {
      const steps = buildRound(w(now, last), r)
      expect(steps.length, `Tag ${d}`).toBeGreaterThan(3)
      const fresh = steps.filter((x) => x.k === 'intro').length
      if (d === 40 && r === 0) expect(fresh).toBe(0); else expect(fresh).toBeLessThanOrEqual(4)
      const once = steps.filter((x): x is Extract<Step, { k: 'card' }> => x.k === 'card' && !x.fresh).map((x) => x.card.id); expect(new Set(once).size).toBe(once.length)
      for (const x of steps) {
        now += 5000; count[x.k] = (count[x.k] ?? 0) + 1
        const g = (count[x.k]! % 9 === 0 ? 1 : 3) as 1 | 3
        if (x.k === 'card') await s.answer(x.card.id, x.dir, g, now); else if (x.k === 'ex') await s.answer(x.ex.id, 'u', g, now); else if (x.k === 'verb') await s.answer(`v:${x.verb.id}:${x.tense}`, String(x.p) as '0', g, now)
        else if (x.k === 'say') await s.answer(x.card.id, 's', g, now); else if (x.k === 'talk') await s.answer(x.key, 's', 3, now); else if (x.k === 'pattern') await s.answer('sp:' + x.lesson.id, 's', 3, now)
      }
      last = now
    }
  }
  const p = s.progress()
  expect(count.say).toBeGreaterThan(40)
  expect(p.words).toBeGreaterThan(40); expect(p.lessons).toBe(3); expect(p.speak).toBeGreaterThan(3)
}, 60000)

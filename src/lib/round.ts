import type { Card, Exercise, Lesson, Pack, SpeakTask, Tense, VerbData, VerbSentence } from './types.ts'
import type { CardState, Dir } from './db.ts'
import { recall, type Get } from './learn.ts'
import { NO_IMPERATIVE } from './verbs.ts'

export type Step =
  | { k: 'intro'; card: Card }
  | { k: 'card'; card: Card; dir: 'r' | 'p'; fresh?: boolean }
  | { k: 'write'; card: Card }
  | { k: 'rule'; lesson: Lesson }
  | { k: 'ex'; ex: Exercise; lesson: Lesson }
  | { k: 'verb'; verb: VerbData; tense: Tense; p: number; sentence?: VerbSentence; aloud?: boolean }
  | { k: 'say'; card: Card }
  | { k: 'shadow'; es: string; de: string; key: string }
  | { k: 'transform'; key: string; from: string; task: string; to: string }
  | { k: 'talk'; key: string; title: string; task: SpeakTask }
  | { k: 'pattern'; lesson: Lesson }

export interface World {
  packs: Pack[]
  lessons: Lesson[]
  verbs: VerbData[]
  own: Card[]
  /** Liste, kein Iterator: wird mehrmals durchlaufen */
  states: readonly CardState[]
  get: Get
  stage: (key: string) => number
  cardById: (key: string) => Card | undefined
  exerciseById: (key: string) => { ex: Exercise; lesson: Lesson } | undefined
  tenseLesson: Partial<Record<Tense, string>>
  now: number
  /** Zeitpunkt der letzten Antwort vor dieser Lerneinheit */
  lastBefore: number
  today: string
  pack?: string
  lesson?: string
}

const DAY = 86400000
const verbKey = (v: VerbData, t: Tense) => `v:${v.id}:${t}`
export const lessonStarted = (l: Lesson, get: Get, stage: World['stage']) => stage('l:' + l.id) === 3 || l.exercises.some((e) => get(e.id, 'u'))

/** Was am nötigsten ist: zuerst Fälliges nach Vergessenswahrscheinlichkeit, dann was heute noch nicht dran war. */
export function mostNeeded(w: World, keep: (s: CardState) => boolean): CardState[] {
  const all: { s: CardState; r: number; due: boolean }[] = []
  for (const s of w.states) if (keep(s)) all.push({ s, r: recall(s, w.now), due: s.due <= w.now })
  const startOfDay = w.now - 12 * 3600000
  return all.filter((x) => x.due || x.s.last < startOfDay).sort((a, b) => Number(b.due) - Number(a.due) || a.r - b.r).map((x) => x.s)
}

/** Deutsch→Spanisch beginnt, sobald Spanisch→Deutsch einmal saß. */
export const canProduce = (key: string, get: Get) => (get(key, 'r')?.days.length ?? 0) > 0 || !!get(key, 'p')

/** Das aktuelle Paket: das gewählte, sonst das erste mit neuen Wörtern. */
export function currentPack(w: Pick<World, 'packs' | 'get' | 'pack'>): Pack | undefined {
  const open = (p: Pack) => p.cards.some((c) => !w.get(c.id, 'r') && !w.get(c.id, 'p'))
  const chosen = w.packs.find((p) => p.id === w.pack)
  if (chosen && open(chosen)) return chosen
  return w.packs.find(open)
}
export function currentLesson(w: Pick<World, 'lessons' | 'stage' | 'lesson'>): Lesson | undefined {
  const open = (l: Lesson) => w.stage('l:' + l.id) < 3
  const chosen = w.lessons.find((l) => l.id === w.lesson)
  if (chosen && open(chosen)) return chosen
  return w.lessons.find(open)
}
export function currentVerb(w: Pick<World, 'verbs' | 'stage'>): VerbData | undefined {
  return w.verbs.find((v) => w.stage('v:' + v.id) < 3) ?? w.verbs[0]
}

export function openTenses(w: Pick<World, 'lessons' | 'get' | 'stage' | 'tenseLesson'>): Tense[] {
  const out: Tense[] = ['pres']
  const byId = new Map(w.lessons.map((l) => [l.id, l]))
  for (const [t, id] of Object.entries(w.tenseLesson) as [Tense, string][]) { const l = byId.get(id); if (l && lessonStarted(l, w.get, w.stage)) out.push(t) }
  return out
}
export const usablePersons = (v: VerbData, t: Tense): number[] => (t === 'ger' || t === 'part' ? [0] : t === 'imp' || t === 'impneg' ? (NO_IMPERATIVE.includes(v.id) ? [] : [1, 2, 3, 4, 5]) : [0, 1, 2, 3, 4, 5])

/** Verbformen: erst Fälliges, dann Neues beim aktuellen Verb, passende Sätze dazwischen. */
export function verbSteps(w: World, n: number, pick?: { verbs?: VerbData[]; tenses?: Tense[]; persons?: number[]; weak?: boolean; aloud?: boolean }): Step[] {
  const pool = pick?.verbs ?? w.verbs
  const tenses = pick?.tenses ?? openTenses(w)
  const okVerb = new Map(pool.map((v) => [v.id, v]))
  const okPerson = (p: number, t: Tense) => t === 'ger' || t === 'part' || !pick?.persons || pick.persons.includes(p)
  const out: Step[] = []
  const used = new Set<string>()
  const push = (verb: VerbData, tense: Tense, p: number) => {
    const id = `${verb.id}|${tense}|${p}`
    if (used.has(id) || !usablePersons(verb, tense).includes(p) || !okPerson(p, tense)) return false
    used.add(id)
    const sentence = !pick?.aloud ? verb.sentences.find((s) => s.t === tense && s.p === p) : undefined
    out.push({ k: 'verb', verb, tense, p, sentence, aloud: pick?.aloud })
    return true
  }
  const due = mostNeeded(w, (s) => { if (!s.key.startsWith('v:')) return false; const [, id, t] = s.key.split(':'); return okVerb.has(id!) && tenses.includes(t as Tense) })
  if (pick?.weak) due.sort((a, b) => b.err - a.err)
  const share = pick ? (pick.weak ? n : Math.ceil(n * 0.6)) : Math.ceil(n / 2)
  for (const s of due) { if (out.length >= share) break; const [, id, t] = s.key.split(':'); push(okVerb.get(id!)!, t as Tense, Number(s.dir)) }

  // Neues: Verben der Reihe nach, noch nicht sichere Zeiten zuerst
  const queue = pick?.verbs ? shuffle(pool, w.now) : pool.filter((v) => w.stage('v:' + v.id) < 3)
  const near = pick?.verbs ? queue : queue.slice(0, 4)
  for (const pass of [0, 1, 2]) {
    for (const v of near.length ? near : pool) {
      for (const t of tenses) {
        if (out.length >= n) return shuffle(out, w.now)
        const unseen = usablePersons(v, t).filter((p) => pass > 1 || !w.get(verbKey(v, t), String(p) as Dir))
        const withSentence = v.sentences.find((s) => s.t === t && unseen.includes(s.p) && !used.has(`${v.id}|${t}|${s.p}`))
        const p = withSentence && !pick?.aloud ? withSentence.p : unseen[Math.floor(rand(w.now + out.length * 7 + pass) * unseen.length)]
        if (p !== undefined) push(v, t, p)
      }
    }
  }
  return shuffle(out, w.now)
}

/* ---------- Zufall, wiederholbar für Tests ---------- */
export function rand(seed: number): number { let t = (seed + 0x6d2b79f5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export function shuffle<T>(xs: readonly T[], seed: number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(seed + i * 31) * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!] }
  return a
}

/** Sprechaufgabe: zuerst Wörter, denen nur noch das Sprechen fehlt, dann Aufgaben zu Paket oder Lektion. */
export function speaking(w: World, round: number, introduced: Card[]): Step[] {
  const ready = [...w.states].filter((s) => s.dir === 'p' && s.days.length >= 1 && w.stage(s.key) < 3 && !w.get(s.key, 's')?.good && w.get(s.key, 's')?.lastGrade !== 1)
    .sort((a, b) => b.days.length - a.days.length || a.last - b.last).map((s) => w.cardById(s.key)).filter((c): c is Card => !!c && !!c.example.es)
  const say: Step[] = ready.slice(0, 3).map((card) => ({ k: 'say', card }))
  const tasks: Step[] = []
  for (const p of w.packs) {
    if (w.stage('sp:' + p.id) >= 3 || !p.speakChecked) continue
    if (p.cards.filter((c) => (w.get(c.id, 'r')?.days.length ?? 0) > 0).length >= Math.min(12, p.cards.length)) tasks.push({ k: 'talk', key: 'sp:' + p.id, title: p.title, task: p.speak })
  }
  for (const l of w.lessons) if (w.stage('sp:' + l.id) < 3 && w.stage('l:' + l.id) >= 3) tasks.push({ k: 'pattern', lesson: l })
  if (tasks.length && (round % 2 === 1 || !say.length)) return [tasks[0]!]
  if (say.length) return say
  const trans = w.lessons.filter((l) => l.transform?.length && w.stage('l:' + l.id) >= 3)
  const l = trans[round % Math.max(1, trans.length)]
  if (l?.transform) { const i = round % l.transform.length; const t = l.transform[i]!; return [{ k: 'transform', key: `um:${l.id}:${i}`, ...t }] }
  return introduced.slice(0, 2).map((c) => ({ k: 'shadow', es: c.example.es, de: c.example.de, key: 'na:' + c.id }))
}

/** Eine Runde: Wiederholen, neue Wörter, Grammatik oder Verben, Sprechen. */
export function buildRound(w: World, round: number): Step[] {
  const known = new Map<string, Card>()
  const cardOf = (key: string) => known.get(key) ?? w.cardById(key)
  const isCard = (s: CardState) => (s.dir === 'r' || s.dir === 'p') && !!cardOf(s.key)
  // Wer Deutsch→Spanisch schon kann, braucht Spanisch→Deutsch nicht mehr extra
  const due = mostNeeded(w, (s) => isCard(s) && !(s.dir === 'r' && w.stage(s.key) >= 2))
  const overdue = due.filter((s) => s.due <= w.now).length
  const pause = w.lastBefore > 0 && w.now - w.lastBefore > 5 * DAY
  // Nach Pausen erst mehr Wiederholung, weniger Neues. Ohne Meldung.
  const calm = (pause && round < 3) || overdue > 60
  const nReview = calm ? 14 : 10
  const nNew = calm ? (round === 0 && pause ? 0 : 2) : round % 2 ? 3 : 4

  const steps: Step[] = []
  const taken = new Set<string>()
  // Neue Richtung: Wörter, die erkannt werden, aber noch nie gebildet wurden
  const produce = [...w.states].filter((s) => s.dir === 'r' && s.days.length > 0 && s.days[0]! < w.today && !w.get(s.key, 'p') && !!cardOf(s.key)).sort((a, b) => a.last - b.last).slice(0, 4)
  for (const s of produce) { taken.add(s.key); steps.push({ k: 'card', card: cardOf(s.key)!, dir: 'p' }) }
  // Im Test schon geschrieben, aber nie andersherum gefragt
  for (const s of w.states) if (s.dir === 'p' && !w.get(s.key, 'r') && steps.length < 6 && !taken.has(s.key) && cardOf(s.key)) { taken.add(s.key); steps.push({ k: 'card', card: cardOf(s.key)!, dir: 'r' }) }
  for (const s of due) {
    if (steps.length >= nReview) break
    if (taken.has(s.key)) continue
    taken.add(s.key)
    steps.push({ k: 'card', card: cardOf(s.key)!, dir: s.dir as 'r' | 'p' })
  }
  const review = shuffle(steps, w.now + round)
  // Gemischte Aufgaben aus alten Lektionen tauchen wieder auf
  const oldEx = mostNeeded(w, (s) => { if (s.dir !== 'u') return false; const e = w.exerciseById(s.key); return !!e && w.stage('l:' + e.lesson.id) >= 3 }).slice(0, 2)
  for (const s of oldEx) { const e = w.exerciseById(s.key)!; review.push({ k: 'ex', ex: e.ex, lesson: e.lesson }) }

  // Neue Wörter: eigene Karten zuerst, dann das aktuelle Paket
  const fresh: Card[] = w.own.filter((c) => !w.get(c.id, 'r') && !w.get(c.id, 'p')).slice(0, nNew)
  const p = currentPack(w)
  const from = p ? [p, ...w.packs.filter((x) => x !== p)] : []
  for (const x of from) for (const c of x.cards) { if (fresh.length >= nNew) break; if (!w.get(c.id, 'r') && !w.get(c.id, 'p')) fresh.push(c) }
  const intro: Step[] = [...fresh.map((card): Step => ({ k: 'intro', card })), ...shuffle(fresh, w.now).map((card): Step => ({ k: 'card', card, dir: 'r', fresh: true }))]

  // Grammatik und Verben im Wechsel
  const study: Step[] = []
  const lesson = currentLesson(w)
  if ((round % 2 === 0 || !w.verbs.length) && lesson) {
    if (!lessonStarted(lesson, w.get, w.stage)) study.push({ k: 'rule', lesson })
    study.push(...nextExercises(lesson, w.get, study.length ? 4 : 5).map((ex): Step => ({ k: 'ex', ex, lesson })))
  } else if (w.verbs.length) study.push(...verbSteps(w, 6))

  return [...review, ...intro, ...study, ...speaking(w, round, fresh)]
}

/** Übungen in der Reihenfolge der Lektion: erst nie Gelöstes, dann falsch Beantwortetes, dann der Rest. */
export function nextExercises(l: Lesson, get: Get, n: number): Exercise[] {
  const score = (e: Exercise) => { const s = get(e.id, 'u'); return !s ? 0 : !s.days.length ? 1 : s.err > 0 ? 2 : 3 }
  return l.exercises.map((e, i) => ({ e, i, s: score(e) })).sort((a, b) => a.s - b.s || (a.s === 3 ? (get(a.e.id, 'u')!.last - get(b.e.id, 'u')!.last) : a.i - b.i)).slice(0, n).map((x) => x.e)
}

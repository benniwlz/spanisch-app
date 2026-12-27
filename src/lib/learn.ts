import { DefaultScheduler, Rating } from 'ts-fsrs'
import type { CardState, Dir, Milestone, Review } from './db.ts'

const make = () => DefaultScheduler({ version: 'FSRS-7', desiredRetention: 0.9, learningSteps: ['10m'], relearningSteps: ['10m'], enableFuzz: false, maximumInterval: 730 })
type Scheduler = Awaited<ReturnType<typeof make>>
type FCard = ReturnType<Scheduler['newCard']>
let scheduler: Scheduler
export async function initScheduler() {
  scheduler ??= await make()
}
const RATING = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy } as const

export const stateId = (key: string, dir: Dir) => `${key}|${dir}`

/** Schreibt Date-Felder als Zahl und lässt die Zufallskennung weg, damit der Zustand auf jedem Gerät gleich ist. */
const pack = (c: FCard) => Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'cardId').map(([k, v]) => [k, v instanceof Date ? { t: v.getTime() } : v]))
const unpack = (c: Record<string, unknown>) => ({ cardId: '0', ...Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v && typeof v === 'object' && 't' in v ? new Date((v as { t: number }).t) : v])) }) as unknown as FCard

export function applyReview(prev: CardState | undefined, r: Review): CardState {
  const at = new Date(Math.max(r.at, prev?.last ?? 0))
  const card = prev?.fsrs ? unpack(prev.fsrs) : scheduler.newCard({ now: at })
  const next = scheduler.review({ card, grade: RATING[r.grade], now: at }).card
  const right = r.grade > 1
  const days = prev?.days ?? []
  return {
    id: stateId(r.key, r.dir), key: r.key, dir: r.dir,
    n: (prev?.n ?? 0) + 1,
    days: right && days.length < 2 && !days.includes(r.day) ? [...days, r.day] : days,
    good: (prev?.good ?? false) || r.grade >= 3,
    last: at.getTime(), lastGrade: r.grade,
    err: right ? Math.max(0, (prev?.err ?? 0) - 1) : 2,
    due: (next as unknown as { dueAt: Date }).dueAt.getTime(),
    fsrs: pack(next),
  }
}

/** Zustand aus allen Antworten neu berechnen. Die Reihenfolge der Ankunft spielt keine Rolle. */
export function replay(reviews: Review[]): CardState | undefined {
  return [...reviews].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1)).reduce<CardState | undefined>((s, r) => applyReview(s, r), undefined)
}

/** Wahrscheinlichkeit, dass die Antwort jetzt noch sitzt. */
export function recall(s: CardState, now: number): number {
  if (!s.fsrs) return 0
  const c = unpack(s.fsrs)
  return scheduler.model.forgettingCurve(c, Math.max(0, now - s.last) / 86400000)
}

/* ---------- Stufen ---------- */
export const STAGE_NAMES = ['neu', 'erkannt', 'gebildet', 'gesprochen'] as const
export type Get = (key: string, dir: Dir) => CardState | undefined

/** 0 neu, 1 erkannt, 2 gebildet, 3 gesprochen */
export function cardStage(key: string, get: Get): number {
  const two = (d: Dir) => (get(key, d)?.days.length ?? 0) >= 2
  if (!two('r') && !two('p')) return 0
  if (!two('p')) return 1
  if (!two('r')) return 0
  return get(key, 's')?.good ? 3 : 2
}

/** Ein Verb sitzt, wenn drei Zeiten an je zwei verschiedenen Tagen richtig waren. */
export const VERB_TENSES_NEEDED = 3
export function verbTenseSafe(key: string, get: Get): boolean {
  const days = new Set((['0', '1', '2', '3', '4', '5'] as Dir[]).flatMap((d) => get(key, d)?.days ?? []))
  return days.size >= 2
}
/** Eine Lektion ist abgeschlossen, wenn vier Fünftel der Übungen einmal richtig waren. */
export const LESSON_SHARE = 0.8
export const lessonDone = (exerciseIds: string[], get: Get) => exerciseIds.length > 0 && exerciseIds.filter((id) => (get(id, 'u')?.days.length ?? 0) > 0).length >= Math.ceil(exerciseIds.length * LESSON_SHARE)

/* ---------- Balken bis B2 ---------- */
export const TARGETS = { words: 3000, lessons: 56, speak: 206, verbs: 200 } as const
export const WEIGHTS = { words: 35, lessons: 25, speak: 25, verbs: 15 } as const
export const MARKS = [{ at: 20, name: 'A1' }, { at: 40, name: 'A2' }, { at: 70, name: 'B1' }] as const

export interface Progress { words: number; lessons: number; speak: number; verbs: number; percent: number }
export type Kind = 'word' | 'own' | 'lesson' | 'speak' | 'verb' | 'other'
export function kindOf(key: string): Kind {
  if (key.startsWith('sp:')) return 'speak'
  if (key.startsWith('l:')) return 'lesson'
  if (key.startsWith('v:')) return 'verb'
  if (key.startsWith('eigen-')) return 'own'
  if (key.includes(':')) return 'other'
  return 'word'
}
export function progress(milestones: Iterable<Milestone>): Progress {
  const p = { words: 0, lessons: 0, speak: 0, verbs: 0 }
  for (const m of milestones) {
    if (m.stage !== 3) continue
    const k = kindOf(m.key)
    if (k === 'word') p.words++
    else if (k === 'lesson') p.lessons++
    else if (k === 'speak') p.speak++
    else if (k === 'verb') p.verbs++
  }
  const share = (k: keyof typeof TARGETS) => (Math.min(p[k], TARGETS[k]) / TARGETS[k]) * WEIGHTS[k]
  return { ...p, percent: share('words') + share('lessons') + share('speak') + share('verbs') }
}

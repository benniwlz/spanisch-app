import type { Card, Exercise, Lesson, Level, Pack, ReadingText, Tense, VerbData } from './types.ts'
import { LEVELS } from './types.ts'

const load = <T,>(m: Record<string, unknown>) => Object.values(m) as T[]
const rawPacks = load<Pack>(import.meta.glob('../../content/packs/*.json', { eager: true, import: 'default' }))
const rawLessons = load<Lesson>(import.meta.glob('../../content/lessons/*.json', { eager: true, import: 'default' }))
const rawTexts = load<ReadingText>(import.meta.glob('../../content/texts/*.json', { eager: true, import: 'default' }))
const rawVerbs = load<VerbData[]>(import.meta.glob('../../content/verbs.json', { eager: true, import: 'default' }))

const lv = (l: Level) => LEVELS.indexOf(l)
/** Die App zeigt nur geprüfte Einträge. */
export const packs: Pack[] = rawPacks.map((p) => ({ ...p, cards: p.cards.filter((c) => c.checked) })).filter((p) => p.cards.length > 0).sort((a, b) => lv(a.level) - lv(b.level) || a.order - b.order)
export const lessons: Lesson[] = rawLessons.filter((l) => l.checked).map((l) => ({ ...l, exercises: l.exercises.filter((e) => e.checked) })).sort((a, b) => lv(a.level) - lv(b.level) || a.n - b.n)
export const texts: ReadingText[] = rawTexts.filter((t) => t.checked).sort((a, b) => lv(a.level) - lv(b.level) || a.id.localeCompare(b.id))
export const verbs: VerbData[] = (rawVerbs[0] ?? []).filter((v) => v.checked)

export const packById = new Map(packs.map((p) => [p.id, p]))
export const lessonById = new Map(lessons.map((l) => [l.id, l]))
export const verbById = new Map(verbs.map((v) => [v.id, v]))
export const cards: Card[] = packs.flatMap((p) => p.cards)
export const cardById = new Map(cards.map((c) => [c.id, c]))
export const exerciseById = new Map<string, { ex: Exercise; lesson: Lesson }>(lessons.flatMap((lesson) => lesson.exercises.map((ex) => [ex.id, { ex, lesson }] as const)))

/** Welche Lektion eine Zeit einführt. Vorher fragt die Lerneinheit sie nicht ab. */
export const TENSE_LESSON: Partial<Record<Tense, string>> = {
  ger: 'a2-01', perf: 'a2-02', part: 'a2-02', indef: 'a2-03', impf: 'a2-05', imp: 'a2-12',
  fut: 'b1-01', cond: 'b1-02', plus: 'b1-03', subjpres: 'b1-05', impneg: 'b1-09',
  subjimpf: 'b2-01', subjperf: 'b2-02', subjplus: 'b2-02', condperf: 'b2-04', futperf: 'b2-12',
}
export const TOPICS = ['Verben, Konnektoren, Redewendungen', 'Alltag und Zuhause', 'Essen, Trinken, Restaurant', 'Reisen, Verkehr, Unterkunft', 'Gefühle, Charakter, Meinung', 'Menschen, Familie, Beziehungen', 'Stadt, Einkaufen, Geld', 'Arbeit, Büro, Bewerbung', 'Freizeit, Sport, Kultur', 'Gesellschaft, Politik, Umwelt', 'Zeit, Zahlen, Mengen, Orte', 'Körper, Gesundheit, Arzt', 'Natur, Wetter, Tiere', 'Technik, Internet, Medien', 'Schule, Studium, Lernen']

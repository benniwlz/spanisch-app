import { cardById, exerciseById, lessons, packs, TENSE_LESSON, verbs } from '../lib/content.ts'
import { ownAsCard, store } from '../lib/store.ts'
import { today } from '../lib/text.ts'
import type { World } from '../lib/round.ts'

const PREF = 'spanisch-app:'
export const getPref = (k: string): string | undefined => { try { return localStorage.getItem(PREF + k) ?? undefined } catch { return undefined } }
export const setPref = (k: string, v: string) => { try { localStorage.setItem(PREF + k, v) } catch { /* privater Modus */ } }

const appStart = Date.now()
let before: number | undefined
export function world(now = Date.now()): World {
  // Letzte Antwort vor dem heutigen Start, für den sanften Einstieg nach Pausen
  before ??= store.lastReviewAt
  const own = [...store.own.values()].map(ownAsCard)
  const ownBy = new Map(own.map((c) => [c.id, c]))
  return {
    packs, lessons, verbs, own, states: [...store.states.values()], get: store.get, stage: store.stage,
    cardById: (k) => cardById.get(k) ?? ownBy.get(k), exerciseById: (k) => exerciseById.get(k),
    tenseLesson: TENSE_LESSON, now, lastBefore: before && appStart - before > 0 ? before : 0, today: today(now), pack: getPref('paket'), lesson: getPref('lektion'),
  }
}

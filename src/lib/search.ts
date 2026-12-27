import { cards, lessons, packById, verbs } from './content.ts'
import { store, ownAsCard } from './store.ts'
import { fold } from './text.ts'
import { accepted, conjugate, PERSON_SHORT, TENSES } from './verbs.ts'

export interface Hit { kind: 'Wort' | 'Verb' | 'Regel'; es?: string; title: string; sub: string; to: string }
let index: { f: string; words: string[]; hit: Hit; w: number }[] | undefined
let forms: Map<string, { verb: string; label: string; text: string }[]> | undefined

function build() {
  const add = (text: string, hit: Hit, w: number) => { const f = fold(text); index!.push({ f, words: f.split(' '), hit, w }) }
  index = []
  for (const c of cards) {
    const hit: Hit = { kind: 'Wort', es: c.es, title: c.es, sub: c.de, to: `/vokabeln/${c.pack}#${c.id}` }
    add(c.es, hit, 0); add(c.de, { ...hit, sub: `${c.de}, ${packById.get(c.pack)?.title ?? ''}` }, 1)
  }
  for (const v of verbs) { const hit: Hit = { kind: 'Verb', es: v.inf, title: v.inf, sub: v.de, to: `/verben/${v.id}` }; add(v.inf, hit, 0); add(v.de, hit, 1) }
  for (const l of lessons) { const hit: Hit = { kind: 'Regel', title: l.title, sub: `Grammatik ${l.level}`, to: `/grammatik/${l.id}` }; add(`${l.title} ${l.short}`, hit, 1); add(l.rule.join(' ').replace(/[*[\]]/g, ''), hit, 3) }
  forms = new Map()
  for (const v of verbs) for (const t of TENSES) conjugate(v, t.id).forEach((f, p) => {
    if (!f) return
    for (const a of accepted(f)) {
      const label = t.id === 'ger' || t.id === 'part' ? t.name : `${PERSON_SHORT[p]}, ${t.name}`
      const k = fold(a)
      const e = { verb: v.id, label, text: a }
      const x = forms!.get(k); if (x) x.push(e); else forms!.set(k, [e])
    }
  })
}
export function search(q: string): Hit[] {
  if (!index) build()
  const f = fold(q)
  if (f.length < 2) return []
  const scored: { hit: Hit; s: number }[] = []
  const own = [...store.own.values()].map(ownAsCard).filter((c) => fold(`${c.es} ${c.de}`).includes(f)).map((c): Hit => ({ kind: 'Wort', es: c.es, title: c.es, sub: c.de, to: '/eigene' }))
  for (const e of index!) {
    const s = e.f === f ? 0 : e.words.includes(f) ? 1 : e.f.startsWith(f) ? 2 : e.words.some((w) => w.startsWith(f)) ? 3 : f.length > 3 && e.f.includes(f) ? 5 : -1
    if (s >= 0) scored.push({ hit: e.hit, s: s * 4 + e.w + e.f.length / 1000 })
  }
  const found = (forms!.get(f) ?? []).slice(0, 12).map((x): Hit => ({ kind: 'Verb', es: x.text, title: x.text, sub: `${x.label} von ${x.verb}`, to: `/verben/${x.verb}` }))
  const seen = new Set<string>()
  return [...found.filter((x) => fold(x.title) !== fold(x.sub.split(' von ')[1] ?? '')), ...own, ...scored.sort((a, b) => a.s - b.s).map((x) => x.hit)].filter((h) => { const k = h.kind + h.title + h.to + (h.sub.includes(' von ') ? h.sub : ''); if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 60)
}

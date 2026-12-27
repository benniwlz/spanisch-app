// Prüft alle Inhalte: Aufbau, Kennungen, Dopplungen, Satzzeichen, gültige Lösungen. Läuft vor jedem Bau.
import fs from 'node:fs'
import type { Exercise, Lesson, Pack, ReadingText, VerbData } from '../src/lib/types.ts'
import { normalize, plain } from '../src/lib/text.ts'
import { conjugate, formText, TENSES } from '../src/lib/verbs.ts'
const errors: string[] = [], hints: string[] = []
const err = (w: string, m: string) => errors.push(`${w}: ${m}`)
const read = <T,>(d: string): T[] => (fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(`${d}/${f}`, 'utf8')) as T) : [])
const packs = read<Pack>('content/packs'), lessons = read<Lesson>('content/lessons'), texts = read<ReadingText>('content/texts')
const verbs: VerbData[] = JSON.parse(fs.readFileSync('content/verbs.json', 'utf8'))
const L = ['A1', 'A2', 'B1', 'B2']
const ids = new Set<string>()
const uniq = (id: string) => { if (ids.has(id)) err(id, 'Kennung doppelt'); ids.add(id) }

/** Satzzeichen: ¿ und ¡ paarweise, keine doppelten Leerzeichen, Satzende vorhanden */
function sentence(w: string, s: string, end = true, de = w.endsWith(' de')) {
  if (!s?.trim()) return err(w, 'Satz fehlt')
  const n = (c: string) => s.split(c).length - 1
  if (!de && n('¿') !== n('?')) err(w, `¿? unvollständig: ${s}`)
  if (!de && n('¡') !== n('!')) err(w, `¡! unvollständig: ${s}`)
  if (/ {2}|^ | $| [,.;:?!]/.test(s)) err(w, `Leerzeichen: „${s}“`)
  if (end && !/[.?!…]$/.test(s.replace(/["”»)]$/, ''))) err(w, `Satzende fehlt: ${s}`)
}
const words = (s: string) => normalize(s).split(' ').length

const seen = new Map<string, string>(), german = new Map<string, string[]>()
const verbForms = new Map<string, Set<string>>()
for (const v of verbs) verbForms.set(v.inf, new Set(TENSES.flatMap((t) => conjugate(v, t.id).flatMap((f) => (f ? [plain(formText(f)), ...f.alt.map(plain)] : [])))))
for (const p of packs) {
  uniq(p.id)
  if (!L.includes(p.level)) err(p.id, 'Niveau')
  if (p.cards.length !== 20) hints.push(`${p.id}: ${p.cards.length} Karten`)
  if (!p.speak || p.speak.words.length !== 3) err(p.id, 'Sprechaufgabe unvollständig')
  else { sentence(p.id + ' Frage', p.speak.q); sentence(p.id + ' Muster', p.speak.model); sentence(p.id + ' Muster de', p.speak.modelDe) }
  for (const c of p.cards) {
    uniq(c.id)
    if (!new RegExp(`^${p.id}-\\d{3}$`).test(c.id)) err(c.id, 'Kennung passt nicht zum Paket')
    const k = normalize(c.es)
    if (seen.has(k)) err(c.id, `„${c.es}“ gibt es schon in ${seen.get(k)}`); seen.set(k, c.id)
    german.set(normalize(c.de), [...(german.get(normalize(c.de)) ?? []), c.id])
    if (!c.de.trim()) err(c.id, 'Übersetzung fehlt')
    if (c.type === 'noun' && !/^(el|la|los|las) /.test(c.es)) err(c.id, `Artikel fehlt: ${c.es}`)
    if (c.mark && !c.es.includes(c.mark)) err(c.id, 'mark kommt nicht in es vor')
    sentence(c.id, c.example.es); sentence(c.id + ' de', c.example.de)
    if (words(c.example.es) > 10) err(c.id, `Satz zu lang (${words(c.example.es)}): ${c.example.es}`)
    // Enthält der Satz das Wort? Vergleich über den Wortstamm, Verben über ihre Formen
    const ex = plain(c.example.es)
    const main = plain(c.es).replace(/^(el|la|los|las|un|una) /, '').split(' ').filter((w) => !['de', 'la', 'el', 'a', 'algo', 'alguien', 'con', 'en', 'que', 'y'].includes(w))
    const hit = main.some((w) => ex.split(' ').some((x) => x.startsWith(w.slice(0, Math.max(3, w.length - 3))))) || [...(verbForms.get(c.es) ?? [])].some((f) => ` ${ex} `.includes(` ${f} `)) || main.length === 0
    if (!hit) hints.push(`${c.id}: „${c.es}“ im Satz? ${c.example.es}`)
  }
}
for (const [de, xs] of german) if (xs.length > 1) { const cs = xs.map((id) => packs.flatMap((p) => p.cards).find((c) => c.id === id)!); if (cs.filter((c) => c.hint).length < xs.length - 1) err(xs.join(', '), `gleiche Übersetzung „${de}“ ohne Abgrenzung im Hinweis`) }

function exercise(e: Exercise) {
  uniq(e.id)
  if (!e.why?.trim()) err(e.id, 'Erklärung fehlt')
  if (e.t === 'choice') {
    if (e.options.length < 2 || e.answer < 0 || e.answer >= e.options.length) err(e.id, 'Auswahl ungültig')
    if (new Set(e.options.map((o) => o.trim())).size !== e.options.length) err(e.id, 'Auswahl doppelt')
    return
  }
  if (!e.answers.length || e.answers.some((a) => !a.trim())) err(e.id, 'Lösung fehlt')
  if (e.answers.some((a) => /[{}()/|…]/.test(a))) err(e.id, 'Lösung enthält Platzhalter')
  if (e.t === 'gap') { if (e.q.split('___').length !== 2) err(e.id, 'genau eine Lücke nötig'); if (!e.de) err(e.id, 'Übersetzung fehlt') }
  if (e.t === 'order' || e.t === 'translate') for (const a of e.answers) sentence(e.id, a, /[.?!]$/.test(e.de))
  if (e.t === 'order') { const bag = (s: string) => normalize(s).split(' ').sort().join(' '); for (const a of e.answers) if (bag(a) !== bag(e.answers[0]!)) err(e.id, `Lösung hat andere Wörter: ${a}`); if (words(e.answers[0]!) < 3) err(e.id, 'zu wenige Wörter') }
}
for (const l of lessons) {
  uniq(l.id)
  if (l.exercises.length < 20) err(l.id, `nur ${l.exercises.length} Übungen`)
  if (l.examples.length < 6 || l.examples.length > 8) err(l.id, `${l.examples.length} Beispiele statt 6 bis 8`)
  if (!l.error?.wrong || !l.error?.right) err(l.id, 'typischer Fehler fehlt')
  if (!l.speak?.pattern || l.speak.examples.length < 2) err(l.id, 'Sprechaufgabe fehlt')
  const count = (t: string) => l.exercises.filter((e) => e.t === t).length
  for (const t of ['choice', 'gap', 'order', 'translate']) if (count(t) < 3) hints.push(`${l.id}: nur ${count(t)} × ${t}`)
  for (const x of [l.hero, ...l.examples]) sentence(l.id, x.es)
  const br = JSON.stringify(l); if (br.split('*').length % 2 === 0) err(l.id, 'ungerade Zahl von *')
  l.exercises.forEach(exercise)
}
const persons = new Set<string>()
for (const v of verbs) {
  uniq('verb:' + v.id)
  for (const s of v.sentences) {
    const f = conjugate(v, s.t)[s.p]
    if (!f) { err(v.id, `Satz ohne Form: ${s.es}`); continue }
    if (s.es.split('___').length !== 2) err(v.id, `Lücke fehlt: ${s.es}`)
    const k = `${v.id}|${s.t}|${s.p}`; if (persons.has(k)) err(v.id, `zwei Sätze zu ${k}`); persons.add(k)
    sentence(v.id, s.es.replace('___', formText(f)))
  }
}
for (const t of texts) {
  uniq('text:' + t.id)
  if (t.questions.length < 3) err(t.id, 'zu wenige Fragen')
  for (const l of t.lines) { sentence(t.id, l.es); if (!l.de) err(t.id, 'Übersetzung fehlt') }
  for (const q of t.questions) if (!q.options[q.answer] || !q.why) err(t.id, 'Frage ungültig')
}
const done = <T extends { checked: boolean }>(xs: T[]) => `${xs.filter((x) => x.checked).length} von ${xs.length} geprüft`
const cards = packs.flatMap((p) => p.cards)
if (process.argv.includes('--hinweise')) console.log(hints.join('\n'))
console.log(`Pakete ${packs.length}, Karten ${done(cards)}, Lektionen ${done(lessons)}, Übungen ${done(lessons.flatMap((l) => l.exercises))}, Verben ${done(verbs)}, Texte ${done(texts)}, Hinweise ${hints.length}`)
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} Fehler`); process.exit(1) }

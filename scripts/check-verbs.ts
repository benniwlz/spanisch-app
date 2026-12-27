// Vergleicht jede erzeugte Verbform mit der Datenbank in .vergleich/ (nicht eingecheckt).
import fs from 'node:fs'
import { accepted, conjugate } from '../src/lib/verbs.ts'
import type { Tense, VerbData } from '../src/lib/types.ts'
const verbs: VerbData[] = JSON.parse(fs.readFileSync('content/verbs.json', 'utf8'))
const dir = '.vergleich/verbos/verbs/'
const map: Partial<Record<Tense, [string, string]>> = {
  pres: ['indicativo', 'presente'], impf: ['indicativo', 'imperfecto'], indef: ['indicativo', 'preterito'], fut: ['indicativo', 'futuro'], cond: ['indicativo', 'condicional'],
  perf: ['indicativo', 'presentePerfecto'], plus: ['indicativo', 'pluscuamperfecto'], futperf: ['indicativo', 'futuroPerfecto'], condperf: ['indicativo', 'condicionalPerfecto'],
  subjpres: ['subjuntivo', 'presente'], subjimpf: ['subjuntivo', 'imperfecto'], subjperf: ['subjuntivo', 'presentePerfecto'], subjplus: ['subjuntivo', 'pluscuamperfecto'],
  imp: ['afirmativo', ''], impneg: ['negativo', ''],
}
const P = ['yo', 'tu', 'ud', 'nosotros', 'vosotros', 'uds']
let n = 0, diff = 0; const missing: string[] = []
for (const v of verbs) {
  let f = dir + v.inf + '.json'
  let bare = false
  if (!fs.existsSync(f) && v.inf.endsWith('se')) { f = dir + v.inf.slice(0, -2) + '.json'; bare = true }
  if (!fs.existsSync(f)) { missing.push(v.inf); continue }
  const d = JSON.parse(fs.readFileSync(f, 'utf8'))
  const cmp = (t: string, p: number, mine: string[], theirs: string) => {
    if (!theirs) return
    n++
    let ms = mine
    if (bare) ms = mine.map((m) => m.replace(/^(no )?(me|te|se|nos|os) /, '$1'))
    const ts = theirs.split(/,| o /).map((x: string) => x.trim())
    if (!ts.some((x) => ms.includes(x)) && !ts.some((x) => ms.map((m) => m.replace(/^no /, '')).includes(x.replace(/^no /, '')))) { diff++; console.log(`${v.inf}\t${t}\t${P[p]}\tApp: ${mine.join(' / ')}\tVergleich: ${theirs}`) }
  }
  for (const [t, [a, b]] of Object.entries(map) as [Tense, [string, string]][]) {
    if (bare && t === 'imp') continue
    const tab = b ? d[a]?.[b] : d[a]
    if (!tab) { if (v === verbs[0]) console.log('Feld fehlt', a, b, Object.keys(d), Object.keys(d[a] ?? {})); continue }
    conjugate(v, t).forEach((x, p) => { if (x) cmp(t, p, accepted(x), tab[P[p]!]) })
  }
  if (!bare) cmp('ger', 0, accepted(conjugate(v, 'ger')[0]!), d.gerundio)
  cmp('part', 0, accepted(conjugate(v, 'part')[0]!), d.participioPasado)
}
console.log(`${n} Formen verglichen, ${diff} Abweichungen, nicht in der Datenbank: ${missing.join(', ') || 'keine'}`)

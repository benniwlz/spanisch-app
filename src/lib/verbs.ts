import type { Tense, VerbData } from './types.ts'

export const PERSONS = ['yo', 'tú', 'él, ella, usted', 'nosotros', 'vosotros', 'ellos, ustedes'] as const
export const PERSON_SHORT = ['yo', 'tú', 'él', 'nosotros', 'vosotros', 'ellos'] as const

export const TENSES: { id: Tense; name: string; group: string }[] = [
  { id: 'pres', name: 'Präsens', group: 'Indikativ' },
  { id: 'perf', name: 'Perfecto', group: 'Indikativ' },
  { id: 'indef', name: 'Indefinido', group: 'Indikativ' },
  { id: 'impf', name: 'Imperfecto', group: 'Indikativ' },
  { id: 'plus', name: 'Pluscuamperfecto', group: 'Indikativ' },
  { id: 'fut', name: 'Futur', group: 'Indikativ' },
  { id: 'cond', name: 'Condicional', group: 'Indikativ' },
  { id: 'futperf', name: 'Futuro perfecto', group: 'Indikativ' },
  { id: 'condperf', name: 'Condicional perfecto', group: 'Indikativ' },
  { id: 'subjpres', name: 'Subjuntivo Präsens', group: 'Subjuntivo' },
  { id: 'subjimpf', name: 'Subjuntivo Imperfecto', group: 'Subjuntivo' },
  { id: 'subjperf', name: 'Subjuntivo Perfecto', group: 'Subjuntivo' },
  { id: 'subjplus', name: 'Subjuntivo Pluscuamperfecto', group: 'Subjuntivo' },
  { id: 'imp', name: 'Imperativ', group: 'Imperativ' },
  { id: 'impneg', name: 'Verneinter Imperativ', group: 'Imperativ' },
  { id: 'ger', name: 'Gerundio', group: 'Unveränderliche Formen' },
  { id: 'part', name: 'Partizip', group: 'Unveränderliche Formen' },
]
export const TENSE_NAME = Object.fromEntries(TENSES.map((t) => [t.id, t.name])) as Record<Tense, string>

/** Eine Form: Vorsatz (me, he, no), Stamm und gelb markierte Endung. alt sind weitere richtige Formen. */
export interface Form { pre: string; stem: string; end: string; alt: string[] }
export const formText = (f: Form) => f.pre + f.stem + f.end

const VOWELS = 'aeiouáéíóúü'
const strong = 'aeoáéíóú'
const ACC: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' }
const UNACC: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' }

/** Positionen der Silbenkerne (betonbarer Vokal je Silbe). */
export function nuclei(word: string): number[] {
  const out: number[] = []
  let i = 0
  while (i < word.length) {
    const c = word[i]!
    if (!VOWELS.includes(c)) { i++; continue }
    // stummes u in que, qui, gue, gui
    if (c === 'u' && i > 0 && 'qg'.includes(word[i - 1]!) && 'eiéí'.includes(word[i + 1] ?? '')) { i++; continue }
    let j = i
    while (j + 1 < word.length && VOWELS.includes(word[j + 1]!) && !(strong.includes(word[j]!) && strong.includes(word[j + 1]!))) j++
    let k = i
    for (let x = i; x <= j; x++) if (strong.includes(word[x]!)) { k = x; break } else k = x
    out.push(k)
    i = j + 1
  }
  return out
}

export function stressIndex(word: string): number {
  for (let i = 0; i < word.length; i++) if ('áéíóú'.includes(word[i]!)) return i
  const n = nuclei(word)
  if (n.length === 1) return n[0]!
  return /[aeiouns]$/.test(word) ? n[n.length - 2]! : n[n.length - 1]!
}

/** Hängt ein Pronomen an und setzt den Akzent, wenn die Betonung sonst wandern würde. */
export function attach(form: string, pron: string): string {
  const s = stressIndex(form)
  const joined = form + pron
  if (/[áéíóú]/.test(form)) {
    // dé + me = deme, está + te = estate: einsilbig oder endbetont wird der Akzent überflüssig
    const plain = form.replace(/[áéíóú]/g, (c) => UNACC[c]!) + pron
    return stressIndex(plain) === s ? plain : joined
  }
  if (stressIndex(joined) === s) return joined
  return joined.slice(0, s) + ACC[joined[s]!]! + joined.slice(s + 1)
}

const REFL = ['me', 'te', 'se', 'nos', 'os', 'se']

interface Base { inf: string; stem: string; cls: 'ar' | 'er' | 'ir'; refl: boolean }
export function base(v: VerbData): Base {
  const refl = v.inf.endsWith('se')
  const inf = refl ? v.inf.slice(0, -2) : v.inf
  const cls = inf.slice(-2).replace('í', 'i') as Base['cls']
  return { inf, stem: inf.slice(0, -2), cls, refl }
}

/** Schreibung an den Anlaut der Endung anpassen, damit der Laut gleich bleibt. */
function spell(stem: string, cls: string, end: string): string {
  const front = /^[eéií]/.test(end)
  if (cls === 'ar') {
    if (!front) return stem
    if (stem.endsWith('gu')) return stem.slice(0, -1) + 'ü'
    if (stem.endsWith('c')) return stem.slice(0, -1) + 'qu'
    if (stem.endsWith('g')) return stem + 'u'
    if (stem.endsWith('z')) return stem.slice(0, -1) + 'c'
    return stem
  }
  if (front) return stem
  if (stem.endsWith('gu')) return stem.slice(0, -1)
  if (stem.endsWith('g')) return stem.slice(0, -1) + 'j'
  if (/[aeiou]c$/.test(stem)) return stem.slice(0, -1) + 'zc'
  if (stem.endsWith('c')) return stem.slice(0, -1) + 'z'
  return stem
}

const lastIndexOfAny = (s: string, chars: string) => { for (let i = s.length - 1; i >= 0; i--) if (chars.includes(s[i]!)) return i; return -1 }
function swap(stem: string, from: string, to: string): string {
  const i = lastIndexOfAny(stem, from)
  return i < 0 ? stem : stem.slice(0, i) + to + stem.slice(i + 1)
}
function strongStem(v: VerbData, stem: string): string {
  switch (v.sc) {
    case 'ie': return stem.replace(/e(?=[^aeiou]*$)/, 'ie')
    case 'ue': return stem.startsWith('o') && stem.length <= 2 ? 'hue' + stem.slice(1) : stem.replace(/go(?=[^aeiou]*$)/, 'güe').replace(/o(?=[^aeiou]*$)/, 'ue')
    case 'uue': return swap(stem, 'u', 'ue')
    case 'i': return swap(stem, 'e', 'i')
    case 'í': return swap(stem, 'i', 'í')
    case 'ú': return swap(stem, 'u', 'ú')
    default: return stem
  }
}
/** Schwacher Wechsel der -ir-Verben: e→i, o→u (pidió, durmió, sintamos). */
function weakStem(v: VerbData, b: Base): string {
  if (b.cls !== 'ir') return b.stem
  if (v.sc === 'ie' || v.sc === 'i') return swap(b.stem, 'e', 'i')
  if (v.sc === 'ue') return swap(b.stem, 'o', 'u')
  return b.stem
}
const isUir = (b: Base) => b.cls === 'ir' && /[^gq]u$/.test(b.stem)
const isVowelStem = (b: Base) => b.cls !== 'ar' && /[aeo]$/.test(b.stem)

type Pair = [string, string]
const E = {
  pres: { ar: ['o', 'as', 'a', 'amos', 'áis', 'an'], er: ['o', 'es', 'e', 'emos', 'éis', 'en'], ir: ['o', 'es', 'e', 'imos', 'ís', 'en'] },
  impf: { ar: ['aba', 'abas', 'aba', 'ábamos', 'abais', 'aban'], er: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'] },
  indef: { ar: ['é', 'aste', 'ó', 'amos', 'asteis', 'aron'], er: ['í', 'iste', 'ió', 'imos', 'isteis', 'ieron'] },
  strong: ['e', 'iste', 'o', 'imos', 'isteis', 'ieron'],
  fut: ['é', 'ás', 'á', 'emos', 'éis', 'án'],
  cond: ['ía', 'ías', 'ía', 'íamos', 'íais', 'ían'],
  subj: { ar: ['e', 'es', 'e', 'emos', 'éis', 'en'], er: ['a', 'as', 'a', 'amos', 'áis', 'an'] },
  ra: ['ra', 'ras', 'ra', 'ramos', 'rais', 'ran'],
  se: ['se', 'ses', 'se', 'semos', 'seis', 'sen'],
} as const

const split = (s: string): Pair => { const i = s.indexOf('|'); return i < 0 ? [s, ''] : [s.slice(0, i), s.slice(i + 1)] }

function present(v: VerbData): Pair[] {
  if (v.forms?.pres) return v.forms.pres.map(split)
  const b = base(v)
  return E.pres[b.cls].map((end, p): Pair => {
    if (p === 0 && v.yo) return split(v.yo.includes('|') ? v.yo : v.yo.slice(0, -1) + '|' + v.yo.slice(-1))
    if (p === 3 || p === 4) return [b.stem, isVowelStem(b) && b.cls === 'ir' && p === 3 ? 'ímos' : end]
    let s = strongStem(v, b.stem)
    if (isUir(b)) s = b.stem + 'y'
    return [spell(s, b.cls, end), end]
  })
}

function indef(v: VerbData): Pair[] {
  if (v.forms?.indef) return v.forms.indef.map(split)
  const b = base(v)
  if (v.pret) return E.strong.map((e, p): Pair => [p === 2 && v.pret!.endsWith('c') ? v.pret!.slice(0, -1) + 'z' : v.pret!, p === 5 && v.pret!.endsWith('j') ? 'eron' : e])
  const ends = b.cls === 'ar' ? E.indef.ar : E.indef.er
  return ends.map((end, p): Pair => {
    if (b.cls === 'ar') return [spell(b.stem, 'ar', end), end]
    if (p === 2 || p === 5) {
      const y = isUir(b) || isVowelStem(b)
      return [weakStem(v, b), y ? end.replace(/^i/, 'y') : end]
    }
    if (isVowelStem(b)) return [b.stem, end.replace(/^i/, 'í')]
    return [b.stem, end]
  })
}

function subjPres(v: VerbData): Pair[] {
  if (v.forms?.subjpres) return v.forms.subjpres.map(split)
  const b = base(v)
  const ends = b.cls === 'ar' ? E.subj.ar : E.subj.er
  const pres = present(v)
  return ends.map((end, p): Pair => {
    if (b.cls !== 'ar' && v.yo) return [pres[0]![0], end]
    if (isUir(b)) return [b.stem + 'y', end]
    const s = p === 3 || p === 4 ? weakStem(v, b) : strongStem(v, b.stem)
    return [spell(s, b.cls, end), end]
  })
}

function subjImpf(v: VerbData, which: 'ra' | 'se'): Pair[] {
  const third = indef(v)[5]!
  const word = (third[0] + third[1]).slice(0, -3)
  return E[which].map((e, p): Pair => {
    const st = p === 3 ? word.slice(0, -1) + ACC[word.slice(-1)]! : word
    // Endung ab dem Themavokal gelb: habl|ara, tuv|iera
    const cut = third[0].length
    return [st.slice(0, cut), st.slice(cut) + e]
  })
}

export function participles(v: VerbData): string[] {
  if (v.pp) return v.pp
  const b = base(v)
  if (b.cls === 'ar') return [b.stem + '|ado']
  return [b.stem + (isVowelStem(b) ? '|ído' : '|ido')]
}
function gerund(v: VerbData): Pair {
  if (v.ger) return split(v.ger)
  const b = base(v)
  if (b.cls === 'ar') return [b.stem, 'ando']
  if (isUir(b) || isVowelStem(b)) return [b.stem, 'yendo']
  return [weakStem(v, b), 'iendo']
}

const HABER = {
  perf: ['he', 'has', 'ha', 'hemos', 'habéis', 'han'],
  plus: ['había', 'habías', 'había', 'habíamos', 'habíais', 'habían'],
  futperf: ['habré', 'habrás', 'habrá', 'habremos', 'habréis', 'habrán'],
  condperf: ['habría', 'habrías', 'habría', 'habríamos', 'habríais', 'habrían'],
  subjperf: ['haya', 'hayas', 'haya', 'hayamos', 'hayáis', 'hayan'],
  subjplus: ['hubiera', 'hubieras', 'hubiera', 'hubiéramos', 'hubierais', 'hubieran'],
} as const
const HUBIESE = ['hubiese', 'hubieses', 'hubiese', 'hubiésemos', 'hubieseis', 'hubiesen']

/** Formen einer Zeit. Sechs Personen; null, wo es keine Form gibt. Gerundio und Partizip: ein Eintrag. */
export function conjugate(v: VerbData, t: Tense): (Form | null)[] {
  if (v.id === 'haber' && (t === 'imp' || t === 'impneg')) return [null, null, null, null, null, null]
  const b = base(v)
  const pre = (p: number) => (b.refl ? REFL[p]! + ' ' : '')
  const mk = (pairs: Pair[], alts?: Pair[]): Form[] => pairs.map(([stem, end], p) => ({ pre: pre(p), stem, end, alt: alts ? [pre(p) + alts[p]![0] + alts[p]![1]] : [] }))
  switch (t) {
    case 'pres': return mk(present(v))
    case 'impf': return mk(v.forms?.impf ? v.forms.impf.map(split) : (b.cls === 'ar' ? E.impf.ar : E.impf.er).map((e): Pair => [b.stem, e]))
    case 'indef': return mk(indef(v))
    case 'fut':
    case 'cond': {
      const st = v.fut ?? b.inf.replace('í', 'i')
      return mk(E[t].map((e): Pair => [st, e]))
    }
    case 'subjpres': return mk(subjPres(v))
    case 'subjimpf': return mk(subjImpf(v, 'ra'), subjImpf(v, 'se'))
    case 'perf': case 'plus': case 'futperf': case 'condperf': case 'subjperf': case 'subjplus': {
      const pps = participles(v)
      const [ps, pe] = split(pps[0]!)
      return HABER[t].map((h, p) => {
        const auxs = t === 'subjplus' ? [h, HUBIESE[p]!] : [h]
        const all = auxs.flatMap((a) => pps.map((x) => `${pre(p)}${a} ${x.replace('|', '')}`))
        return { pre: `${pre(p)}${h} `, stem: ps, end: pe, alt: all.slice(1) }
      })
    }
    case 'ger': {
      const [s, e] = gerund(v)
      if (!b.refl) return [{ pre: '', stem: s, end: e, alt: [] }]
      const w = attach(s + e, 'se')
      return [{ pre: '', stem: s, end: w.slice(s.length), alt: [] }]
    }
    case 'part': {
      const pps = participles(v)
      const [s, e] = split(pps[0]!)
      return [{ pre: '', stem: s, end: e, alt: pps.slice(1).map((x) => x.replace('|', '')) }]
    }
    case 'impneg': {
      const sub = subjPres(v)
      return sub.map(([stem, end], p) => (p === 0 ? null : { pre: 'no ' + pre(p), stem, end, alt: [] }))
    }
    case 'imp': {
      if (v.forms?.imp) return [null, ...v.forms.imp.map((x) => { const [stem, end] = split(x); return { pre: '', stem, end, alt: [] } })]
      const sub = subjPres(v)
      const pres = present(v)
      const tu: Pair = v.tu ? [v.tu, ''] : [pres[2]![0], pres[2]![1]]
      const vos: Pair = [b.stem, { ar: 'ad', er: 'ed', ir: isVowelStem(b) ? 'íd' : 'id' }[b.cls]]
      const pairs: Pair[] = [tu, sub[2]!, sub[3]!, vos, sub[5]!]
      return [null, ...pairs.map(([stem, end], i): Form => {
        const p = i + 1
        if (!b.refl) return { pre: '', stem, end, alt: [] }
        let w = stem + end
        if (p === 3) w = attach(w.slice(0, -1), 'nos').replace(/^(.*)$/, '$1')
        else if (p === 4) w = b.cls === 'ir' ? b.stem + 'íos' : w.slice(0, -1) + 'os'
        else w = attach(w, REFL[p]!)
        const plain = (x: string) => x.replace(/[áéíóú]/g, (c) => UNACC[c]!)
        const cut = plain(w).startsWith(plain(stem)) ? stem.length : 0
        return { pre: '', stem: w.slice(0, cut), end: w.slice(cut), alt: [] }
      })]
    }
  }
}

/** Verben, deren Imperativ man im Alltag nicht braucht. Er steht in der Tabelle, wird aber nicht abgefragt. */
export const NO_IMPERATIVE = ['haber', 'poder', 'querer', 'costar', 'doler', 'caber', 'valer', 'nacer', 'crecer', 'faltar', 'parecer', 'aparecer', 'desaparecer', 'existir', 'depender', 'pertenecer', 'llover', 'soñar', 'necesitar']

export const accepted = (f: Form) => [formText(f), ...f.alt]

/* ---------- Muster und Erklärungen ---------- */

export type PatternId = 'stamm' | 'yo' | 'pret' | 'fut' | 'pp' | 'schreib' | 'eigen'
export const PATTERNS: { id: PatternId; name: string }[] = [
  { id: 'stamm', name: 'Stammwechsel' },
  { id: 'yo', name: 'Besondere Ich-Form' },
  { id: 'pret', name: 'Eigener Stamm im Indefinido' },
  { id: 'fut', name: 'Verkürzter Stamm im Futur' },
  { id: 'pp', name: 'Unregelmäßiges Partizip' },
  { id: 'schreib', name: 'Nur Schreibänderung' },
  { id: 'eigen', name: 'Eigenständig' },
]
const OWN = ['ser', 'ir', 'haber', 'estar', 'dar', 'ver', 'saber']
const isSpelling = (v: VerbData) => { const { inf } = base(v); return /(c|g|z)ar$|guar$|[gn]c?er$|gir$|guir$/.test(inf) && !/(tener|poner|venir)$/.test(inf) }
const isZc = (v: VerbData) => { const { inf } = base(v); return /[aeiou]c[ei]r$/.test(inf) && !v.yo }
export function patternsOf(v: VerbData): PatternId[] {
  if (!v.irregular) return []
  const out: PatternId[] = []
  if (OWN.includes(v.id)) out.push('eigen')
  if (v.sc) out.push('stamm')
  if ((v.yo && !OWN.includes(v.id)) || isZc(v)) out.push('yo')
  if (v.pret) out.push('pret')
  if (v.fut) out.push('fut')
  if (v.pp?.some((x) => !/(ado|ido|ído)$/.test(x))) out.push('pp')
  const b = base(v)
  if (isSpelling(v) || isUir(b) || (isVowelStem(b) && !v.pret)) out.push('schreib')
  return out
}

const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} und ${xs[xs.length - 1]}`)
/** Kurze Erklärung zu Verb und Zeit. *x* wird spanisch gesetzt. */
export function explain(v: VerbData, t: Tense, all: VerbData[]): string {
  const b = base(v)
  const like = (f: (o: VerbData) => boolean) => {
    const xs = all.filter((o) => o.id !== v.id && f(o)).slice(0, 3).map((o) => `*${o.inf}*`)
    return xs.length ? ` Genauso ${xs.length > 1 ? 'gehen' : 'geht'} ${list(xs)}.` : ''
  }
  const refl = b.refl ? ' Das Pronomen steht vor der Form.' : ''
  const own = v.forms?.[t]
  switch (t) {
    case 'pres': {
      if (own) return `*${b.inf}* hat hier eigene Formen. Am besten einzeln lernen.${refl}`
      const parts: string[] = []
      if (v.sc) {
        const c = { ie: 'e zu ie', ue: 'o zu ue', i: 'e zu i', uue: 'u zu ue', í: 'i zu í', ú: 'u zu ú' }[v.sc]
        parts.push(`Betont wird ${c}, außer bei *nosotros* und *vosotros*.${like((o) => o.sc === v.sc && !o.forms?.pres)}`)
      }
      if (v.yo) parts.push(`Besondere Ich-Form: *${v.yo.replace('|', '')}*.`)
      else if (isZc(v)) parts.push(`Die Ich-Form endet auf *-zco*.${like(isZc)}`)
      else if (isUir(b)) parts.push(`Vor den Endungen steht ein *y*, außer bei *nosotros* und *vosotros*.${like((o) => isUir(base(o)))}`)
      else if (/g[ei]r$/.test(b.inf)) parts.push('Vor *o* wird *g* zu *j*, damit der Laut gleich bleibt.')
      else if (/guir$/.test(b.inf)) parts.push('Vor *o* fällt das stumme *u* weg.')
      else if (/[^aeiou]cer$/.test(b.inf)) parts.push('Vor *o* wird *c* zu *z*.')
      return (parts.join(' ') || `Regelmäßige Endungen der Verben auf *-${b.cls}*.`) + refl
    }
    case 'indef': {
      if (own) return `*${b.inf}* hat hier eigene Formen${v.id === 'ser' ? ', genau dieselben wie *ir*' : v.id === 'ir' ? ', genau dieselben wie *ser*' : ''}.`
      if (v.pret) return `Der Stamm wird zu *${v.pret}-*, die Endungen tragen keinen Akzent.${v.pret.endsWith('j') ? ' Bei *ellos* steht *-eron*, nicht *-ieron*.' : ''}${like((o) => !!o.pret && o.pret.slice(-2) === v.pret!.slice(-2))}`
      if (b.cls === 'ir' && (v.sc === 'ie' || v.sc === 'i' || v.sc === 'ue')) return `Bei *él* und *ellos* wird ${v.sc === 'ue' ? 'o zu u' : 'e zu i'}, sonst ist alles regelmäßig.${like((o) => base(o).cls === 'ir' && !!o.sc && (o.sc === 'ue') === (v.sc === 'ue') && !o.forms?.indef)}`
      if (isUir(b) || isVowelStem(b)) return `Zwischen zwei Vokalen wird *i* zu *y*: *${formText(conjugate(v, 'indef')[2]!)}*, *${formText(conjugate(v, 'indef')[5]!)}*.`
      if (/car$/.test(b.inf)) return 'Vor *é* wird *c* zu *qu*, damit der k-Laut bleibt. Sonst regelmäßig.'
      if (/[^u]gar$|ugar$/.test(b.inf)) return 'Vor *é* wird *g* zu *gu*, damit der g-Laut bleibt. Sonst regelmäßig.'
      if (/zar$/.test(b.inf)) return 'Vor *é* wird *z* zu *c*. Der Laut bleibt gleich.'
      if (/guar$/.test(b.inf)) return 'Vor *é* wird *gu* zu *gü*, damit das *u* hörbar bleibt.'
      return `Regelmäßige Endungen der Verben auf *-${b.cls}*. Der Akzent bei *yo* und *él* ist wichtig.`
    }
    case 'impf': return own ? `Eines von nur drei unregelmäßigen Verben im Imperfecto: *ser*, *ir* und *ver*.` : `Regelmäßig. *yo* und *él* haben dieselbe Form.`
    case 'fut': case 'cond': return v.fut ? `Der Stamm wird zu *${v.fut}-*. Er gilt für Futur und Condicional.${like((o) => !!o.fut)}` : `Die Endungen hängen am ganzen Infinitiv: *${b.inf}*.`
    case 'perf': case 'plus': case 'futperf': case 'condperf': case 'subjperf': case 'subjplus': {
      const pps = participles(v)
      const irr = !/(ado|ido|ído)$/.test(pps[0]!)
      return `Form von *haber* und das Partizip *${pps[0]!.replace('|', '')}*. Es bleibt immer gleich.${irr ? ' Das Partizip ist unregelmäßig.' : ''}${pps[1] ? ` Auch *${pps[1].replace('|', '')}* ist richtig.` : ''}`
    }
    case 'subjpres': {
      if (own) return `*${b.inf}* hat im Subjuntivo einen eigenen Stamm.`
      if (v.yo) return `Kommt von der Ich-Form *${v.yo.replace('|', '')}*. Ihr Stamm bleibt in allen Personen.`
      if (isZc(v)) return 'Kommt von der Ich-Form auf *-zco*. Ihr Stamm bleibt in allen Personen.'
      if (b.cls === 'ir' && v.sc && v.sc !== 'i') return `Stammwechsel wie im Präsens, dazu ${v.sc === 'ue' ? 'o zu u' : 'e zu i'} bei *nosotros* und *vosotros*.`
      if (b.cls === 'ir' && v.sc === 'i') return 'Hier gilt e zu i in allen Personen.'
      return b.cls === 'ar' ? 'Verben auf *-ar* bekommen *e* in der Endung.' : `Verben auf *-${b.cls}* bekommen *a* in der Endung.`
    }
    case 'subjimpf': return `Kommt von der ellos-Form im Indefinido: *${formText(conjugate(v, 'indef')[5]!).replace(/^se /, '')}* ohne *-ron*, dazu *-ra*. Formen auf *-se* sind gleich richtig.`
    case 'imp': return v.tu ? `Die tú-Form ist kurz: *${b.refl ? attach(v.tu, 'te') : v.tu}*. Bei *vosotros* wird aus *-r* ein *-d*${b.refl ? ', das vor *os* wegfällt' : ''}.` : `Bei *tú* wie die er-Form im Präsens, bei *vosotros* ${b.refl ? 'fällt das *-d* vor *os* weg' : 'wird aus *-r* ein *-d*'}. Der Rest kommt vom Subjuntivo.`
    case 'impneg': return 'Verneint steht immer der Subjuntivo Präsens.'
    case 'ger': return v.ger || weakStem(v, b) !== b.stem || isUir(b) || isVowelStem(b) ? 'Hier ändert sich der Stamm oder die Schreibung.' : `Regelmäßig: *-${b.cls === 'ar' ? 'ando' : 'iendo'}*.`
    case 'part': return participles(v).some((x) => !/(ado|ido|ído)$/.test(x)) ? 'Unregelmäßig, gehört zur kurzen Liste zum Auswendiglernen.' : 'Regelmäßig gebildet.'
  }
}

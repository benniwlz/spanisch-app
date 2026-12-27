/** Antworten vergleichen: Groß- und Kleinschreibung, Satzzeichen und Leerzeichen zählen nicht. */
export function normalize(s: string): string {
  return s.normalize('NFC').toLowerCase().replace(/[’‘´`]/g, "'").replace(/[¿?¡!.,;:„“"«»()…–-]/g, ' ').replace(/\s+/g, ' ').trim()
}
/** Ohne Akzente. ñ bleibt ein eigener Buchstabe. */
export function plain(s: string): string {
  return normalize(s).replace(/[áàâ]/g, 'a').replace(/[éèê]/g, 'e').replace(/[íìî]/g, 'i').replace(/[óòô]/g, 'o').replace(/[úùûü]/g, 'u')
}
/** Für die Suche: auch ñ wie n. */
export const fold = (s: string) => plain(s).replace(/ñ/g, 'n').replace(/[äöüß]/g, (c) => ({ ä: 'a', ö: 'o', ü: 'u', ß: 'ss' })[c]!)

export type Verdict = 'richtig' | 'fast' | 'falsch'

/** Wortpaare, bei denen der Akzent ein anderes Wort ergibt. */
const PAIRS = new Set(['tu', 'el', 'mi', 'se', 'te', 'de', 'si', 'mas', 'esta', 'estas', 'solo', 'papa', 'aun'])
let otherForms: Set<string> = new Set()
/** Alle Verbformen der App, damit hablo statt habló als andere Form erkannt wird. */
export function setKnownForms(forms: Iterable<string>) { otherForms = new Set(forms) }

export function compare(input: string, answers: string[]): { verdict: Verdict; best: string } {
  const given = normalize(input)
  const best = answers[0] ?? ''
  if (!given) return { verdict: 'falsch', best }
  for (const a of answers) if (normalize(a) === given) return { verdict: 'richtig', best: a }
  for (const a of answers) {
    if (plain(a) !== plain(given)) continue
    const want = normalize(a).split(' ')
    const got = given.split(' ')
    const changesForm = want.some((w, i) => w !== got[i] && (otherForms.has(got[i]!) || (PAIRS.has(plain(got[i]!)) && PAIRS.has(plain(w)))))
    return { verdict: changesForm ? 'falsch' : 'fast', best: a }
  }
  // Beste Entsprechung für die Rückmeldung: die mit den meisten gemeinsamen Wörtern
  const g = new Set(plain(given).split(' '))
  const scored = answers.map((a) => ({ a, n: plain(a).split(' ').filter((w) => g.has(w)).length / plain(a).split(' ').length }))
  scored.sort((x, y) => y.n - x.n)
  return { verdict: 'falsch', best: scored[0]?.n ? scored[0].a : best }
}

export const today = (at = Date.now()): string => {
  const d = new Date(at)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const nf = (n: number) => n.toLocaleString('de-DE')
export function minutes(ms: number): string {
  const m = Math.round(ms / 60000)
  if (m < 1) return 'Unter einer Minute gelernt'
  if (m === 1) return '1 Minute gelernt'
  if (m < 60) return `${m} Minuten gelernt`
  const h = Math.floor(m / 60), r = m % 60
  return `${h} ${h === 1 ? 'Stunde' : 'Stunden'}${r ? ` ${r} ${r === 1 ? 'Minute' : 'Minuten'}` : ''} gelernt`
}

/** Steht die Lücke am Satzanfang, wird groß geschrieben. */
export const atStart = (before: string, form: string) => (/(^|[.?!…] )[¿¡]*$/.test(before) ? form.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : form)
/** Lücke füllen. Die Vorgabe in Klammern am Ende, etwa (tener), gehört nicht zum Satz. */
export function fillGap(q: string, form: string): string {
  const s = q.replace(/\s*\([^)]*\)\s*$/, '')
  const i = s.indexOf('___')
  return i < 0 ? s : s.slice(0, i) + atStart(s.slice(0, i), form) + s.slice(i + 3)
}

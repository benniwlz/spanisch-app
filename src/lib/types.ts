export type Level = 'A1' | 'A2' | 'B1' | 'B2'
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2']

export interface Card {
  id: string
  pack: string
  level: Level
  type: 'noun' | 'verb' | 'adj' | 'adv' | 'phrase' | 'other'
  es: string
  mark: string | null
  de: string
  hint: string | null
  alt?: string[]
  forms?: Record<string, string> | null
  example: { es: string; de: string }
  region: string | null
  checked: boolean
}

/** Freies Sprechen: eine Frage, drei Stichwörter, eine mögliche Antwort. */
export interface SpeakTask {
  q: string
  de: string
  words: string[]
  model: string
  modelDe: string
}

export interface Pack {
  id: string
  title: string
  topic: string
  level: Level
  order: number
  version: 1 | 2
  speak: SpeakTask
  speakChecked: boolean
  cards: Card[]
}

export type Exercise = { id: string; why: string; checked: boolean } & (
  | { t: 'choice'; q: string; de?: string; options: string[]; answer: number }
  | { t: 'gap'; q: string; de: string; answers: string[] }
  | { t: 'order'; de: string; extra?: string[]; answers: string[] }
  | { t: 'translate'; de: string; answers: string[] }
)

export interface Lesson {
  id: string
  level: Level
  n: number
  title: string
  short: string
  /** Absätze. *Wort* ist Spanisch, [x] darin wird gelb. */
  rule: string[]
  hero: { es: string; de: string }
  figure?: 'zeitlinie'
  tables?: { title?: string; head?: string[]; rows: string[][] }[]
  error: { text: string; wrong: string; right: string }
  examples: { es: string; de: string }[]
  exercises: Exercise[]
  transform?: { from: string; task: string; to: string }[]
  speak: { pattern: string; de: string; examples: string[] }
  checked: boolean
}

export interface TextQuestion { q: string; options: string[]; answer: number; why: string }
export interface ReadingText {
  id: string
  level: Level
  kind: 'lesen' | 'hoeren'
  title: string
  de: string
  /** Absätze oder Dialogzeilen; Dialogzeilen beginnen mit „Name: “. */
  lines: { es: string; de: string }[]
  questions: TextQuestion[]
  checked: boolean
}

export interface VerbSentence { es: string; de: string; t: Tense; p: number }
export type Tense =
  | 'pres' | 'impf' | 'indef' | 'fut' | 'cond' | 'perf' | 'plus' | 'futperf' | 'condperf'
  | 'subjpres' | 'subjimpf' | 'subjperf' | 'subjplus' | 'imp' | 'impneg' | 'ger' | 'part'

export interface VerbData {
  id: string
  /** Infinitiv, bei reflexiven Verben mit -se */
  inf: string
  de: string
  level: Level
  irregular: boolean
  /** Stammwechsel: ie, ue, i, uue (jugar), í (enviar), ú (continuar) */
  sc?: 'ie' | 'ue' | 'i' | 'uue' | 'í' | 'ú'
  /** Besondere Ich-Form, bestimmt auch den Subjuntivo */
  yo?: string
  /** Eigener Stamm im Indefinido */
  pret?: string
  fut?: string
  pp?: string[]
  ger?: string
  /** Kurzer Imperativ für tú */
  tu?: string
  /** Vollständig eigene Formen. | trennt Stamm und Endung. */
  forms?: Partial<Record<Tense, string[]>>
  sentences: VerbSentence[]
  checked: boolean
}

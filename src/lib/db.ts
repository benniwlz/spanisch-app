import Dexie, { type Table } from 'dexie'
import dexieCloud from 'dexie-cloud-addon'

/** r: Spanisch→Deutsch, p: Deutsch→Spanisch, s: gesprochen, u: Übung, n: nachgesprochen, 0–5: Person einer Verbform */
export type Dir = 'r' | 'p' | 's' | 'u' | 'n' | '0' | '1' | '2' | '3' | '4' | '5'
export type Grade = 1 | 2 | 3 | 4

/** Eine Zeile je Antwort. Wird nur ergänzt, nie geändert. */
export interface Review { id: string; key: string; dir: Dir; grade: Grade; at: number; day: string }
/** Eine Zeile je erreichter Stufe. Speist den Balken, wird nie gelöscht. */
export interface Milestone { id: string; key: string; stage: number; at: number }
export interface Session { id: string; start: number; ms: number }
export interface Report { id: string; key: string; at: number; note: string }
export interface OwnCard { id: string; es: string; de: string; exEs: string; exDe: string; at: number; gone?: number }
/** Nur lokal, jederzeit aus reviews neu berechenbar. */
export interface CardState {
  id: string; key: string; dir: Dir
  n: number
  /** Die ersten Tage mit richtiger Antwort, höchstens zwei */
  days: string[]
  good: boolean
  last: number
  lastGrade: Grade
  /** Offene Fehler: 2 nach „Nochmal“, sinkt mit jeder richtigen Antwort */
  err: number
  due: number
  fsrs: Record<string, unknown> | null
}
export interface Setting { key: string; value: unknown }

export const DB_NAME = 'spanisch-app'
export const CLOUD_URL: string | undefined = import.meta.env?.VITE_DEXIE_CLOUD_URL || undefined

export class AppDB extends Dexie {
  reviews!: Table<Review, string>
  milestones!: Table<Milestone, string>
  sessions!: Table<Session, string>
  reports!: Table<Report, string>
  ownCards!: Table<OwnCard, string>
  cardState!: Table<CardState, string>
  settings!: Table<Setting, string>

  constructor(name = DB_NAME, cloudUrl = CLOUD_URL) {
    super(name, { addons: [dexieCloud] })
    // Änderungen hier nur mit neuer Versionsnummer und Migrationstest.
    this.version(1).stores({
      reviews: 'id, key, at',
      milestones: 'id, key',
      sessions: 'id, start',
      reports: 'id, at',
      ownCards: 'id, at',
      cardState: 'id, key',
      settings: 'key',
    })
    if (cloudUrl) {
      this.cloud.configure({
        databaseUrl: cloudUrl,
        requireAuth: false,
        customLoginGui: true,
        socialAuth: false,
        // Name bleibt immer „spanisch-app“, auch wenn der Abgleich erst später dazukommt.
        nameSuffix: false,
        unsyncedTables: ['cardState', 'settings'],
        // Der kostenlose Tarif erlaubt 50 Abgleiche je 5 Minuten. Deshalb gebündelt, siehe store.ts.
        disableEagerSync: true,
      })
    }
  }
}

/**
 * Zufällige Kennungen, weltweit eindeutig. Bewusst ohne # am Anfang: Solche Kennungen löscht Dexie Cloud (Stand 4.4.16)
 * beim ersten Hochladen von Daten, die vor der Anmeldung entstanden sind. Siehe e2e-abgleich.
 */
let counter = 0
export function newId(at = Date.now()): string {
  const r = crypto.getRandomValues(new Uint32Array(3))
  return `${at.toString(36)}-${(counter++ % 1296).toString(36)}-${Array.from(r, (x) => x.toString(36)).join('')}`
}
/** Stufe im Speicher. Zwei Geräte dürfen dieselbe Stufe vermerken, gezählt wird sie einmal. */
export const markOf = (key: string, stage: number) => `${key}|${stage}`

import { markOf, type AppDB, type Milestone, type OwnCard, type Report, type Review, type Session } from './db.ts'

export interface Backup {
  app: 'spanisch-app'; format: 1; saved: string
  reviews: Review[]; milestones: Milestone[]; sessions: Session[]; reports: Report[]; ownCards: OwnCard[]
}
/** Ohne Kontofelder, damit die Datei keine E-Mail-Adresse enthält und auf jedem Konto passt. */
const clean = <T extends object>(rows: T[]): T[] => rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'owner' && k !== 'realmId' && !k.startsWith('$'))) as T)

export async function makeBackup(db: AppDB): Promise<Backup> {
  const [reviews, milestones, sessions, reports, ownCards] = await Promise.all([db.reviews.toArray(), db.milestones.toArray(), db.sessions.toArray(), db.reports.toArray(), db.ownCards.toArray()])
  return { app: 'spanisch-app', format: 1, saved: new Date().toISOString(), reviews: clean(reviews), milestones: clean(milestones), sessions: clean(sessions), reports: clean(reports), ownCards: clean(ownCards) }
}

const text = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length < 5000
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const id = (x: unknown): x is string => text(x) && /^[a-z0-9-]+$/.test(x)
const rowsOf = (d: Record<string, unknown>, k: string, ok: (r: Record<string, unknown>) => boolean) => {
  const rows = d[k]
  if (!Array.isArray(rows)) throw new Error('Diese Datei ist keine vollständige Sicherung.')
  for (const r of rows) if (!r || typeof r !== 'object' || !ok(r as Record<string, unknown>)) throw new Error('Die Sicherung ist beschädigt. Es wurde nichts geändert.')
  return rows
}
export function parseBackup(raw: string): Backup {
  let d: Record<string, unknown>
  try { d = JSON.parse(raw) as Record<string, unknown> } catch { throw new Error('Diese Datei ist keine Sicherung der App.') }
  if (!d || d.app !== 'spanisch-app' || d.format !== 1) throw new Error('Diese Datei ist keine Sicherung der App.')
  const dirs = ['r', 'p', 's', 'u', 'n', '0', '1', '2', '3', '4', '5']
  rowsOf(d, 'reviews', (r) => id(r.id) && text(r.key) && dirs.includes(r.dir as string) && [1, 2, 3, 4].includes(r.grade as number) && num(r.at) && text(r.day))
  rowsOf(d, 'milestones', (r) => id(r.id) && text(r.key) && num(r.stage) && num(r.at))
  rowsOf(d, 'sessions', (r) => id(r.id) && num(r.start) && num(r.ms))
  rowsOf(d, 'reports', (r) => id(r.id) && text(r.key) && num(r.at))
  rowsOf(d, 'ownCards', (r) => id(r.id) && text(r.es) && text(r.de) && num(r.at))
  return d as unknown as Backup
}
/** Ergänzt nur, was fehlt. Vorhandener Lernstand bleibt immer erhalten. */
export async function restoreBackup(db: AppDB, b: Backup): Promise<number> {
  return db.transaction('rw', db.reviews, db.milestones, db.sessions, db.reports, db.ownCards, async () => {
    let added = 0
    const merge = async <T extends { id: string }>(table: { toCollection: () => { primaryKeys: () => PromiseLike<string[]> }; bulkPut: (r: T[]) => PromiseLike<unknown> }, rows: T[]) => {
      const have = new Set(await table.toCollection().primaryKeys())
      const missing = clean(rows).filter((r) => !have.has(r.id))
      if (missing.length) await table.bulkPut(missing)
      added += missing.length
    }
    await merge(db.reviews, b.reviews)
    const have = new Set((await db.milestones.toArray()).map((m) => markOf(m.key, m.stage)))
    await merge(db.milestones, b.milestones.filter((m) => !have.has(markOf(m.key, m.stage))))
    await merge(db.sessions, b.sessions)
    await merge(db.reports, b.reports)
    await merge(db.ownCards, b.ownCards)
    return added
  })
}

export async function saveFile(name: string, content: string) {
  const file = new File([content], name, { type: 'application/json' })
  const touch = matchMedia('(pointer: coarse)').matches
  if (touch && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

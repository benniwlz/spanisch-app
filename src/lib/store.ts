import { useSyncExternalStore } from 'react'
import { AppDB, CLOUD_URL, markOf, newId, type CardState, type Dir, type Grade, type Milestone, type OwnCard, type Report, type Review, type Session } from './db.ts'
import { applyReview, cardStage, initScheduler, kindOf, lessonDone, progress, replay, stateId, verbTenseSafe, VERB_TENSES_NEEDED, type Get, type Progress } from './learn.ts'
import { today } from './text.ts'
import type { Card } from './types.ts'
import { makeBackup, restoreBackup, type Backup } from './backup.ts'

const SAFE = 'kopie-vor-anmeldung'

const newest = (xs: Iterable<CardState>) => { let m = 0; for (const s of xs) if (s.last > m) m = s.last; return m }
type LessonInfo = (id: string) => string[] | undefined

/** Hält den Lernstand im Speicher und schreibt jede Antwort sofort in die Datenbank. */
export class Store {
  db: AppDB
  states = new Map<string, CardState>()
  milestones = new Map<string, Milestone>()
  own = new Map<string, OwnCard>()
  sessions = 0
  lastReviewAt = 0
  version = 0
  /** Übungen einer Lektion, von außen gesetzt, damit die Lernlogik ohne Inhalte testbar bleibt. */
  lessonExercises: LessonInfo = () => undefined
  lessonOfExercise: (id: string) => string | undefined = () => undefined
  private subs = new Set<() => void>()
  private syncTimer: ReturnType<typeof setTimeout> | undefined

  constructor(db: AppDB) { this.db = db }

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  /** Antworten und Neuberechnung nie gleichzeitig. */
  private queue: Promise<unknown> = Promise.resolve()
  private inOrder<T>(f: () => Promise<T>): Promise<T> { const r = this.queue.then(f, f); this.queue = r.catch(() => undefined); return r }
  private changed() { this.version++; this.subs.forEach((f) => f()) }

  get: Get = (key, dir) => this.states.get(stateId(key, dir))
  stage = (key: string): number => {
    let s = 0
    for (const n of [1, 2, 3]) if (this.milestones.has(markOf(key, n))) s = n
    return s
  }

  async load() {
    await initScheduler()
    const [states, ms, own] = await Promise.all([this.db.cardState.toArray(), this.db.milestones.toArray(), this.db.ownCards.toArray()])
    this.states = new Map(states.map((s) => [s.id, s]))
    this.milestones = new Map(ms.map((m) => [markOf(m.key, m.stage), m]))
    this.own = new Map(own.filter((o) => !o.gone).map((o) => [ownKey(o), o]))
    await this.reconcile()
    this.lastReviewAt = newest(this.states.values())
    this.changed()
  }

  /** Eine Antwort: Zeile anhängen, Zustand und Stufen fortschreiben. Alles in einer Transaktion. */
  answer(key: string, dir: Dir, grade: Grade, at = Date.now()): Promise<Milestone[]> { return this.inOrder(() => this.doAnswer(key, dir, grade, at)) }
  private async doAnswer(key: string, dir: Dir, grade: Grade, at: number): Promise<Milestone[]> {
    const review: Review = { id: newId(at), key, dir, grade, at, day: today(at) }
    const state = applyReview(this.get(key, dir), review)
    this.states.set(state.id, state)
    const fresh = this.newMilestones(key, at)
    for (const m of fresh) this.milestones.set(markOf(m.key, m.stage), m)
    this.lastReviewAt = at
    await this.db.transaction('rw', this.db.reviews, this.db.cardState, this.db.milestones, async () => {
      await this.db.reviews.add(review)
      await this.db.cardState.put(state)
      if (fresh.length) await this.db.milestones.bulkPut(fresh)
    })
    this.changed()
    this.syncSoon()
    return fresh
  }

  /** Stufen, die nach dem jetzigen Stand erreicht, aber noch nicht vermerkt sind. */
  private newMilestones(key: string, at: number): Milestone[] {
    const out: Milestone[] = []
    const add = (k: string, stage: number) => { if (!this.milestones.has(markOf(k, stage))) out.push({ id: newId(at), key: k, stage, at }) }
    const kind = kindOf(key)
    if (kind === 'word' || kind === 'own') {
      const lesson = this.lessonOfExercise(key)
      if (lesson) {
        const ids = this.lessonExercises(lesson)
        if (ids && lessonDone(ids, this.get)) add('l:' + lesson, 3)
      } else for (let s = cardStage(key, this.get); s > 0; s--) add(key, s)
    } else if (kind === 'speak') {
      if (this.get(key, 's')?.good) add(key, 3)
    } else if (kind === 'verb') {
      // v:tener:indef: Zeit sicher (1), Verb sicher (3)
      if (verbTenseSafe(key, this.get)) add(key + '#', 1)
      const verb = key.split(':').slice(0, 2).join(':')
      const safe = [...this.milestones.values(), ...out].filter((m) => m.stage === 1 && m.key.startsWith(verb + ':')).length
      if (safe >= VERB_TENSES_NEEDED) add(verb, 3)
    }
    return out
  }

  /** Direkt als erreicht vermerken: Lektion nach der Einstufung, Text, bestandener Test. */
  async mark(key: string) {
    const m: Milestone = { id: newId(), key, stage: 3, at: Date.now() }
    if (this.milestones.has(markOf(key, 3))) return
    this.milestones.set(markOf(m.key, m.stage), m)
    await this.db.milestones.put(m)
    this.changed()
    this.syncSoon()
  }

  /**
   * Nach Abgleich oder Sicherung: Zustände, die nicht zu den Antworten passen, neu berechnen
   * und fehlende Stufen nachtragen. Vorhandene Stufen bleiben immer bestehen.
   */
  reconcile(): Promise<number> { return this.inOrder(() => this.doReconcile()) }
  private async doReconcile(): Promise<number> {
    const [ms, own] = await Promise.all([this.db.milestones.toArray(), this.db.ownCards.toArray()])
    for (const m of ms) this.milestones.set(markOf(m.key, m.stage), m)
    this.own = new Map(own.filter((o) => !o.gone).map((o) => [ownKey(o), o]))
    const counts = new Map<string, number>()
    for (const k of (await this.db.reviews.orderBy('key').keys()) as string[]) counts.set(k, (counts.get(k) ?? 0) + 1)
    const known = new Map<string, number>()
    for (const s of this.states.values()) known.set(s.key, (known.get(s.key) ?? 0) + s.n)
    const stale = [...counts].filter(([k, n]) => known.get(k) !== n).map(([k]) => k)
    if (stale.length) {
      const rows = await this.db.reviews.where('key').anyOf(stale).toArray()
      const groups = new Map<string, Review[]>()
      for (const r of rows) { const id = stateId(r.key, r.dir); const g = groups.get(id); if (g) g.push(r); else groups.set(id, [r]) }
      const next: CardState[] = []
      for (const g of groups.values()) { const s = replay(g); if (s) { next.push(s); this.states.set(s.id, s) } }
      const fresh: Milestone[] = []
      for (const k of stale) for (const m of this.newMilestones(k, Date.now())) { this.milestones.set(markOf(m.key, m.stage), m); fresh.push(m) }
      await this.db.transaction('rw', this.db.cardState, this.db.milestones, async () => {
        await this.db.cardState.bulkPut(next)
        if (fresh.length) await this.db.milestones.bulkPut(fresh)
      })
    }
    this.lastReviewAt = newest(this.states.values())
    this.changed()
    return stale.length
  }

  progress = (): Progress => progress(this.milestones.values())

  async saveSession(s: Session) { await this.db.sessions.put(s) }
  async report(key: string, note = '') {
    const r: Report = { id: newId(), key, at: Date.now(), note }
    await this.db.reports.add(r)
    this.syncSoon()
  }
  async addOwn(c: Pick<OwnCard, 'es' | 'de' | 'exEs' | 'exDe'>) {
    const o: OwnCard = { ...c, id: newId(), at: Date.now() }
    await this.db.ownCards.add(o)
    this.own.set(ownKey(o), o)
    this.changed()
    this.syncSoon()
  }
  async removeOwn(key: string) {
    const o = this.own.get(key)
    if (!o) return
    await this.db.ownCards.put({ ...o, gone: Date.now() })
    this.own.delete(key)
    this.changed()
    this.syncSoon()
  }

  /* ---------- Abgleich ---------- */
  /** Vor der Anmeldung eine lokale Kopie anlegen. Fehlt nach dem ersten Abgleich etwas, wird es ergänzt. */
  async login(hints?: Parameters<AppDB['cloud']['login']>[0]) {
    if (!(await this.db.settings.get(SAFE))) await this.db.settings.put({ key: SAFE, value: await makeBackup(this.db) })
    await this.db.cloud.login(hints)
    if (this.loggedIn) { await this.syncNow(); await this.heal() }
  }
  private healing: Promise<void> | undefined
  /** Die Kopie wird erst verworfen, wenn nach einem Abgleich nachweislich nichts fehlt. */
  private heal() { return (this.healing ??= this.doHeal().catch(() => undefined).finally(() => { this.healing = undefined })) }
  private async doHeal() {
    const safe = (await this.db.settings.get(SAFE))?.value as Backup | undefined
    if (!safe || !this.loggedIn || !this.db.cloud.persistedSyncState.value?.realms.includes(this.db.cloud.currentUserId)) return
    if (await restoreBackup(this.db, safe)) { await this.reconcile(); this.syncSoon(500) } else await this.db.settings.delete(SAFE)
  }
  get loggedIn() { return !!CLOUD_URL && !!this.db.cloud.currentUser.value?.isLoggedIn }
  /** Gebündelt: 20 Sekunden nach der letzten Antwort, sofort beim Beenden oder Verlassen. */
  syncSoon(ms = 20000) {
    if (!this.loggedIn) return
    clearTimeout(this.syncTimer)
    this.syncTimer = setTimeout(() => { void this.syncNow() }, ms)
  }
  async syncNow(): Promise<boolean> {
    if (!this.loggedIn || !navigator.onLine) return false
    clearTimeout(this.syncTimer)
    try { await this.db.cloud.sync({ purpose: 'push', wait: true }); return true } catch { return false }
  }
  startSync() {
    if (!CLOUD_URL) return
    this.db.cloud.events.syncComplete.subscribe(() => { void this.reconcile().then(() => this.heal()) })
    document.addEventListener('visibilitychange', () => { void (document.hidden ? this.syncNow() : this.pull()) })
    window.addEventListener('online', () => { void this.syncNow() })
  }
  async pull() { if (this.loggedIn && navigator.onLine) try { await this.db.cloud.sync({ purpose: 'pull', wait: true }) } catch { /* offline: später */ } }
}

export const ownKey = (o: OwnCard) => 'eigen-' + o.id
export const ownAsCard = (o: OwnCard): Card => ({ id: ownKey(o), pack: 'eigene', level: 'A1', type: 'other', es: o.es, mark: null, de: o.de, hint: null, example: { es: o.exEs, de: o.exDe }, region: null, checked: true })

export const store = new Store(new AppDB())
/** Neu zeichnen, sobald sich der Lernstand ändert. */
export const useStore = () => { useSyncExternalStore(store.subscribe, () => store.version); return store }

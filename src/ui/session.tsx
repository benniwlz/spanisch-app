import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Step } from '../lib/round.ts'
import type { Card } from '../lib/types.ts'
import { newId, type Dir, type Grade } from '../lib/db.ts'
import { cardById, exerciseById, lessonById, packById, verbById } from '../lib/content.ts'
import { kindOf, MARKS, STAGE_NAMES, TARGETS } from '../lib/learn.ts'
import { store, useStore } from '../lib/store.ts'
import { ActiveTimer } from '../lib/timer.ts'
import { stopSpeaking } from '../lib/audio.ts'
import { minutes, nf } from '../lib/text.ts'
import { go } from '../lib/router.ts'
import { Es, MiniFrame } from './base.tsx'
import { StepView } from './steps.tsx'

export interface Plan {
  title?: string
  /** Schritte der nächsten Runde. null beendet die Einheit. */
  round: (n: number) => Step[] | null
  /** Bei Tests: nichts wiederholen, am Ende das Ergebnis nennen */
  test?: { onDone?: (right: number, total: number, wrongKeys: string[]) => string | void }
  timed?: boolean
  words?: Card[]
  after?: string
}
interface Result { ms: number; seen: number; fresh: number; safe: string[]; right: number; total: number; note?: string }

export const stepKey = (s: Step): string => s.k === 'ex' ? s.ex.id : s.k === 'verb' ? `v:${s.verb.id}:${s.tense}:${s.p}` : s.k === 'intro' || s.k === 'card' || s.k === 'say' || s.k === 'write' ? s.card.id : s.k === 'rule' || s.k === 'pattern' ? s.lesson.id : s.key
const reportKey = (s: Step) => s.k === 'verb' ? `v:${s.verb.id}:${s.tense}:${s.p}${s.sentence ? ':satz' : ''}` : s.k === 'shadow' ? s.key.replace('na:', '') : stepKey(s)

export const Words = ({ cards }: { cards: Card[] }) => {
  const s = useStore()
  return <ul>{cards.map((c) => <li key={c.id} className="word"><MiniFrame stage={s.stage(c.id)} /><Es>{c.es}</Es></li>)}</ul>
}
export const Legend = () => <div className="legend">Der Rahmen schließt sich, je sicherer du wirst.<ul>{STAGE_NAMES.map((n, i) => <li key={n}><MiniFrame stage={i} silent /><span>{n}</span></li>)}</ul></div>

export function Session({ plan }: { plan: Plan }) {
  const [round, setRound] = useState(0)
  const [queue, setQueue] = useState<Step[]>(() => plan.round(0) ?? [])
  const [i, setI] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [reported, setReported] = useState<Set<string>>(new Set())
  const again = useRef(new Map<string, number>())
  const log = useRef({ start: Date.now(), id: newId(), seen: new Set<string>(), fresh: new Set<string>(), safe: [] as string[], right: 0, total: 0, wrong: [] as string[] })
  const timer = useRef(new ActiveTimer())
  const ended = useRef(false)

  const persist = useCallback(() => { timer.current.tick(); if (timer.current.ms > 3000) void store.saveSession({ id: log.current.id, start: log.current.start, ms: Math.round(timer.current.ms) }) }, [])
  useEffect(() => {
    const t = timer.current
    const touch = () => t.touch()
    const vis = () => { t.setHidden(document.hidden); if (document.hidden) persist() }
    const save = setInterval(persist, 30000)
    addEventListener('pointerdown', touch); addEventListener('keydown', touch); document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(save); removeEventListener('pointerdown', touch); removeEventListener('keydown', touch); document.removeEventListener('visibilitychange', vis); stopSpeaking(); persist(); void store.syncNow() }
  }, [persist])

  const finish = useCallback(() => {
    if (ended.current) return
    ended.current = true
    stopSpeaking()
    persist()
    void store.syncNow()
    const l = log.current
    const note = plan.test?.onDone?.(l.right, l.total, l.wrong) ?? undefined
    setResult({ ms: timer.current.ms, seen: l.seen.size, fresh: l.fresh.size, safe: l.safe, right: l.right, total: l.total, note: note || undefined })
    window.scrollTo(0, 0)
  }, [persist, plan])

  const step = queue[i]
  useEffect(() => { if (!step && !result) finish() }, [step, result, finish])

  const answer = useCallback((key: string, dir: Dir, grade: Grade) => {
    const l = log.current
    const k = kindOf(key)
    if ((k === 'word' && cardById.has(key)) || k === 'own') {
      const isNew = !store.get(key, 'r') && !store.get(key, 'p')
      if (isNew) l.fresh.add(key); else if (!l.fresh.has(key)) l.seen.add(key)
    }
    l.total++
    if (grade > 1) l.right++; else l.wrong.push(key)
    void store.answer(key, dir, grade).then((ms) => { for (const m of ms) if (m.stage === 3) l.safe.push(m.key) })
  }, [])
  const next = useCallback((repeat?: boolean) => {
    window.scrollTo(0, 0)
    let q = queue
    if (repeat && !plan.test && step) {
      const key = stepKey(step) + ('dir' in step ? step.dir : '')
      const n = again.current.get(key) ?? 0
      if (n < 2) {
        again.current.set(key, n + 1)
        // Später in derselben Runde noch einmal, nach drei anderen Aufgaben
        const at = Math.min(q.length, i + 4)
        q = [...q.slice(0, at), step, ...q.slice(at)]
        setQueue(q)
      }
    }
    if (i + 1 < q.length) return setI(i + 1)
    const more = plan.round(round + 1)
    if (!more?.length) return finish()
    again.current.clear()
    setRound(round + 1)
    setQueue(more)
    setI(0)
  }, [queue, i, round, plan, step, finish])

  const aside = useMemo(() => plan.words ?? [...new Map(queue.flatMap((s) => (s.k === 'card' || s.k === 'intro' || s.k === 'say' ? [[s.card.id, s.card] as const] : []))).values()], [plan.words, queue])
  if (result) return <End result={result} plan={plan} />
  if (!step) return null
  const rk = reportKey(step)
  return <>
    <main className="run">
      <div className="top">
        <button type="button" className="text" onClick={finish}>Beenden</button>
        {plan.title && <h1 className="wide-only">{plan.title}</h1>}
        <button type="button" className="text quiet" disabled={reported.has(rk)} onClick={() => { setReported(new Set(reported).add(rk)); void store.report(rk) }}>{reported.has(rk) ? 'Gemeldet' : 'Fehler melden'}</button>
      </div>
      <StepView key={`${round}-${i}`} step={step} answer={answer} next={next} timed={plan.timed} />
    </main>
    {aside.length > 0 && <aside className="aside" aria-label="Wörter in dieser Runde"><Words cards={aside} /><Legend /></aside>}
  </>
}

const label = (key: string): { text: string; es: boolean } | null => {
  const c = cardById.get(key)
  if (c) return { text: c.es, es: true }
  if (key.startsWith('v:')) { const v = verbById.get(key.slice(2)); return v ? { text: v.inf, es: true } : null }
  if (key.startsWith('l:')) { const l = lessonById.get(key.slice(2)); return l ? { text: l.title, es: false } : null }
  if (key.startsWith('eigen-')) { const o = store.own.get(key); return o ? { text: o.es, es: true } : null }
  if (key.startsWith('sp:')) { const id = key.slice(3); const p = packById.get(id) ?? lessonById.get(id); return p ? { text: `Sprechaufgabe: ${p.title}`, es: false } : null }
  const e = exerciseById.get(key)
  return e ? { text: e.lesson.title, es: false } : null
}

export function Bar({ percent }: { percent: number }) {
  // Abrunden, damit nie mehr angezeigt wird als erreicht. Unter 1 % eine Nachkommastelle.
  const shown = percent > 0 && percent < 1 ? Math.max(0.1, Math.floor(percent * 10) / 10).toLocaleString('de-DE') : String(Math.floor(percent + 1e-9))
  return <>
    <div className="between"><h2>Weg zu fließendem Spanisch</h2><span style={{ fontSize: '1.06rem', fontWeight: 500 }}>{shown} %</span></div>
    <div className="bar" role="img" aria-label={`${shown} Prozent bis B2 geschafft`}>
      <i className="fill" style={{ width: `${Math.min(100, percent)}%` }} />
      {MARKS.map((m) => <i key={m.name} className="tick" style={{ left: `${m.at}%`, background: percent > m.at ? 'var(--papier)' : undefined }} />)}
    </div>
    <div className="marks" aria-hidden="true">{MARKS.map((m) => <span key={m.name} style={{ left: `${m.at}%` }}>{m.name}</span>)}<span>B2</span></div>
  </>
}
export function Missing() {
  const p = useStore().progress()
  const rows: [string, number][] = [['Wörter', TARGETS.words - p.words], ['Grammatiklektionen', TARGETS.lessons - p.lessons], ['Verben', TARGETS.verbs - p.verbs], ['Sprechaufgaben', TARGETS.speak - p.speak]]
  return <dl className="missing">{rows.map(([n, v]) => <div key={n}><dt>{n}</dt><dd>{nf(Math.max(0, v))}</dd></div>)}</dl>
}

const words = (n: number) => `${n} ${n === 1 ? 'Wort' : 'Wörter'}`
function End({ result: r, plan }: { result: Result; plan: Plan }) {
  const p = useStore().progress()
  const parts = [r.seen ? `${words(r.seen)} wiederholt` : '', r.fresh ? (r.seen ? `${r.fresh} neue kennengelernt` : `${r.fresh} ${r.fresh === 1 ? 'neues Wort' : 'neue Wörter'} kennengelernt`) : ''].filter(Boolean)
  const safe = r.safe.map((k) => ({ k, l: label(k) })).filter((x) => x.l)
  return <main className="page end">
    <h1>{minutes(r.ms)}</h1>
    {parts.length > 0 && <p className="soft lead-text" style={{ marginTop: 8 }}>{parts.join(', ')}</p>}
    {plan.test && <><h2>Ergebnis</h2><p>{r.right} von {r.total} richtig</p>{r.note && <p className="soft">{r.note}</p>}</>}
    {safe.length > 0 && <><h2>Jetzt sicher</h2><ul className="safe">{safe.slice(0, 12).map(({ k, l }) => <li key={k}>{l!.es ? <Es>{l!.text}</Es> : <span style={{ fontSize: '1.06rem' }}>{l!.text}</span>}</li>)}</ul>{safe.length > 12 && <p className="soft">und {safe.length - 12} weitere</p>}</>}
    <div style={{ marginTop: 28 }}><Bar percent={p.percent} /></div>
    <h2 style={{ marginTop: 22 }}>Das fehlt noch</h2>
    <Missing />
    <div className="bottom"><button type="button" className="main" onClick={() => go(plan.after ?? '/', true)}>Fertig</button></div>
  </main>
}

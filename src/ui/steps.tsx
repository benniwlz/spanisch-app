import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Step } from '../lib/round.ts'
import { shuffle } from '../lib/round.ts'
import type { Dir, Grade } from '../lib/db.ts'
import { store, useStore } from '../lib/store.ts'
import { atStart, fillGap, compare, plain, type Verdict } from '../lib/text.ts'
import { accepted, conjugate, explain, formText, PERSONS, TENSE_NAME } from '../lib/verbs.ts'
import type { Card, Exercise } from '../lib/types.ts'
import { verbs } from '../lib/content.ts'
import { BigWord, Es, Frame, isTyping, Listen, Marked, MarkedWord, Record, Rich } from './base.tsx'
import { LessonBody } from './lesson-body.tsx'

/** Meldet eine Antwort. Gespeichert wird sofort, weiter geht es mit next. */
export interface StepProps { step: Step; answer: (key: string, dir: Dir, grade: Grade) => void; next: (again?: boolean) => void }
const GRADES: [Grade, string][] = [[1, 'Nochmal'], [2, 'Schwer'], [3, 'Gut'], [4, 'Leicht']]

function useKeys(on: (key: string) => boolean | void, active = true) {
  const f = useRef(on)
  f.current = on
  useEffect(() => {
    if (!active) return
    const h = (e: KeyboardEvent) => { if (isTyping(e) || e.repeat) return; if (f.current(e.key)) e.preventDefault() }
    addEventListener('keydown', h)
    return () => removeEventListener('keydown', h)
  }, [active])
}
/** Aufdecken und bewerten. Leertaste deckt auf, 1 bis 4 bewerten. */
function Reveal({ open, setOpen, label, onGrade }: { open: boolean; setOpen: (o: boolean) => void; label: string; onGrade: (g: Grade) => void }) {
  const done = useRef(false)
  const grade = (g: Grade) => { if (done.current) return; done.current = true; onGrade(g) }
  useKeys((k) => {
    if (!open && k === ' ') { setOpen(true); return true }
    if (open && '1234'.includes(k)) { grade(Number(k) as Grade); return true }
  })
  return <>
    {open ? <div className="grades" role="group" aria-label="Wie gut ging es?">{GRADES.map(([g, name]) => <button key={g} type="button" onClick={() => grade(g)}><kbd aria-hidden="true">{g}</kbd>{name}</button>)}</div>
      : <button type="button" className="main" style={{ minHeight: 60 }} onClick={() => setOpen(true)}>{label}</button>}
    <p className="keys">{open ? '1 bis 4 bewerten, L spielt den Ton ab.' : 'Leertaste deckt auf, L spielt den Ton ab.'}</p>
  </>
}
const Next = ({ label = 'Weiter', onClick, disabled }: { label?: string; onClick: () => void; disabled?: boolean }) => {
  useKeys((k) => { if ((k === ' ' || k === 'Enter') && !disabled && document.activeElement?.tagName !== 'BUTTON') { onClick(); return true } })
  return <button type="button" className="main" onClick={onClick} disabled={disabled}>{label}</button>
}

/** Verrät der Hinweis die Lösung, erscheint er erst nach dem Aufdecken. */
export function hintGivesAway(card: Card): boolean {
  if (!card.hint) return false
  const words = plain(card.es).split(' ').filter((w) => w.length > 3 && !['algo', 'alguien', 'para', 'como'].includes(w))
  const h = plain(card.hint)
  return words.some((w) => h.includes(w.slice(0, Math.max(4, w.length - 2)))) || /^(weiblich|männlich|gebeugt)/i.test(card.hint)
}
const Forms = ({ card }: { card: Card }) => card.forms ? <p className="tr">{Object.entries(card.forms).map(([k, v], i) => <span key={k}>{i > 0 && ', '}{k === 'plural' ? 'Plural' : k}: <Es className="inl">{v}</Es></span>)}</p> : null

function CardStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'card' | 'intro' }> }) {
  const { card } = step
  const s = useStore()
  const dir = step.k === 'card' ? step.dir : 'r'
  const [open, setOpen] = useState(step.k === 'intro')
  const [stage, setStage] = useState(() => s.stage(card.id))
  const giveaway = hintGivesAway(card)
  const showHint = card.hint && (open || (dir === 'p' && !giveaway))
  const spanish = dir === 'r' || open
  const grade = (g: Grade) => {
    answer(card.id, dir, g)
    // Der Rahmen schließt sich sichtbar, wenn eine Stufe erreicht ist
    setTimeout(() => {
      const now = store.stage(card.id)
      if (now > stage) { setStage(now); setTimeout(() => next(g === 1), 320) } else next(g === 1)
    }, 0)
  }
  return <>
    <Frame stage={stage}>
      {(open || dir === 'p') && <div className={open && dir === 'r' && step.k === 'card' ? 'show' : ''}>
        <p className="ask">{card.de}</p>
        {showHint && <p className="hint"><Rich text={card.hint!} /></p>}
      </div>}
      {spanish && <div className={`answer${dir === 'p' ? ' show' : ''}`}>
        <BigWord text={card.es}><MarkedWord es={card.es} mark={open ? card.mark : null} /></BigWord>
        {open && <Forms card={card} />}
        {card.example.es && <p lang="es" className="sentence">{card.example.es}</p>}
        {open && card.example.de && <p className="tr">{card.example.de}</p>}
        {open && card.region && <p className="tr"><Rich text={card.region} /></p>}
        <div className="tools"><Listen hotkey text={card.example.es ? `${card.es}. ${card.example.es}` : card.es} />{open && <Record text={card.example.es || card.es} />}</div>
      </div>}
    </Frame>
    {step.k === 'intro'
      ? <div className="stack"><Next onClick={() => next()} /><button type="button" className="text quiet" style={{ textAlign: 'center' }} onClick={() => { answer(card.id, 'r', 4); next() }}>Kenne ich schon</button></div>
      : <Reveal open={open} setOpen={setOpen} label={dir === 'p' ? 'Laut sagen, dann aufdecken' : 'Aufdecken'} onGrade={grade} />}
  </>
}

/* ---------- Tippen ---------- */
const ACCENTS = ['á', 'é', 'í', 'ó', 'ú', 'ü', 'ñ']
export function TypeField({ value, set, onEnter, disabled, label, long }: { value: string; set: (v: string) => void; onEnter: () => void; disabled?: boolean; label: string; long?: boolean }) {
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) ref.current?.focus() }, [])
  const insert = (c: string) => {
    const el = ref.current
    if (!el) return
    const a = el.selectionStart ?? value.length, b = el.selectionEnd ?? a
    set(value.slice(0, a) + c + value.slice(b))
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + 1, a + 1) })
  }
  const props = { ref, value, disabled, 'aria-label': label, lang: 'es', className: 'field', autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off', spellCheck: false, enterKeyHint: 'done' as const, onChange: (e: { target: { value: string } }) => set(e.target.value), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); onEnter() } } }
  return <div className="stack">
    {long ? <textarea rows={2} {...props} /> : <input type="text" {...props} />}
    {!disabled && <div className="accents" aria-label="Sonderzeichen">{ACCENTS.map((c) => <button key={c} type="button" lang="es" onPointerDown={(e) => e.preventDefault()} onClick={() => insert(c)}>{c}</button>)}</div>}
  </div>
}
export const VERDICT: Record<Verdict, string> = { richtig: 'Richtig', fast: 'Fast richtig, es fehlt nur ein Akzent', falsch: 'Noch nicht' }
const GRADE_OF: Record<Verdict, Grade> = { richtig: 3, fast: 2, falsch: 1 }

const Verdictbox = ({ v, solution, why, children }: { v: Verdict; solution?: string; why?: ReactNode; children?: ReactNode }) => <div className="verdict show" role="status">
  <h2>{VERDICT[v]}</h2>
  {solution && <p><Es className="solution">{solution}</Es></p>}
  {why && <p>{why}</p>}
  {children}
</div>

const TITLES: Record<Exercise['t'], string> = { choice: 'Was passt?', gap: 'Setz die passende Form ein', order: 'Bring die Wörter in die richtige Reihenfolge', translate: 'Übersetze ins Spanische' }
const Gapped = ({ q, fill }: { q: string; fill?: string }) => { const [a, ...b] = q.split('___'); return <>{a}{b.length > 0 && (fill ? <span className="mark">{atStart(a!, fill)}</span> : <span aria-label="Lücke">____</span>)}{b.join('___')}</> }

function ExerciseStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'ex' }> }) {
  const { ex, lesson } = step
  const [value, setValue] = useState('')
  const [picked, setPicked] = useState<number | null>(null)
  const [built, setBuilt] = useState<number[]>([])
  const [res, setRes] = useState<{ v: Verdict; best: string } | null>(null)
  const [own, setOwn] = useState(false)
  const seed = useMemo(() => Math.floor(Math.random() * 1e9), [ex.id])
  const options = useMemo(() => ex.t === 'choice' ? shuffle(ex.options.map((o, i) => ({ o, i })), seed) : [], [ex, seed])
  const words = useMemo(() => {
    if (ex.t !== 'order') return []
    const ws = ex.answers[0]!.replace(/[.,;:!?¿¡]/g, '').split(' ').map((w, i) => (i === 0 && !/^(Ana|Juan|Marta|Pedro|Luis|Carmen|Pablo|Lucía|Madrid|España|María|Javier|Elena)$/.test(w) ? w[0]!.toLowerCase() + w.slice(1) : w)).concat(ex.extra ?? [])
    const s = shuffle(ws, seed)
    return s.join(' ') === ws.join(' ') ? [...s].reverse() : s
  }, [ex, seed])

  const finish = (v: Verdict, best: string) => { if (res) return; setRes({ v, best }); answer(ex.id, 'u', GRADE_OF[v]) }
  const check = () => {
    if (res) return next(res.v === 'falsch' && !own)
    if (ex.t === 'order') { const r = compare(built.map((i) => words[i]).join(' '), ex.answers); finish(r.verdict === 'fast' ? 'richtig' : r.verdict, r.best) }
    else if (ex.t !== 'choice' && value.trim()) { const r = compare(value, ex.answers); finish(r.verdict, r.best) }
  }
  const solution = !res || ex.t === 'choice' ? undefined : ex.t === 'gap' ? fillGap(ex.q, res.best) : res.v === 'richtig' ? undefined : res.best
  const spoken = ex.t === 'choice' ? (ex.q.includes('___') ? fillGap(ex.q, ex.options[ex.answer]!) : '') : ex.t === 'gap' ? fillGap(ex.q, ex.answers[0]!) : ex.answers[0]!
  const ready = ex.t === 'choice' ? false : ex.t === 'order' ? built.length > 0 : value.trim().length > 0
  useKeys((k) => { if (ex.t === 'choice' && !res && Number(k) >= 1 && Number(k) <= options.length) { const o = options[Number(k) - 1]!; setPicked(o.i); finish(o.i === ex.answer ? 'richtig' : 'falsch', ex.options[ex.answer]!); return true } })
  return <>
    <div className="body">
      <p className="kicker">{lesson.short}</p>
      <h2>{TITLES[ex.t]}</h2>
      <div style={{ marginTop: 16 }}>
        {(ex.t === 'choice' || ex.t === 'gap') && (ex.t === 'choice' && !/___|¿|\*/.test(ex.q) && !ex.de ? <p className="ask">{ex.q}</p> : <p className="q" lang="es"><Gapped q={ex.q.replace(/\s*\([^)]*\)\s*$/, '')} fill={res ? (ex.t === 'choice' ? ex.options[ex.answer] : res.best) : undefined} /></p>)}
        {ex.t === 'gap' && /\([^)]*\)\s*$/.test(ex.q) && <p className="hint"><Es className="inl">{ex.q.match(/\(([^)]*)\)\s*$/)![1]}</Es></p>}
        {ex.t === 'order' || ex.t === 'translate' ? <p className="ask">{ex.de}</p> : ex.de && <p className="hint">{ex.de}</p>}
      </div>
      {ex.t === 'choice' && <div className="options">{options.map(({ o, i }) => <button key={i} type="button" lang="es" className={`es${res && i !== ex.answer && i !== picked ? ' off' : ''}`} disabled={!!res} onClick={() => { setPicked(i); finish(i === ex.answer ? 'richtig' : 'falsch', ex.options[ex.answer]!) }}>
        <span>{o}</span>{res && i === ex.answer ? <span className="tag" lang="de">richtig</span> : res && i === picked ? <span className="tag" lang="de">deine Wahl</span> : null}</button>)}</div>}
      {ex.t === 'order' && <>
        <div className="built" aria-label="Dein Satz" lang="es">{built.map((w, i) => <button key={i} type="button" disabled={!!res} onClick={() => setBuilt(built.filter((_, j) => j !== i))}>{words[w]}</button>)}</div>
        {!res && <div className="chips" lang="es">{words.map((w, i) => <button key={i} type="button" disabled={built.includes(i)} onClick={() => setBuilt([...built, i])}>{w}</button>)}</div>}
      </>}
      {(ex.t === 'gap' || ex.t === 'translate') && <div style={{ marginTop: 20 }}><TypeField label="Deine Antwort" value={value} set={setValue} onEnter={check} disabled={!!res} long={ex.t === 'translate'} /></div>}
      {res && <Verdictbox v={own ? 'richtig' : res.v} solution={own ? undefined : solution} why={<Rich text={ex.why} />}>
        <div className="tools">{spoken && <Listen hotkey text={spoken} />}
          {ex.t === 'translate' && res.v === 'falsch' && !own && <button type="button" className="tool" onClick={() => { setOwn(true); answer(ex.id, 'u', 3) }}>Meine Antwort stimmt auch</button>}</div>
      </Verdictbox>}
    </div>
    <div className="bottom">{res ? <Next onClick={() => next(res.v === 'falsch' && !own)} /> : ex.t !== 'choice' && <button type="button" className="main" disabled={!ready} onClick={check}>Prüfen</button>}</div>
  </>
}

function VerbStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'verb' }> }) {
  const { verb, tense, p, sentence, aloud } = step
  const form = conjugate(verb, tense)[p]!
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(false)
  const [res, setRes] = useState<{ v: Verdict; best: string } | null>(null)
  const who = tense === 'ger' || tense === 'part' ? '' : PERSONS[p]!
  const key = `v:${verb.id}:${tense}`
  const answers = useMemo(() => {
    const base = accepted(form)
    if (tense === 'impneg') return base.flatMap((a) => [a, a.replace(/^no /, '')])
    // „levántate“ und bei der Umschreibung mit Personalpronomen auch „yo hablo“
    return who ? base.flatMap((a) => [a, ...who.split(', ').map((w) => `${w} ${a}`)]) : base
  }, [verb, tense, p])
  const check = () => {
    if (res) return next(res.v === 'falsch')
    if (!value.trim()) return
    const r = compare(value, answers)
    setRes({ v: r.verdict, best: formText(form) })
    answer(key, String(p) as Dir, GRADE_OF[r.verdict])
  }
  const head = <>
    <div className="verb-head"><BigWord text={verb.inf}>{verb.inf}</BigWord><span className="soft">{verb.de}</span></div>
    <p className="ask" style={{ marginTop: 18 }}>{who && <><Es>{who}</Es>, </>}{TENSE_NAME[tense]}</p>
  </>
  if (aloud) return <>
    <Frame stage={3} label="Verbform">
      {head}
      {!open && <Countdown seconds={6} />}
      {open && <div className="answer show"><BigWord text={formText(form)}>{form.pre}{form.stem}<span className="mark big">{form.end}</span></BigWord><p className="tr"><Rich text={explain(verb, tense, verbs)} /></p><div className="tools"><Listen hotkey text={formText(form)} /></div></div>}
    </Frame>
    <Reveal open={open} setOpen={setOpen} label="Laut sagen, dann aufdecken" onGrade={(g) => { answer(key, String(p) as Dir, g); next(g === 1) }} />
  </>
  return <>
    <div className="body">
      {head}
      {sentence && <div style={{ marginTop: 22 }}><p className="q" lang="es"><Gapped q={sentence.es} fill={res ? formText(form) : undefined} /></p><p className="hint">{sentence.de}</p></div>}
      <div style={{ marginTop: 20 }}><TypeField label={`${verb.inf}, ${who}, ${TENSE_NAME[tense]}`} value={value} set={setValue} onEnter={check} disabled={!!res} /></div>
      {res && <Verdictbox v={res.v} why={<Rich text={explain(verb, tense, verbs)} />}>
        <p style={{ order: -1, marginTop: 8 }}><Es className="solution">{form.pre}{form.stem}{form.end && <span className="mark">{form.end}</span>}</Es></p>
        <div className="tools"><Listen hotkey text={sentence ? fillGap(sentence.es, formText(form)) : formText(form)} /></div>
      </Verdictbox>}
    </div>
    <div className="bottom">{res ? <Next onClick={() => next(res.v === 'falsch')} /> : <button type="button" className="main" disabled={!value.trim()} onClick={check}>Prüfen</button>}</div>
  </>
}

/** Test: Deutsch lesen, Spanisch schreiben. */
function WriteStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'write' }> }) {
  const { card } = step
  const [value, setValue] = useState('')
  const [res, setRes] = useState<{ v: Verdict; best: string } | null>(null)
  const check = () => {
    if (res) return next()
    const r = compare(value, [card.es, ...(card.alt ?? [])])
    setRes({ v: r.verdict, best: r.best })
    answer(card.id, 'p', GRADE_OF[r.verdict])
  }
  return <>
    <div className="body"><p className="ask">{card.de}</p>{card.hint && (res || !hintGivesAway(card)) && <p className="hint"><Rich text={card.hint} /></p>}
      <div style={{ marginTop: 20 }}><TypeField label="Auf Spanisch" value={value} set={setValue} onEnter={check} disabled={!!res} /></div>
      {res && <Verdictbox v={res.v} solution={card.es}><p className="sentence" lang="es" style={{ marginTop: 10 }}>{card.example.es}</p><p className="hint">{card.example.de}</p><div className="tools"><Listen hotkey text={card.es} /></div></Verdictbox>}</div>
    <div className="bottom">{res ? <Next onClick={() => next()} /> : <button type="button" className="main" onClick={check}>{value.trim() ? 'Prüfen' : 'Weiß ich nicht'}</button>}</div>
  </>
}

/** Restsekunden als Zahl, ohne laufende Bewegung. */
function Countdown({ seconds, onEnd }: { seconds: number; onEnd?: () => void }) {
  const [left, setLeft] = useState(seconds)
  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    const t0 = Date.now()
    const t = setInterval(() => { const l = Math.max(0, seconds - Math.floor((Date.now() - t0) / 1000)); setLeft(l); if (l === 0) { clearInterval(t); end.current?.() } }, 250)
    return () => clearInterval(t)
  }, [seconds])
  return <p className="hint" role="timer">{left > 0 ? `Noch ${left} ${left === 1 ? 'Sekunde' : 'Sekunden'}` : 'Zeit um. Sag es trotzdem zu Ende.'}</p>
}

function SayStep({ step, answer, next, timed }: StepProps & { step: Extract<Step, { k: 'say' }>; timed?: boolean }) {
  const { card } = step
  const s = useStore()
  const [open, setOpen] = useState(false)
  return <>
    <Frame stage={s.stage(card.id)}>
      <p className="kicker">Sag den Satz auf Spanisch</p>
      <p className="ask">{card.example.de}</p>
      {timed && !open && <Countdown seconds={Math.max(5, Math.round(card.example.es.split(' ').length * 1.4))} />}
      {open ? <div className="answer show">
        <p lang="es" className="sentence" style={{ fontSize: '1.9rem' }}>{card.example.es}</p>
        <p className="tr"><Es className="inl">{card.es}</Es>: {card.de}</p>
        <div className="tools"><Listen hotkey text={card.example.es} /><Record text={card.example.es} /></div>
      </div> : <div className="answer"><p className="tr">Mit <Es className="inl">{card.es}</Es></p></div>}
    </Frame>
    <Reveal open={open} setOpen={setOpen} label="Laut sagen, dann aufdecken" onGrade={(g) => { answer(card.id, 's', g); next(g === 1) }} />
  </>
}

function ShadowStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'shadow' }> }) {
  return <>
    <div className="body"><p className="kicker">Hör zu und sprich sofort mit</p>
      <p lang="es" className="q" style={{ fontSize: '1.9rem' }}>{step.es}</p><p className="hint">{step.de}</p>
      <div className="tools" style={{ marginTop: 20 }}><Listen hotkey text={step.es} /><Record text={step.es} /></div></div>
    <div className="bottom"><Next onClick={() => { answer(step.key, 'n', 3); next() }} /></div>
  </>
}

function TransformStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'transform' }> }) {
  const [open, setOpen] = useState(false)
  return <>
    <div className="body"><p className="kicker">Sag den Satz laut in neuer Form</p>
      <p lang="es" className="q" style={{ fontSize: '1.9rem' }}>{step.from}</p>
      <p className="ask" style={{ marginTop: 18 }}><Rich text={step.task} /></p>
      {open && <div className="verdict show"><p lang="es" className="q"><Marked text={step.to} /></p><div className="tools"><Listen hotkey text={step.to.replace(/[[\]]/g, '')} /><Record text={step.to.replace(/[[\]]/g, '')} /></div></div>}</div>
    <div className="bottom"><Reveal open={open} setOpen={setOpen} label="Laut sagen, dann aufdecken" onGrade={(g) => { answer(step.key, 's', g); next(g === 1) }} /></div>
  </>
}

function TalkStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'talk' }> }) {
  const [phase, setPhase] = useState<'ready' | 'talk' | 'open'>('ready')
  const t = step.task
  return <>
    <div className="body"><p className="kicker">Sprich 60 Sekunden frei</p>
      <p lang="es" className="q" style={{ fontSize: '1.9rem' }}>{t.q}</p><p className="hint">{t.de}</p>
      <h2 style={{ marginTop: 24 }}>Damit kannst du anfangen</h2>
      <ul lang="es" className="es" style={{ fontSize: '1.35rem', lineHeight: 1.5 }}>{t.words.map((w) => <li key={w}>{w}</li>)}</ul>
      {phase !== 'open' && <div className="tools" style={{ marginTop: 12 }}><Listen hotkey text={t.q} /><Record /></div>}
      {phase === 'talk' && <Countdown seconds={60} />}
      {phase === 'open' && <div className="verdict show"><h2>So könnte es klingen</h2><p lang="es" className="sentence" style={{ textWrap: 'initial' }}>{t.model}</p><p className="hint">{t.modelDe}</p><div className="tools"><Listen hotkey text={t.model} /></div></div>}</div>
    <div className="bottom">{phase === 'ready' ? <button type="button" className="main" onClick={() => setPhase('talk')}>Losreden</button>
      : <Reveal open={phase === 'open'} setOpen={() => setPhase('open')} label="Beispiel ansehen" onGrade={(g) => { answer(step.key, 's', g); next() }} />}</div>
  </>
}

function PatternStep({ step, answer, next }: StepProps & { step: Extract<Step, { k: 'pattern' }> }) {
  const [open, setOpen] = useState(false)
  const { speak } = step.lesson
  return <>
    <div className="body"><p className="kicker">{step.lesson.short}</p><h2>Bilde drei eigene Sätze und sag sie laut</h2>
      <p lang="es" className="q" style={{ marginTop: 18, fontSize: '1.9rem' }}>{speak.pattern}</p><p className="hint"><Rich text={speak.de} /></p>
      {!open && <div className="tools" style={{ marginTop: 12 }}><Record /></div>}
      {open && <div className="verdict show"><h2>Zum Beispiel</h2>{speak.examples.map((e) => <div key={e} className="pair"><Es>{e}</Es><Listen text={e} /></div>)}</div>}</div>
    <div className="bottom"><Reveal open={open} setOpen={setOpen} label="Beispiele ansehen" onGrade={(g) => { answer('sp:' + step.lesson.id, 's', g); next() }} /></div>
  </>
}

export function StepView(props: StepProps & { timed?: boolean }) {
  const { step } = props
  switch (step.k) {
    case 'intro': case 'card': return <CardStep {...props} step={step} />
    case 'ex': return <ExerciseStep {...props} step={step} />
    case 'verb': return <VerbStep {...props} step={step} />
    case 'write': return <WriteStep {...props} step={step} />
    case 'say': return <SayStep {...props} step={step} />
    case 'shadow': return <ShadowStep {...props} step={step} />
    case 'transform': return <TransformStep {...props} step={step} />
    case 'talk': return <TalkStep {...props} step={step} />
    case 'pattern': return <PatternStep {...props} step={step} />
    case 'rule': return <><div className="body"><h1 className="in-run">{step.lesson.title}</h1><LessonBody lesson={step.lesson} /></div><div className="bottom"><Next label="Mit Sätzen üben" onClick={() => props.next()} /></div></>
  }
}

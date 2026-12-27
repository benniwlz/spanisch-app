import { useMemo, useState } from 'react'
import { cardById, exerciseById, lessonById, lessons, packById, packs, texts, TOPICS, verbById, verbs } from '../lib/content.ts'
import { lessonStarted, mostNeeded, nextExercises, openTenses, shuffle, usablePersons, verbSteps, buildRound, canProduce, currentLesson, currentPack, currentVerb, type Step } from '../lib/round.ts'
import { LEVELS, type Card, type Level, type Tense, type VerbData } from '../lib/types.ts'
import { ownAsCard, store, useStore } from '../lib/store.ts'
import { fillGap, nf, today } from '../lib/text.ts'
import { conjugate, explain, formText, PATTERNS, patternsOf, PERSONS, TENSES, type PatternId } from '../lib/verbs.ts'
import { search } from '../lib/search.ts'
import { speak } from '../lib/audio.ts'
import { go } from '../lib/router.ts'
import { CLOUD_URL } from '../lib/db.ts'
import { BigWord, Es, Frame, Link, MiniFrame, Page, Rich, Row } from './base.tsx'
import { LessonBody, Say } from './lesson-body.tsx'
import { Bar, Legend, Missing, Session, stepKey, Words, type Plan } from './session.tsx'
import { getPref, setPref, world } from './world.ts'

/* ---------- Start ---------- */
let prepared: { at: number; steps: Step[]; first: Card | undefined } | undefined
/** Die erste Runde steht schon beim Öffnen fest, damit die gezeigte Karte auch die erste ist. */
function prepare() {
  const w = world()
  const steps = buildRound(w, 0)
  const i = steps.findIndex((s) => (s.k === 'card' && s.dir === 'r' && !s.fresh) || s.k === 'intro')
  const s = steps[i]
  if (s && i > 0) { steps.splice(i, 1); steps.unshift(s) }
  prepared = { at: Date.now(), steps, first: s && (s.k === 'card' || s.k === 'intro') ? s.card : undefined }
  return prepared
}
export function Home() {
  const s = useStore()
  const p = useMemo(prepare, [s.version])
  const w = world()
  const pack = currentPack(w), lesson = currentLesson(w), verb = currentVerb(w)
  const words = s.progress().words
  const c = p.first
  const signIn = !!CLOUD_URL && !s.loggedIn
  return <main className="page home">
    <div className="top end">
      {signIn && <Link to="/einstellungen" className="text quiet" ><span style={{ display: 'flex', alignItems: 'center', minHeight: 44 }}>Für den Abgleich anmelden</span></Link>}
      <button type="button" className="icon" aria-label="Einstellungen" onClick={() => go('/einstellungen')}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round"><path d="M4 8h9M19 8h1M4 16h1M11 16h9" /><circle cx="16" cy="8" r="2.5" /><circle cx="8" cy="16" r="2.5" /></svg></button>
    </div>
    <Frame as="button" className="home-card" stage={c ? s.stage(c.id) : 3} onClick={() => go('/lernen')}>
      {c ? <><BigWord as="p" text={c.es}>{c.es}</BigWord>{c.example.es && <span lang="es" className="sentence">{c.example.es}</span>}</> : <BigWord text="español">español</BigWord>}
    </Frame>
    <button type="button" className="main" onClick={() => go('/lernen')}>Weiterlernen</button>
    <nav className="home-nav" aria-label="Bereiche">
      <Row to="/vokabeln" side={pack?.title}>Vokabeln</Row>
      <Row to="/grammatik" side={lesson?.short}>Grammatik</Row>
      <Row to="/verben" side={verb?.inf} lang="es">Verben</Row>
      <Row to="/koennen" side={words ? `${nf(words)} ${words === 1 ? 'Wort' : 'Wörter'}` : ''}>Was du schon kannst</Row>
    </nav>
  </main>
}
export function Learn() {
  const [plan] = useState<Plan>(() => {
    const first = prepared && Date.now() - prepared.at < 3600000 ? prepared.steps : prepare().steps
    return { round: (n) => (n === 0 ? first : buildRound(world(), n)) }
  })
  return <Session plan={plan} />
}

/* ---------- Suche ---------- */
function SearchArea({ children }: { children: React.ReactNode }) {
  const [q, setQ] = useState('')
  const hits = useMemo(() => search(q), [q])
  return <>
    <input type="search" className="field de" style={{ marginTop: 16 }} placeholder="Wort, Verbform oder Regel suchen" aria-label="Suchen" value={q} onChange={(e) => setQ(e.target.value)} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
    {q.trim().length > 1 ? <div className="rows" role="status">{hits.length ? hits.map((h, i) => <Row key={i} to={h.to} side={h.kind}><span className="word"><span>{h.es ? <Es>{h.title}</Es> : h.title}<span className="de">{h.sub}</span></span></span></Row>) : <p className="soft lead-text">Dazu gibt es noch nichts. Du kannst es unter Eigene Karten selbst anlegen.</p>}</div> : children}
  </>
}

/* ---------- Vokabeln ---------- */
const packStage = (cards: Card[]) => Math.min(...cards.map((c) => store.stage(c.id)))
const packSide = (cards: Card[]) => { const n = cards.filter((c) => store.stage(c.id) === 3).length, k = cards.filter((c) => store.get(c.id, 'r')).length; return n ? `${n} von ${cards.length} sicher` : k ? `${k} von ${cards.length} begonnen` : '' }
export function Packs() {
  const s = useStore()
  const errors = errorSteps().length
  return <Page title="Vokabeln" parent="/"><SearchArea>
    <div className="rows">
      <Row to="/eigene" side={s.own.size ? `${s.own.size} ${s.own.size === 1 ? 'Karte' : 'Karten'}` : ''}>Eigene Karten</Row>
      <Row to="/fehlerheft" side={errors ? '' : 'leer'}>Fehlerheft</Row>
    </div>
    {TOPICS.map((t) => { const ps = packs.filter((p) => p.topic === t); return ps.length ? <section key={t} className="group"><h2>{t}</h2><div className="rows">{ps.map((p) => <Row key={p.id} to={`/vokabeln/${p.id}`} side={packSide(p.cards) || p.level}><span className="word"><MiniFrame stage={packStage(p.cards)} />{p.title}</span></Row>)}</div></section> : null })}
  </SearchArea></Page>
}
export function PackPage({ id }: { id: string }) {
  const s = useStore()
  const p = packById.get(id)
  if (!p) return <NotFound parent="/vokabeln" />
  const spoken = p.cards.filter((c) => canProduce(c.id, s.get)).length
  return <><Page title={p.title} parent="/vokabeln">
    <p className="soft lead-text" style={{ marginTop: 6 }}>{p.level}, {p.cards.length} Karten</p>
    <div className="rows">
      <Row to={`/vokabeln/${id}/test`}>Als Test abfragen</Row>
      {spoken > 2 && <Row to={`/vokabeln/${id}/saetze`}>Sätze laut sprechen, mit Zeit</Row>}
      {p.speakChecked && <Row to={`/vokabeln/${id}/sprechen`} side={s.stage('sp:' + id) === 3 ? 'erledigt' : ''}>Sprechaufgabe</Row>}
    </div>
    <div className="group"><ul className="rows">{p.cards.map((c) => <li key={c.id} id={c.id} className="row"><span className="word"><MiniFrame stage={s.stage(c.id)} /><span><Es>{c.es}</Es><span className="de">{c.de}</span></span></span><button type="button" className="icon" aria-label={`${c.es} anhören`} onClick={() => void speak(c.es)}><SpeakerSmall /></button></li>)}</ul></div>
    <div className="only-small"><Legend /></div>
    <div className="bottom stick"><button type="button" className="main" onClick={() => { setPref('paket', id); go(`/vokabeln/${id}/lernen`) }}>Karten lernen</button></div>
  </Page></>
}
const SpeakerSmall = () => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 9.5v5h3.5L13 18.5v-13L8.5 9.5zM16.5 9a4.2 4.2 0 0 1 0 6" /></svg>

/** Ein Paket gezielt: erst Neues in kleinen Gruppen, dann alles Übrige nach Bedarf. */
function deckRound(cards: Card[], n: number): Step[] {
  const fresh = cards.filter((c) => !store.get(c.id, 'r') && !store.get(c.id, 'p')).slice(0, 5)
  const now = Date.now()
  const ids = new Set(cards.map((c) => c.id))
  const by = new Map(cards.map((c) => [c.id, c]))
  const known = mostNeeded(world(), (s) => ids.has(s.key) && (s.dir === 'r' || s.dir === 'p') && !(s.dir === 'r' && store.stage(s.key) >= 2))
  const produce = cards.filter((c) => (store.get(c.id, 'r')?.days[0] ?? 'z') < today() && !store.get(c.id, 'p'))
  const steps: Step[] = []
  const used = new Set<string>()
  for (const c of produce) { used.add(c.id); steps.push({ k: 'card', card: c, dir: 'p' }) }
  for (const c of cards) if (store.get(c.id, 'p') && !store.get(c.id, 'r') && !used.has(c.id)) { used.add(c.id); steps.push({ k: 'card', card: c, dir: 'r' }) }
  for (const s of known) if (!used.has(s.key) && steps.length < 10) { used.add(s.key); steps.push({ k: 'card', card: by.get(s.key)!, dir: s.dir as 'r' | 'p' }) }
  // Nichts Neues und nichts fällig: trotzdem üben, wenn du es willst
  if (!steps.length && !fresh.length && n === 0) for (const c of shuffle(cards, now)) steps.push({ k: 'card', card: c, dir: canProduce(c.id, store.get) ? 'p' : 'r' })
  return [...steps.slice(0, 20), ...fresh.map((card): Step => ({ k: 'intro', card })), ...shuffle(fresh, now).map((card): Step => ({ k: 'card', card, dir: 'r', fresh: true }))]
}
export function PackRun({ id, mode }: { id: string; mode: string }) {
  const p = packById.get(id)!
  const [plan] = useState<Plan>(() => {
    const base = { title: p.title, words: p.cards, after: `/vokabeln/${id}` }
    if (mode === 'test') return { ...base, test: {}, round: (n) => (n ? null : shuffle(p.cards, Date.now()).map((card): Step => ({ k: 'write', card }))) }
    if (mode === 'saetze') return { ...base, timed: true, round: (n) => (n ? null : shuffle(p.cards.filter((c) => canProduce(c.id, store.get)), Date.now()).slice(0, 10).map((card): Step => ({ k: 'say', card }))) }
    if (mode === 'sprechen') return { ...base, round: (n) => (n ? null : [{ k: 'talk', key: 'sp:' + id, title: p.title, task: p.speak }]) }
    return { ...base, round: (n) => deckRound(p.cards, n) }
  })
  return <Session plan={plan} />
}

/* ---------- Fehlerheft ---------- */
function errorSteps(): Step[] {
  const out: { s: Step; at: number }[] = []
  for (const s of store.states.values()) {
    if (s.err <= 0) continue
    const c = cardById.get(s.key) ?? (store.own.has(s.key) ? ownAsCard(store.own.get(s.key)!) : undefined)
    if (c && s.dir === 's') out.push({ s: { k: 'say', card: c }, at: s.last })
    else if (c && (s.dir === 'r' || s.dir === 'p')) out.push({ s: { k: 'card', card: c, dir: s.dir }, at: s.last })
    else if (s.dir === 'u') { const e = exerciseById.get(s.key); if (e) out.push({ s: { k: 'ex', ex: e.ex, lesson: e.lesson }, at: s.last }) }
    else if (s.key.startsWith('v:')) { const [, id, t] = s.key.split(':'); const verb = verbById.get(id!); if (verb) out.push({ s: { k: 'verb', verb, tense: t as Tense, p: Number(s.dir), sentence: verb.sentences.find((x) => x.t === t && x.p === Number(s.dir)) }, at: s.last }) }
  }
  return out.sort((a, b) => b.at - a.at).map((x) => x.s)
}
const stepText = (s: Step) => s.k === 'card' || s.k === 'say' ? { es: s.card.es, de: s.card.de } : s.k === 'verb' ? { es: formText(conjugate(s.verb, s.tense)[s.p]!), de: `${s.verb.inf}, ${TENSES.find((t) => t.id === s.tense)!.name}` } : s.k === 'ex' ? { es: s.ex.t === 'choice' ? fillGap(s.ex.q, s.ex.options[s.ex.answer]!) : s.ex.t === 'gap' ? fillGap(s.ex.q, s.ex.answers[0]!) : s.ex.answers[0]!, de: s.lesson.short } : { es: '', de: '' }
export function Errors() {
  useStore()
  const steps = errorSteps()
  return <Page title="Fehlerheft" parent="/vokabeln">
    {steps.length ? <><p className="lead-text soft">Hier steht, was zuletzt nicht saß. Nach zwei richtigen Antworten verschwindet es.</p>
      <ul className="rows">{steps.slice(0, 80).map((s, i) => { const t = stepText(s); return <li key={i} className="row"><span className="word"><span><Es>{t.es}</Es><span className="de">{t.de}</span></span></span></li> })}</ul>
      <div className="bottom stick"><button type="button" className="main" onClick={() => go('/fehlerheft/ueben')}>Fehler üben</button></div></>
      : <p className="lead-text">Noch ist nichts drin. Was du mit „Nochmal“ bewertest oder falsch beantwortest, landet hier und kommt gezielt wieder dran.</p>}
  </Page>
}
export function ErrorRun() {
  const [plan] = useState<Plan>(() => ({ title: 'Fehlerheft', after: '/fehlerheft', round: (n) => { const seen = done; const s = errorSteps().filter((x) => !seen.has(stepKey(x))).slice(0, 12); s.forEach((x) => seen.add(stepKey(x))); return n > 0 && !s.length ? null : s } }))
  return <Session plan={plan} />
}
const done = new Set<string>()
export const resetErrors = () => done.clear()

/* ---------- Grammatik ---------- */
export function Lessons() {
  const s = useStore()
  return <Page title="Grammatik" parent="/"><SearchArea>
    {LEVELS.map((lv) => { const ls = lessons.filter((l) => l.level === lv); const ts = texts.filter((t) => t.level === lv); return ls.length ? <section key={lv} className="group"><h2>{lv}</h2><div className="rows">
      {ls.map((l) => { const right = l.exercises.filter((e) => s.get(e.id, 'u')?.days.length).length; return <Row key={l.id} to={`/grammatik/${l.id}`} side={s.stage('l:' + l.id) === 3 ? 'abgeschlossen' : right ? `${right} von ${l.exercises.length}` : ''}>{l.title}</Row> })}
      {ts.length > 0 && <Row to={`/texte/${lv}`}>Hörtexte und Lesetexte</Row>}
      <Row to={`/niveautest/${lv}`} side={s.stage('test:' + lv) === 3 ? 'bestanden' : ''}>Abschlusstest {lv}</Row>
    </div></section> : null })}
    {!lessons.length && <p className="lead-text">Die Lektionen werden gerade geschrieben und kommen mit dem nächsten Update.</p>}
  </SearchArea></Page>
}
export function LessonPage({ id }: { id: string }) {
  const s = useStore()
  const l = lessonById.get(id)
  if (!l) return <NotFound parent="/grammatik" />
  const started = lessonStarted(l, s.get, s.stage)
  return <Page title={l.title} parent="/grammatik">
    <LessonBody lesson={l} />
    {started && <div className="section rows"><Row to={`/grammatik/${id}/sprechen`} side={s.stage('sp:' + id) === 3 ? 'erledigt' : ''}>Sprechaufgabe</Row></div>}
    <div className="bottom stick"><button type="button" className="main" onClick={() => { setPref('lektion', id); go(`/grammatik/${id}/ueben`) }}>Mit Sätzen üben</button></div>
  </Page>
}
export function LessonRun({ id, mode }: { id: string; mode: string }) {
  const l = lessonById.get(id)!
  const [plan] = useState<Plan>(() => {
    const speakSteps: Step[] = [...(l.transform ?? []).map((t, i): Step => ({ k: 'transform', key: `um:${id}:${i}`, ...t })), { k: 'pattern', lesson: l }]
    if (mode === 'sprechen') return { title: l.short, after: `/grammatik/${id}`, round: (n) => (n ? null : speakSteps) }
    return { title: l.short, after: `/grammatik/${id}`, round: (n) => {
      if (n * 8 >= l.exercises.length + 8) return null
      if (n > 0 && l.exercises.every((e) => store.get(e.id, 'u')?.days.length)) return n === 99 ? null : store.stage('sp:' + id) < 3 && !spoke.has(id) ? (spoke.add(id), speakSteps) : null
      const next = nextExercises(l, store.get, 8), open = next.filter((e) => !store.get(e.id, 'u')?.days.length)
      return (open.length ? open : next).map((ex): Step => ({ k: 'ex', ex, lesson: l }))
    } }
  })
  return <Session plan={plan} />
}
const spoke = new Set<string>()

/* ---------- Verben ---------- */
export function Verbs() {
  const s = useStore()
  const [pat, setPat] = useState<PatternId | 'reg' | ''>('')
  const show = verbs.filter((v) => !pat || (pat === 'reg' ? !v.irregular : patternsOf(v).includes(pat)))
  return <Page title="Verben" parent="/"><SearchArea>
    <button type="button" className="main" style={{ marginTop: 16 }} onClick={() => go('/verben/ueben')}>Formen üben</button>
    <div className="picks" role="group" aria-label="Muster">{([['', 'Alle'], ...PATTERNS.map((p) => [p.id, p.name]), ['reg', 'Regelmäßig']] as [PatternId | 'reg' | '', string][]).map(([k, n]) => <button key={k} type="button" aria-pressed={pat === k} onClick={() => setPat(k)}>{n}</button>)}</div>
    <div className="rows">{show.map((v) => <Row key={v.id} to={`/verben/${v.id}`} side={s.stage('v:' + v.id) === 3 ? 'sicher' : v.level}><span className="word"><span><Es>{v.inf}</Es><span className="de">{v.de}</span></span></span></Row>)}</div>
  </SearchArea></Page>
}
export function VerbPage({ id }: { id: string }) {
  const v = verbById.get(id)
  const [t, setT] = useState<Tense>(() => (getPref('zeit') as Tense) || 'pres')
  if (!v) return <NotFound parent="/verben" />
  const forms = conjugate(v, t)
  const single = t === 'ger' || t === 'part'
  const long = forms.some((f) => f && formText(f).length > 15)
  const has = forms.some(Boolean)
  return <Page parent="/verben">
    <div className="verb-head"><BigWord as="h1" text={v.inf}>{v.inf}</BigWord><span className="soft">{v.de}</span></div>
    <label className="pick"><span className="sr">Zeit</span><select value={t} onChange={(e) => { setT(e.target.value as Tense); setPref('zeit', e.target.value) }}>
      {[...new Set(TENSES.map((x) => x.group))].map((g) => <optgroup key={g} label={g}>{TENSES.filter((x) => x.group === g).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
    </select><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 10l5 5 5-5" /></svg></label>
    {has ? <table lang="es" className={`conj${long ? ' long' : ''}`}><tbody>{forms.map((f, p) => f && <tr key={p}><th scope="row">{single ? <span lang="de">{t === 'ger' ? 'Gerundio' : 'Partizip'}</span> : PERSONS[p]}</th><td onClick={() => void speak(formText(f))}>{f.pre}{f.stem}{f.end && <span className="mark">{f.end}</span>}{t === 'part' && f.alt.length > 0 && <span className="soft"> / {f.alt.join(' / ')}</span>}</td></tr>)}</tbody></table> : <p className="lead-text">Diese Form gibt es im heutigen Spanisch nicht.</p>}
    {has && <p style={{ marginTop: 20 }}><Rich text={explain(v, t, verbs)} /></p>}
    {v.sentences.length > 0 && <div className="section"><h2>Im Satz</h2>{v.sentences.map((x) => { const es = fillGap(x.es, formText(conjugate(v, x.t)[x.p]!)); return <div key={x.es} className="pair"><div><Es>{es}</Es><span className="soft small">{x.de}</span></div><Say text={es} /></div> })}</div>}
    <div className="bottom stick"><button type="button" className="main" onClick={() => go(`/verben/${id}/ueben`)}>Formen üben</button></div>
  </Page>
}
export function VerbRun({ id }: { id: string }) {
  const v = verbById.get(id)!
  const [plan] = useState<Plan>(() => ({ title: v.inf, after: `/verben/${id}`, round: (n) => {
    if (n > 2) return null
    const t = getPref('zeit') as Tense | undefined
    const tenses = [...new Set([...(t && usablePersons(v, t).length ? [t] : []), ...openTenses(world())])].filter((x) => usablePersons(v, x).length)
    return verbSteps({ ...world(), now: Date.now() + n }, 6, { verbs: [v], tenses: n === 0 && t && usablePersons(v, t).length ? [t] : tenses })
  } }))
  return <Session plan={plan} />
}
export function VerbTrainer() {
  useStore()
  const w = world()
  const open = openTenses(w)
  const saved = (k: string, d: string[]) => { const x = getPref(k); return x ? x.split(',').filter(Boolean) : d }
  const [tenses, setTenses] = useState<Tense[]>(() => saved('trainer-zeiten', open.slice(0, 1)) as Tense[])
  const [persons, setPersons] = useState<number[]>(() => saved('trainer-personen', ['0', '1', '2', '3', '4', '5']).map(Number))
  const [pat, setPat] = useState<string>(() => getPref('trainer-muster') ?? '')
  const [run, setRun] = useState<Plan | null>(null)
  if (run) return <Session plan={run} />
  const pool = verbs.filter((v) => !pat || (pat === 'reg' ? !v.irregular : patternsOf(v).includes(pat as PatternId)))
  const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x])
  const start = (o: { weak?: boolean; aloud?: boolean }) => {
    setPref('trainer-zeiten', tenses.join(',')); setPref('trainer-personen', persons.join(',')); setPref('trainer-muster', pat)
    setRun({ title: 'Verben', after: '/verben', round: (n) => verbSteps({ ...world(), now: Date.now() + n }, 10, o.weak ? { weak: true } : { verbs: pool, tenses, persons, aloud: o.aloud }) })
  }
  const ok = tenses.length > 0 && (persons.length > 0 || tenses.every((t) => t === 'ger' || t === 'part')) && pool.length > 0
  return <Page title="Formen üben" parent="/verben">
    <h2 style={{ marginTop: 22 }}>Zeit</h2>
    <div className="picks" role="group" aria-label="Zeit">{TENSES.map((t) => <button key={t.id} type="button" aria-pressed={tenses.includes(t.id)} onClick={() => setTenses(flip(tenses, t.id))}>{t.name}</button>)}</div>
    <h2 style={{ marginTop: 22 }}>Person</h2>
    <div className="picks" role="group" aria-label="Person" lang="es">{PERSONS.map((p, i) => <button key={p} type="button" aria-pressed={persons.includes(i)} onClick={() => setPersons(flip(persons, i))}>{p}</button>)}</div>
    <h2 style={{ marginTop: 22 }}>Muster</h2>
    <div className="picks" role="group" aria-label="Muster">{([['', 'Alle Verben'], ...PATTERNS.map((p) => [p.id, p.name]), ['reg', 'Regelmäßig']] as [string, string][]).map(([k, n]) => <button key={k} type="button" aria-pressed={pat === k} onClick={() => setPat(k)}>{n}</button>)}</div>
    <div className="bottom">
      <button type="button" className="main" disabled={!ok} onClick={() => start({})}>Formen tippen</button>
      <button type="button" className="second" disabled={!ok} onClick={() => start({ aloud: true })}>Gegen die Uhr sprechen</button>
      <button type="button" className="second" onClick={() => start({ weak: true })}>Schwächen üben</button>
    </div>
  </Page>
}

/* ---------- Was du schon kannst ---------- */
export function Skills() {
  const s = useStore()
  const p = s.progress()
  const all = [...packs.flatMap((x) => x.cards)]
  const by = [0, 1, 2, 3].map((n) => all.filter((c) => s.stage(c.id) === n && (n > 0 || s.get(c.id, 'r'))))
  const rows: [string, number][] = [['Gesprochen und sicher', by[3]!.length], ['Gebildet', by[2]!.length], ['Erkannt', by[1]!.length], ['Angefangen', by[0]!.length]]
  return <Page title="Was du schon kannst" parent="/">
    <div style={{ marginTop: 24 }}><Bar percent={p.percent} /></div>
    <h2 style={{ marginTop: 22 }}>Deine Wörter</h2>
    <dl className="missing">{rows.map(([n, v], i) => <div key={n}><dt className="word"><MiniFrame stage={3 - i} silent />{n}</dt><dd>{nf(v)}</dd></div>)}</dl>
    <h2 style={{ marginTop: 22 }}>Das fehlt noch bis B2</h2>
    <Missing />
    <div className="group rows">
      <Row to="/einstufung">Einstufung: Bekanntes überspringen</Row>
      <Row to="/gespraech">Gesprächsauftrag für ein KI-Gespräch</Row>
      <Row to="/fehlerheft">Fehlerheft</Row>
    </div>
    {by[3]!.length > 0 && <section className="group"><h2>Sicher</h2><div style={{ marginTop: 10 }}><Words cards={by[3]!.slice(0, 300)} /></div></section>}
    <p className="soft small" style={{ marginTop: 28 }}>100 Prozent heißt, dass du den Stoff der App beherrschst. Für freies Sprechen brauchst du zusätzlich echte Gespräche.</p>
  </Page>
}

export const NotFound = ({ parent = '/' }: { parent?: string }) => <Page title="Nicht gefunden" parent={parent}><p className="lead-text">Diesen Inhalt gibt es in deiner Version noch nicht.</p></Page>
export type { Level, VerbData }

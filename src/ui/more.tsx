import { useEffect, useMemo, useRef, useState } from 'react'
import { exerciseById, lessons, packs, texts, verbs } from '../lib/content.ts'
import { openTenses, shuffle, type Step } from '../lib/round.ts'
import type { Exercise, Level, ReadingText } from '../lib/types.ts'
import { ownKey, store, useStore } from '../lib/store.ts'
import { bestVoice, setVoice, speak, spanishVoices, stopSpeaking, voiceChoices } from '../lib/audio.ts'
import { makeBackup, parseBackup, restoreBackup, saveFile } from '../lib/backup.ts'
import { CLOUD_URL } from '../lib/db.ts'
import { go } from '../lib/router.ts'
import { nf, today } from '../lib/text.ts'
import { TENSE_NAME } from '../lib/verbs.ts'
import { Es, Listen, Page, Record as RecordButton, Rich, Row } from './base.tsx'
import { NotFound } from './pages.tsx'
import { Session, type Plan } from './session.tsx'
import { getPref, setPref, world } from './world.ts'

declare const __VERSION__: string

/* ---------- Eigene Karten ---------- */
export function OwnCards() {
  const s = useStore()
  const [f, setF] = useState({ es: '', de: '', exEs: '', exDe: '' })
  const ok = f.es.trim() && f.de.trim()
  const field = (k: keyof typeof f, label: string, es: boolean) => <label>{label}<input className={`field${es ? '' : ' de'}`} style={es ? undefined : { minHeight: 56 }} lang={es ? 'es' : 'de'} autoCapitalize="off" autoCorrect={es ? 'off' : 'on'} spellCheck={!es} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
  const own = [...s.own.values()].sort((a, b) => b.at - a.at)
  return <Page title="Eigene Karten" parent="/vokabeln">
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (!ok) return; void store.addOwn({ es: f.es.trim(), de: f.de.trim(), exEs: f.exEs.trim(), exDe: f.exDe.trim() }); setF({ es: '', de: '', exEs: '', exDe: '' }) }}>
      {field('es', 'Spanisch', true)}{field('de', 'Deutsch', false)}{field('exEs', 'Beispielsatz, wenn du magst', true)}{f.exEs && field('exDe', 'Satz auf Deutsch', false)}
      <button className="main" disabled={!ok}>Karte anlegen</button>
    </form>
    {own.length ? <ul className="rows group">{own.map((o) => <li key={o.id} className="row"><span className="word"><span><Es>{o.es}</Es><span className="de">{o.de}</span></span></span><button type="button" className="text quiet" onClick={() => void store.removeOwn(ownKey(o))}>Entfernen</button></li>)}</ul>
      : <p className="soft lead-text">Hier sammelst du Wörter aus Serien oder Gesprächen. Sie kommen in der nächsten Lerneinheit zuerst dran.</p>}
  </Page>
}

/* ---------- Hörtexte und Lesetexte ---------- */
export function Texts({ level }: { level: Level }) {
  const s = useStore()
  const list = (k: ReadingText['kind']) => texts.filter((t) => t.level === level && t.kind === k)
  return <Page title={`Texte ${level}`} parent="/grammatik">
    {([['hoeren', 'Hören'], ['lesen', 'Lesen']] as const).map(([k, n]) => list(k).length > 0 && <section key={k} className="group"><h2>{n}</h2><div className="rows">{list(k).map((t) => <Row key={t.id} to={`/text/${t.id}`} side={s.stage('text:' + t.id) === 3 ? 'verstanden' : ''}><span><Es className="inl">{t.title}</Es><span className="soft small" style={{ display: 'block' }}>{t.de}</span></span></Row>)}</div></section>)}
  </Page>
}
const speaker = (l: string) => { const m = l.match(/^([A-ZÁÉÍÓÚÑ][\p{L}. ]{0,20}): (.*)$/u); return m ? { who: m[1]!, text: m[2]! } : { who: '', text: l } }
export function TextPage({ id }: { id: string }) {
  const t = texts.find((x) => x.id === id)
  const [show, setShow] = useState(t?.kind === 'lesen')
  const [tr, setTr] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [picked, setPicked] = useState<Record<number, number>>({})
  const stop = useRef(false)
  useEffect(() => () => { stop.current = true; stopSpeaking() }, [])
  if (!t) return <NotFound parent="/grammatik" />
  const people = [...new Set(t.lines.map((l) => speaker(l.es).who))]
  const play = async (slow: boolean) => {
    stop.current = false
    setPlaying(true)
    for (const l of t.lines) { if (stop.current) break; const x = speaker(l.es); await speak(x.text, { slow, second: people.indexOf(x.who) % 2 === 1 }) }
    setPlaying(false)
  }
  const pick = (q: number, i: number) => {
    if (q in picked) return
    const n = { ...picked, [q]: i }
    setPicked(n)
    if (Object.keys(n).length === t.questions.length) {
      const right = t.questions.filter((x, j) => n[j] === x.answer).length
      if (right === t.questions.length) void store.mark('text:' + t.id)
    }
  }
  return <Page title={<Es>{t.title}</Es>} parent={`/texte/${t.level}`}>
    <p className="soft lead-text" style={{ marginTop: 6 }}>{t.de}</p>
    <div className="tools" style={{ marginTop: 12 }}>
      {playing ? <button type="button" className="tool" onClick={() => { stop.current = true; stopSpeaking() }}>Stopp</button> : <><button type="button" className="tool" onClick={() => void play(false)}>Vorlesen</button><button type="button" className="tool" onClick={() => void play(true)}>Langsam vorlesen</button></>}
      {t.kind === 'hoeren' && <button type="button" className="tool" onClick={() => setShow(!show)}>{show ? 'Text verbergen' : 'Text zeigen'}</button>}
      {show && <button type="button" className="tool" onClick={() => setTr(!tr)}>{tr ? 'Ohne Übersetzung' : 'Mit Übersetzung'}</button>}
    </div>
    {show && <div className="lines" style={{ marginTop: 14 }}>{t.lines.map((l, i) => { const x = speaker(l.es); return <p key={i}><Es>{x.who && <b>{x.who}: </b>}{x.text}</Es>{tr && <span className="soft small" style={{ display: 'block' }}>{l.de}</span>}</p> })}</div>}
    {t.questions.map((q, j) => <section key={j} className="section"><h2><Es className="inl">{q.q}</Es></h2>
      <div className="options" style={{ marginTop: 12 }}>{q.options.map((o, i) => <button key={i} type="button" lang="es" className={`es${j in picked && i !== q.answer && i !== picked[j] ? ' off' : ''}`} disabled={j in picked} onClick={() => pick(j, i)}><span>{o}</span>{j in picked && i === q.answer ? <span className="tag" lang="de">richtig</span> : j in picked && i === picked[j] ? <span className="tag" lang="de">deine Wahl</span> : null}</button>)}</div>
      {j in picked && <p className="hint show"><Rich text={q.why} /></p>}</section>)}
    <div className="bottom" />
  </Page>
}

/* ---------- Abschlusstest ---------- */
export function LevelTest({ level }: { level: Level }) {
  const [plan] = useState<Plan>(() => {
    const now = Date.now()
    const ls = lessons.filter((l) => l.level === level)
    const ex = shuffle(ls, now).slice(0, 14).map((l, i): Step => ({ k: 'ex', lesson: l, ex: shuffle(l.exercises.filter((e) => e.t !== 'choice' || i % 4 === 0), now + i)[0]! })).filter((s) => s.k === 'ex' && s.ex)
    const cs = shuffle(packs.filter((p) => p.level === level).flatMap((p) => p.cards), now + 5).slice(0, 16).map((card): Step => ({ k: 'write', card }))
    const vs = shuffle(verbs.filter((v) => v.level === level && v.sentences.length), now + 9).slice(0, 8).map((verb): Step => { const s = verb.sentences[now % verb.sentences.length]!; return { k: 'verb', verb, tense: s.t, p: s.p, sentence: s } })
    return { title: `Abschlusstest ${level}`, after: '/grammatik', round: (n) => (n ? null : [...cs, ...ex, ...vs]), test: { onDone: (right, total) => {
      if (total < cs.length + ex.length + vs.length) return 'Der Test ist nicht vollständig. Deine Antworten sind gespeichert.'
      if (right / total >= 0.8) { void store.mark('test:' + level); return `Bestanden. Du beherrschst den Stoff von ${level}.` }
      return 'Zum Bestehen brauchst du 80 Prozent. Was gefehlt hat, steht im Fehlerheft.'
    } } }
  })
  return <Session plan={plan} />
}

/* ---------- Einstufung ---------- */
/** Zwei Übungen je Lektion. Beide richtig: Lektion gilt als bekannt. Nach drei verfehlten Lektionen in Folge ist Schluss. */
export function Placement() {
  const [on, setOn] = useState<Plan | null>(null)
  if (on) return <Session plan={on} />
  const start = () => {
    const open = lessons.filter((l) => store.stage('l:' + l.id) < 3)
    let i = 0
    let misses = 0
    let known = 0
    let current: { id: string; ids: string[] } | undefined
    const settle = () => {
      if (!current) return
      const ok = current.ids.every((id) => { const s = store.get(id, 'u'); return s && s.lastGrade > 1 })
      if (ok) { known++; misses = 0; void store.mark('l:' + current.id) } else misses++
      current = undefined
    }
    setOn({ title: 'Einstufung', after: '/koennen', test: { onDone: () => { settle(); return known ? `${known} ${known === 1 ? 'Lektion ist' : 'Lektionen sind'} als bekannt vermerkt. Weiterlernen setzt dahinter an.` : 'Weiterlernen beginnt mit der ersten Lektion.' } }, round: () => {
      settle()
      const l = open[i++]
      if (!l || misses >= 3) return null
      // Schwerere Aufgaben zuerst: Übersetzung und Lücke
      const pick = (['translate', 'gap'] as const).map((t) => l.exercises.filter((e) => e.t === t)).map((xs, j) => shuffle<Exercise>(xs, Date.now() + j)[0]).filter((e) => !!e)
      current = { id: l.id, ids: pick.map((e) => e.id) }
      return pick.map((ex): Step => ({ k: 'ex', ex, lesson: l }))
    } })
  }
  return <Page title="Einstufung" parent="/koennen">
    <p className="lead-text">Zu jeder Lektion kommen zwei Aufgaben, vom Leichten zum Schweren. Sind beide richtig, gilt die Lektion als bekannt und wird übersprungen.</p>
    <p className="lead-text">Nach drei Lektionen in Folge, die noch nicht sitzen, ist die Einstufung fertig. Du kannst jederzeit aufhören. Wörter überspringst du beim Kennenlernen mit „Kenne ich schon“.</p>
    <div className="bottom"><button type="button" className="main" onClick={start}>Einstufung starten</button></div>
  </Page>
}

/* ---------- Gesprächsauftrag ---------- */
const TOPIC_IDEAS: Record<Level, string[]> = {
  A1: ['dich vorstellen und nach der anderen Person fragen', 'im Café bestellen', 'deinen Tagesablauf beschreiben', 'nach dem Weg fragen'],
  A2: ['vom letzten Wochenende erzählen', 'ein Hotelzimmer reservieren und ein Problem melden', 'einen Ausflug planen', 'beim Arzt Beschwerden beschreiben'],
  B1: ['von einer Reise erzählen, bei der etwas schiefging', 'einen Rat geben und annehmen', 'über Pläne für die nächsten Jahre sprechen', 'eine Reklamation im Geschäft'],
  B2: ['über Vor- und Nachteile von Homeoffice diskutieren', 'ein Bewerbungsgespräch führen', 'über einen Zeitungsartikel sprechen und die eigene Meinung begründen', 'überlegen, was du anders gemacht hättest'],
}
export function Conversation() {
  useStore()
  const w = world()
  const level: Level = lessons.find((l) => store.stage('l:' + l.id) < 3)?.level ?? 'A1'
  const [topic, setTopic] = useState(0)
  const [copied, setCopied] = useState(false)
  const text = useMemo(() => {
    const cs = packs.flatMap((p) => p.cards)
    const hard = cs.filter((c) => ['r', 'p', 's'].some((d) => (store.get(c.id, d as 'r')?.err ?? 0) > 0)).slice(0, 8)
    const fresh = cs.filter((c) => store.stage(c.id) === 2).slice(0, 8)
    const wrong = [...new Set([...store.states.values()].filter((s) => s.dir === 'u' && s.err > 0).map((s) => exerciseById.get(s.key)?.lesson.title).filter(Boolean))].slice(0, 3)
    return [
      `Führe mit mir ein Gespräch auf Spanisch aus Spanien. Mein Niveau ist etwa ${level}.`,
      `Thema: ${TOPIC_IDEAS[level][topic % 4]}.`,
      `Sprich in kurzen Sätzen, die zu meinem Niveau passen, und stell immer nur eine Frage auf einmal. Benutze tú und vosotros.`,
      hard.length ? `Bau diese Wörter ein, mit denen ich Mühe habe: ${hard.map((c) => c.es).join(', ')}.` : '',
      fresh.length ? `Bring mich dazu, diese Wörter selbst zu sagen: ${fresh.map((c) => c.es).join(', ')}.` : '',
      wrong.length ? `Achte bei mir besonders auf diese Grammatik: ${wrong.join('; ')}.` : '',
      `Ich kenne diese Zeiten: ${openTenses(w).map((t) => TENSE_NAME[t]).join(', ')}.`,
      `Unterbrich mich nicht bei jedem Fehler. Nach etwa zehn Antworten beende das Gespräch und zeig mir auf Deutsch meine drei wichtigsten Fehler mit der richtigen Fassung. Fang jetzt an.`,
    ].filter(Boolean).join('\n\n')
  }, [topic, level])
  return <Page title="Gesprächsauftrag" parent="/koennen">
    <p className="lead-text">Kopier den Text in die Claude-App und sprich dort. Er enthält dein Niveau und die Wörter, die noch nicht sitzen.</p>
    <pre className="section">{text}</pre>
    <div className="bottom stick">
      <button type="button" className="main" onClick={() => { void navigator.clipboard.writeText(text).then(() => setCopied(true)) }}>{copied ? 'Kopiert' : 'Text kopieren'}</button>
      <button type="button" className="second" onClick={() => { setTopic(topic + 1); setCopied(false) }}>Anderes Thema</button>
    </div>
  </Page>
}

/* ---------- Einstellungen ---------- */
const useSync = () => {
  const [, tick] = useState(0)
  useEffect(() => {
    if (!CLOUD_URL) return
    const subs = [store.db.cloud.syncState, store.db.cloud.currentUser, store.db.cloud.persistedSyncState].map((o) => (o as { subscribe: (f: () => void) => { unsubscribe: () => void } }).subscribe(() => tick((n) => n + 1)))
    return () => subs.forEach((x) => x.unsubscribe())
  }, [])
  const at = CLOUD_URL ? store.db.cloud.persistedSyncState.value?.timestamp : undefined
  return { at, state: CLOUD_URL ? store.db.cloud.syncState.value : undefined, user: CLOUD_URL ? store.db.cloud.currentUser.value : undefined }
}
const when = (d: Date | string | undefined) => (d ? new Date(d).toLocaleString('de-DE', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) + ' Uhr' : 'noch nie')
export function Settings() {
  useStore()
  const sync = useSync()
  const [msg, setMsg] = useState('')
  const [voice, setV] = useState(getPref('stimme') ?? '')
  const file = useRef<HTMLInputElement>(null)
  const voices = voiceChoices()
  const restore = async (f: File | undefined) => {
    if (!f) return
    try {
      const n = await restoreBackup(store.db, parseBackup(await f.text()))
      await store.reconcile()
      store.syncSoon(500)
      setMsg(n ? `Sicherung geladen, ${nf(n)} Einträge ergänzt.` : 'Sicherung geladen. Es war schon alles da.')
    } catch (e) { setMsg((e as Error).message) }
  }
  return <Page title="Einstellungen" parent="/">
    <section className="group"><h2>Abgleich zwischen iPhone und MacBook</h2>
      {!CLOUD_URL ? <p>In dieser Version ist der Abgleich nicht eingerichtet.</p> : sync.user?.isLoggedIn ? <>
        <p>Angemeldet. Letzter Abgleich: {when(sync.at)}.</p>
        {sync.user.license?.status && sync.user.license.status !== 'ok' && <p>Der Abgleich ist für dieses Konto gesperrt. Dein Lernstand liegt weiter auf diesem Gerät.</p>}
        <div className="stack" style={{ marginTop: 12 }}><button type="button" className="second" onClick={() => { setMsg('Abgleich läuft'); void store.syncNow().then(async (ok) => { await store.reconcile(); setMsg(ok ? 'Beide Geräte sind auf demselben Stand, sobald auch das andere online war.' : 'Gerade keine Verbindung. Der Abgleich läuft später von selbst.') }) }}>Jetzt abgleichen</button></div></>
        : <><p>Melde dich auf jedem Gerät einmal mit deiner E-Mail-Adresse und einem Code an. Dann haben beide denselben Stand.</p><div className="stack" style={{ marginTop: 12 }}><button type="button" className="second" onClick={() => { void store.login().catch(() => undefined) }}>Anmelden</button></div></>}
    </section>
    <section className="group"><h2>Sicherung</h2><p>Eine Datei mit deinem ganzen Fortschritt. Beim Laden wird nur ergänzt, nichts überschrieben.</p>
      <div className="stack" style={{ marginTop: 12 }}>
        <button type="button" className="second" onClick={() => { void makeBackup(store.db).then((b) => saveFile(`spanisch-app-${today()}.sicherung.json`, JSON.stringify(b))) }}>Sicherung speichern</button>
        <button type="button" className="second" onClick={() => file.current?.click()}>Sicherung laden</button>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Sicherungsdatei" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = '' }} /></div></section>
    {msg && <p role="status" className="lead-text">{msg}</p>}
    <section className="group"><h2>Stimme</h2>
      {voices.length > 1 ? <label className="pick" style={{ marginTop: 12 }}><span className="sr">Spanische Stimme</span><select value={voice} onChange={(e) => { setV(e.target.value); setPref('stimme', e.target.value); setVoice(e.target.value || undefined); void speak('Hola, ¿qué tal? Empezamos.') }}><option value="">Automatisch</option>{voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}</select></label>
        : <p>{voices.length ? `Die App spricht mit ${voices[0]!.name}.` : 'Auf diesem Gerät ist keine Stimme für Spanisch aus Spanien installiert.'}</p>}
      <p className="soft small" style={{ marginTop: 10 }}>Bessere Stimmen lädst du in den Systemeinstellungen unter Bedienungshilfen, gesprochene Inhalte, Stimmen, Spanisch (Spanien).</p></section>
    <div className="group rows"><Row to="/quellen">Quellen und Lizenzen</Row></div>
    <button type="button" className="text quiet" style={{ marginTop: 18 }} onClick={() => go('/technik')}>Version {__VERSION__}</button>
  </Page>
}
export function Tech() {
  useStore()
  const sync = useSync()
  const [d, setD] = useState<Record<string, string>>({})
  useEffect(() => { void (async () => {
    const [reviews, milestones, sessions, reports, est, kept] = await Promise.all([store.db.reviews.count(), store.db.milestones.count(), store.db.sessions.toArray(), store.db.reports.toArray(), navigator.storage?.estimate?.().catch(() => undefined), navigator.storage?.persisted?.().catch(() => undefined)])
    setD({ Antworten: nf(reviews), Stufen: nf(milestones), Lernzeit: `${nf(Math.round(sessions.reduce((a, s) => a + s.ms, 0) / 60000))} Minuten`, 'Gemeldete Fehler': reports.length ? reports.map((r) => r.key).join(', ') : 'keine', Speicher: est?.usage ? `${nf(Math.round(est.usage / 1048576))} MB` : 'unbekannt', 'Speicher dauerhaft': kept ? 'ja' : 'nicht zugesichert' })
  })() }, [])
  const rows: [string, string][] = [
    ['Version', __VERSION__], ['Installiert', matchMedia('(display-mode: standalone)').matches ? 'ja' : 'nein, läuft im Browser'], ['Offline bereit', navigator.serviceWorker?.controller ? 'ja' : 'noch nicht'], ['Verbindung', navigator.onLine ? 'online' : 'offline'],
    ['Abgleich', !CLOUD_URL ? 'nicht eingerichtet' : sync.user?.isLoggedIn ? `angemeldet, ${sync.state?.phase ?? ''}` : 'nicht angemeldet'], ['Letzter Abgleich', when(sync.at)], ['Kontoart', sync.user?.license?.type === 'prod' ? 'fester Platz' : sync.user?.license?.type ?? 'unbekannt'],
    ...Object.entries(d), ['Inhalte', `${packs.length} Pakete, ${nf(packs.reduce((a, p) => a + p.cards.length, 0))} Karten, ${lessons.length} Lektionen, ${verbs.length} Verben, ${texts.length} Texte`],
    ['Spanische Stimmen', spanishVoices().map((v) => `${v.name} (${v.lang})`).join(', ') || 'keine'], ['Gewählte Stimme', bestVoice()?.name ?? 'keine'],
  ]
  return <Page title="Technik" parent="/einstellungen">
    <dl className="missing" style={{ marginTop: 16 }}>{rows.map(([k, v]) => <div key={k} style={{ gap: 20, padding: '6px 0' }}><dt>{k}</dt><dd style={{ textAlign: 'right', overflowWrap: 'anywhere' }}>{v}</dd></div>)}</dl>
    <div className="tools" style={{ marginTop: 16 }}><Listen text="Hola, esta es una prueba de sonido." /></div>
    <h2 style={{ marginTop: 22 }}>Aufnahme prüfen</h2><RecordTest />
  </Page>
}
const RecordTest = () => <div className="tools"><RecordButton text="Hola, esta es una prueba de sonido." /></div>

export const Sources = () => <Page title="Quellen und Lizenzen" parent="/einstellungen">
  <p className="lead-text">Karten, Lektionen, Übungen und Texte sind eigens für diese App geschrieben und einzeln gegengelesen.</p>
  <p className="lead-text">Wortauswahl nach der Häufigkeitsliste aus spanish_data von doozan, Lizenz CC BY-SA 3.0. Verbformen sind per Regel erzeugt.</p>
  <p className="lead-text">Schriften: Ibarra Real Nova und Fira Sans, beide SIL Open Font License 1.1.</p>
  <p className="lead-text">Bibliotheken: React, Dexie, dexie-cloud-addon, ts-fsrs, Workbox.</p>
</Page>

/* ---------- Anmeldung ---------- */
export function Login() {
  const [ui, setUi] = useState(() => (CLOUD_URL ? store.db.cloud.userInteraction.value : undefined))
  const [v, setV] = useState('')
  useEffect(() => { if (!CLOUD_URL) return; const s = store.db.cloud.userInteraction.subscribe((x) => { setUi(x); setV('') }); return () => s.unsubscribe() }, [])
  if (!ui) return null
  const kind = ui.type
  const title = kind === 'email' ? 'Anmelden' : kind === 'otp' ? 'Code eingeben' : kind === 'logout-confirmation' ? 'Abmelden' : 'Hinweis'
  const field = Object.keys(ui.fields ?? {})[0]
  const problem = ui.alerts?.find((a) => a.type === 'error' || a.type === 'warning')
  const code = problem && 'messageCode' in problem ? String(problem.messageCode) : ''
  const known: Record<string, string> = { INVALID_OTP: 'Der Code stimmt nicht. Schau noch einmal in die E-Mail.', INVALID_EMAIL: 'Das sieht nicht nach einer E-Mail-Adresse aus.', USER_NOT_REGISTERED: 'Dieses Konto hat keinen Zugang.', USER_NOT_ACCEPTED: 'Dieses Konto hat keinen Zugang.', USER_DEACTIVATED: 'Dieses Konto ist gesperrt.', LICENSE_LIMIT_REACHED: 'Es sind keine freien Plätze mehr da.' }
  return <div className="login" role="dialog" aria-modal="true" aria-label={title}><main className="page">
    <div className="top">{ui.cancelLabel !== null && <button type="button" className="text" onClick={() => ui.onCancel()}>Abbrechen</button>}</div>
    <h1>{title}</h1>
    <p className="lead-text">{kind === 'email' ? 'Du bekommst einen Code per E-Mail. Die Anmeldung gilt dauerhaft für dieses Gerät.' : kind === 'otp' ? 'Der Code steht in der E-Mail, die gerade kommt. Schau auch im Spam-Ordner nach.' : kind === 'logout-confirmation' ? 'Es gibt noch Antworten, die nicht abgeglichen sind.' : known[code] ?? 'Die Anmeldung hat nicht geklappt. Prüf die Verbindung und versuch es noch einmal.'}</p>
    {problem && kind !== 'message-alert' && <p role="alert">{known[code] ?? 'Das hat nicht geklappt. Versuch es noch einmal.'}</p>}
    <form className="form" onSubmit={(e) => { e.preventDefault(); (ui.onSubmit as (p: Record<string, string>) => void)(field ? { [field]: v.trim() } : {}) }}>
      {field && <label>{kind === 'otp' ? 'Code' : 'E-Mail-Adresse'}<input key={kind} className="field de" autoFocus name={field} type={kind === 'email' ? 'email' : 'text'} inputMode={kind === 'email' ? 'email' : undefined} autoComplete={kind === 'email' ? 'email' : 'one-time-code'} autoCapitalize={kind === 'otp' ? 'characters' : 'off'} autoCorrect="off" value={v} onChange={(e) => setV(e.target.value)} /></label>}
      <button className="main" disabled={!!field && !v.trim()}>{kind === 'email' ? 'Code schicken' : kind === 'otp' ? 'Anmelden' : 'Weiter'}</button>
    </form>
  </main></div>
}

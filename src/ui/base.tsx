import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { bestVoice, canRecord, play, record, speak, stopSpeaking, type Recording } from '../lib/audio.ts'
import { STAGE_NAMES } from '../lib/learn.ts'
import { back, go } from '../lib/router.ts'

/** Spanischer Text in der spanischen Schrift, für VoiceOver als Spanisch gekennzeichnet. */
export const Es = ({ children, className = '' }: { children: ReactNode; className?: string }) => <span lang="es" className={`es ${className}`}>{children}</span>

/** [x] wird gelb markiert. */
export function Marked({ text }: { text: string }) {
  return <>{text.split(/(\[[^\]]*\])/).map((t, i) => (t.startsWith('[') && t.endsWith(']') ? <span key={i} className="mark">{t.slice(1, -1)}</span> : <Fragment key={i}>{t}</Fragment>))}</>
}
/** *x* wird spanisch gesetzt, [x] darin gelb. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/(\*[^*]+\*)/).map((t, i) => (t.startsWith('*') && t.endsWith('*') && t.length > 2 ? <Es key={i} className="inl"><Marked text={t.slice(1, -1)} /></Es> : <Marked key={i} text={t} />))}</>
}
export function MarkedWord({ es, mark }: { es: string; mark: string | null }) {
  if (!mark) return <>{es}</>
  // Artikel stehen vorn, Endungen hinten
  const i = es.startsWith(mark) ? 0 : es.endsWith(mark) ? es.length - mark.length : es.indexOf(mark)
  if (i < 0) return <>{es}</>
  const lead = i === 0 ? ' lead' : ''
  return <>{es.slice(0, i)}<span className={`mark big${lead}`}>{mark}</span>{es.slice(i + mark.length)}</>
}

const SPOTS: Record<number, number[]> = { 0: [], 1: [50], 2: [38, 62], 3: [28, 50, 72] }
/** Kartenrahmen. Die Lücken zeigen den Lernstand: 3 neu, 0 gesprochen. */
export function Frame({ stage, children, className = '', as = 'div', onClick, label }: { stage: number; children: ReactNode; className?: string; as?: 'div' | 'button'; onClick?: () => void; label?: string }) {
  const T = as
  return (
    <T className={`frame ${className}`} onClick={onClick} {...(as === 'button' ? { type: 'button' as const } : {})}>
      {SPOTS[3 - stage]!.map((p) => <Fragment key={p}><i className="gap top" style={{ left: `${p}%` }} /><i className="gap bottom" style={{ left: `${p}%` }} /></Fragment>)}
      <span className="sr">{label ?? `Stufe: ${STAGE_NAMES[stage]}`}</span>
      {children}
    </T>
  )
}
const CUTS = [[], [[10, 16]], [[6, 10.5], [15.5, 20]], [[4, 7.5], [11.25, 14.75], [18.5, 22]]] as number[][][]
export function MiniFrame({ stage, silent }: { stage: number; silent?: boolean }) {
  const cuts = CUTS[3 - stage]!
  const edge = (y: number) => `M1 ${y}` + cuts.map((c) => `H${c[0]}M${c[1]} ${y}`).join('') + 'H25'
  return <svg {...(silent ? { 'aria-hidden': true } : { role: 'img', 'aria-label': STAGE_NAMES[stage] })} className="mini" width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="currentColor" strokeWidth="1.75"><path d={edge(1) + edge(29) + 'M1 1V29M25 1V29'} /></svg>
}

/** Großes Wort, das kleiner wird, statt abgeschnitten zu werden. */
export function BigWord({ children, text, as: T = 'p' }: { children: ReactNode; text: string; as?: 'p' | 'h1' }) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const fit = () => {
      el.style.fontSize = ''
      const start = parseFloat(getComputedStyle(el).fontSize)
      let size = text.length > 34 ? start * 0.55 : text.length > 22 ? start * 0.68 : text.length > 15 ? start * 0.82 : start
      el.style.fontSize = `${size}px`
      while (el.scrollWidth > el.clientWidth + 1 && size > 20) { size -= 2; el.style.fontSize = `${size}px` }
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el.parentElement!)
    void document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [text])
  return <T ref={ref as never} lang="es" className="big es">{children}</T>
}

const Icon = ({ children }: { children: ReactNode }) => <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
export const SpeakerIcon = () => <Icon><path d="M5 9.5v5h3.5L13 18.5v-13L8.5 9.5zM16.5 9a4.2 4.2 0 0 1 0 6" /></Icon>
const MicIcon = () => <Icon><rect x="9" y="3.5" width="6" height="10.5" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></Icon>
const StopIcon = () => <Icon><rect x="6.5" y="6.5" width="11" height="11" rx="1.5" /></Icon>

/** Erst normal, beim zweiten Tipp langsam. */
export function Listen({ text, hotkey }: { text: string; hotkey?: boolean }) {
  const [slowNext, setSlowNext] = useState(false)
  const [mute, setMute] = useState(false)
  useEffect(() => setSlowNext(false), [text])
  const run = () => {
    if (!bestVoice()) setMute(true)
    void speak(text, { slow: slowNext })
    setSlowNext(!slowNext)
  }
  const latest = useRef(run)
  latest.current = run
  useEffect(() => {
    if (!hotkey) return
    const on = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 'l' && !isTyping(e)) latest.current() }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [hotkey])
  return <>
    <button type="button" className="tool" onClick={(e) => { e.stopPropagation(); run() }}><SpeakerIcon />{slowNext ? 'Langsam' : 'Anhören'}</button>
    {mute && <span className="soft small">Auf diesem Gerät fehlt eine spanische Stimme.</span>}
  </>
}
/** Aufnehmen, dann Original und eigene Aufnahme nacheinander. Danach wird sie verworfen. */
export function Record({ text }: { text?: string }) {
  const [state, setState] = useState<'idle' | 'rec' | 'play'>('idle')
  const [error, setError] = useState('')
  const rec = useRef<Recording | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; void rec.current?.stop(); stopSpeaking() } }, [])
  if (!canRecord()) return null
  const tap = async () => {
    setError('')
    if (state === 'rec') {
      const r = rec.current
      rec.current = null
      setState('play')
      const blob = await r?.stop()
      if (blob && alive.current) { if (text) await speak(text); if (alive.current) await play(blob) }
      if (alive.current) setState('idle')
    } else if (state === 'idle') {
      try {
        const r = await record()
        if (!alive.current) { void r.stop(); return }
        rec.current = r
        setState('rec')
      } catch { setError('Das Mikrofon ist gesperrt. Du kannst es in den Einstellungen des Geräts freigeben.') }
    }
  }
  return <>
    <button type="button" className="tool" disabled={state === 'play'} onClick={(e) => { e.stopPropagation(); void tap() }}>{state === 'rec' ? <StopIcon /> : <MicIcon />}{state === 'rec' ? 'Stopp' : state === 'play' ? 'Vergleich' : 'Aufnehmen'}</button>
    {error && <span className="soft small" role="alert">{error}</span>}
  </>
}
export const isTyping = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') || e.metaKey || e.ctrlKey || e.altKey }

export const Link = ({ to, children, className, current }: { to: string; children: ReactNode; className?: string; current?: boolean }) => <a href={'#' + encodeURI(to)} className={className} aria-current={current ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(to) }}>{children}</a>
export function Row({ to, children, side, lang }: { to: string; children: ReactNode; side?: ReactNode; lang?: string }) {
  return <Link to={to} className="row"><span>{children}</span>{side != null && side !== '' && <span className="side" lang={lang}>{side}</span>}</Link>
}
export function Page({ title, parent, children, wide }: { title?: ReactNode; parent?: string; children: ReactNode; wide?: boolean }) {
  return <main className={`page${wide ? ' wide' : ''}`}>
    <div className="top">{parent && <button type="button" className="text" onClick={() => back(parent)}>Zurück</button>}</div>
    {title && <h1>{title}</h1>}
    {children}
  </main>
}

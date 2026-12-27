import type { Lesson } from '../lib/types.ts'
import { speak } from '../lib/audio.ts'
import { Es, Marked, Rich, SpeakerIcon } from './base.tsx'

const clean = (s: string) => s.replace(/[[\]*]/g, '')
export const Say = ({ text }: { text: string }) => <button type="button" className="icon" aria-label="Anhören" onClick={() => void speak(clean(text))}><SpeakerIcon /></button>
export function LessonBody({ lesson: l }: { lesson: Lesson }) {
  return <>
    <div className="rule">{l.rule.map((p, i) => <p key={i}><Rich text={p} /></p>)}</div>
    <div className="hero"><Es><Marked text={l.hero.es} /></Es><p className="soft">{l.hero.de}</p></div>
    {l.figure === 'zeitlinie' && <div style={{ marginTop: 28, maxWidth: 342 }}>
      <svg role="img" aria-label="Eine lange Linie für das Abendessen, darauf ein Punkt für das Klingeln" width="100%" viewBox="0 0 342 34"><path d="M0 17H342" stroke="var(--linie)" /><path d="M24 17H300" stroke="var(--tinte)" strokeWidth="8" /><circle cx="206" cy="17" r="14" fill="var(--gelb)" stroke="var(--tinte)" strokeWidth="2" /></svg>
      <div className="small" style={{ position: 'relative', height: 24, marginTop: 6 }}><span style={{ position: 'absolute', left: '7%' }}>lief schon</span><span style={{ position: 'absolute', left: '60%', transform: 'translateX(-50%)' }}>passierte</span></div>
    </div>}
    {l.tables?.map((t, i) => <div key={i} className="scroll"><table className="table">{t.title && <caption>{t.title}</caption>}
      {t.head && <thead><tr>{t.head.map((h, j) => <th key={j} scope="col">{h}</th>)}</tr></thead>}
      <tbody>{t.rows.map((r, j) => <tr key={j}>{r.map((c, k) => k === 0 && r.length > 1 && !c.includes('*') ? <th key={k} scope="row"><Rich text={c} /></th> : <td key={k}><Rich text={c} /></td>)}</tr>)}</tbody></table></div>)}
    <div className="section"><h2>Was oft schiefgeht</h2><p><Rich text={l.error.text} /></p>
      <div style={{ marginTop: 12 }}><p><span className="soft">Nicht: </span><Es className="inl">{l.error.wrong}</Es></p><p><span className="soft">Sondern: </span><Es className="inl"><Marked text={l.error.right} /></Es></p></div></div>
    <div className="section"><h2>Beispiele</h2>{l.examples.map((e) => <div key={e.es} className="pair"><div><Es><Marked text={e.es} /></Es><span className="soft small">{e.de}</span></div><Say text={e.es} /></div>)}</div>
  </>
}

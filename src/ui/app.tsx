import { useEffect } from 'react'
import { LEVELS, type Level } from '../lib/types.ts'
import { useRoute } from '../lib/router.ts'
import { lessonById, packById, verbById } from '../lib/content.ts'
import { Link } from './base.tsx'
import { ErrorRun, Errors, Home, Learn, LessonPage, LessonRun, Lessons, NotFound, PackPage, PackRun, Packs, resetErrors, Skills, VerbPage, VerbRun, Verbs, VerbTrainer } from './pages.tsx'
import { Conversation, LevelTest, Login, OwnCards, Placement, Settings, Sources, Tech, TextPage, Texts } from './more.tsx'

const AREAS = [['/', 'Lernen'], ['/vokabeln', 'Vokabeln'], ['/grammatik', 'Grammatik'], ['/verben', 'Verben'], ['/koennen', 'Was du schon kannst']] as const
const areaOf = (p: string) => p === '/' || p.startsWith('/lernen') ? '/' : /^\/(vokabeln|eigene|fehlerheft)/.test(p) ? '/vokabeln' : /^\/(grammatik|text|niveautest)/.test(p) ? '/grammatik' : p.startsWith('/verben') ? '/verben' : /^\/(koennen|einstufung|gespraech)/.test(p) ? '/koennen' : ''

function View({ path }: { path: string }) {
  const [a, b, c] = path.split('/').filter(Boolean)
  const level = LEVELS.includes(b as Level) ? (b as Level) : undefined
  switch (a) {
    case undefined: return <Home />
    case 'lernen': return <Learn />
    case 'vokabeln': return !b ? <Packs /> : !packById.has(b) ? <NotFound parent="/vokabeln" /> : c ? <PackRun key={path} id={b} mode={c} /> : <PackPage id={b} />
    case 'eigene': return <OwnCards />
    case 'fehlerheft': return b ? <ErrorRun /> : <Errors />
    case 'grammatik': return !b ? <Lessons /> : !lessonById.has(b) ? <NotFound parent="/grammatik" /> : c ? <LessonRun key={path} id={b} mode={c} /> : <LessonPage id={b} />
    case 'texte': return level ? <Texts level={level} /> : <NotFound parent="/grammatik" />
    case 'text': return <TextPage key={b} id={b ?? ''} />
    case 'niveautest': return level ? <LevelTest key={level} level={level} /> : <NotFound parent="/grammatik" />
    case 'verben': return !b ? <Verbs /> : b === 'ueben' ? <VerbTrainer /> : !verbById.has(b) ? <NotFound parent="/verben" /> : c ? <VerbRun key={path} id={b} /> : <VerbPage key={b} id={b} />
    case 'koennen': return <Skills />
    case 'einstufung': return <Placement />
    case 'gespraech': return <Conversation />
    case 'einstellungen': return <Settings />
    case 'technik': return <Tech />
    case 'quellen': return <Sources />
    default: return <NotFound />
  }
}
export function App() {
  const [path = '/', target] = useRoute().split('#')
  useEffect(() => { if (path === '/fehlerheft') resetErrors() }, [path])
  useEffect(() => { if (target) document.getElementById(target)?.scrollIntoView({ block: 'center' }) }, [path, target])
  const area = areaOf(path)
  return <div className="shell">
    <nav className="nav" aria-label="Bereiche">
      {AREAS.map(([to, name]) => <Link key={to} to={to} current={area === to}><span>{name}</span></Link>)}
      <Link to="/einstellungen" className="last" current={path === '/einstellungen'}><span>Einstellungen</span></Link>
    </nav>
    <View path={path} />
    <Login />
  </div>
}

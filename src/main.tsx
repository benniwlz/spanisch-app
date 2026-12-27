import './fonts.css'
import './style.css'
import { createRoot } from 'react-dom/client'
import { App } from './ui/app.tsx'
import { exerciseById, lessonById, verbs } from './lib/content.ts'
import { store } from './lib/store.ts'
import { setKnownForms } from './lib/text.ts'
import { accepted, conjugate, TENSES } from './lib/verbs.ts'
import { setVoice } from './lib/audio.ts'
import { getPref } from './ui/world.ts'

/**
 * Updates laden im Hintergrund und werden erst beim nächsten Start aktiv.
 * Wartet beim Start schon eine neue Version, wird sie jetzt übernommen, bevor etwas gezeigt wird.
 */
async function startWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const url = import.meta.env.BASE_URL + 'sw.js'
  const reg = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL)
  const first = !sessionStorage.getItem('spanisch-app:update')
  if (reg?.waiting && !sessionStorage.getItem('spanisch-app:update')) {
    sessionStorage.setItem('spanisch-app:update', '1')
    const changed = new Promise<boolean>((r) => { navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true }); setTimeout(() => r(false), 3000) })
    // Ist der alte Stand gerade beschäftigt, geht die erste Bitte ins Leere. Deshalb mehrmals
    const ask = () => reg.waiting?.postMessage({ type: 'SKIP_WAITING' })
    ask()
    const again = setInterval(ask, 400)
    const ok = await changed
    clearInterval(again)
    if (ok) { location.reload(); await new Promise(() => undefined) }
  }
  // Manche Browser aktivieren den neuen Stand beim Neuladen selbst und zeigen trotzdem noch die alte Seite
  const own = document.querySelector<HTMLScriptElement>('script[src*="/assets/index"]')?.src.split('/').pop()
  if (first && own && navigator.serviceWorker.controller) {
    const html = await fetch(import.meta.env.BASE_URL + 'index.html').then((r) => (r.ok ? r.text() : '')).catch(() => '')
    if (html.includes('/assets/index') && !html.includes(own)) { sessionStorage.setItem('spanisch-app:update', '1'); location.reload(); await new Promise(() => undefined) }
  }
  sessionStorage.removeItem('spanisch-app:update')
  void navigator.serviceWorker.register(url, { scope: import.meta.env.BASE_URL }).catch(() => undefined)
}

const root = createRoot(document.getElementById('app')!)
try {
  await startWorker()
  store.lessonExercises = (id) => lessonById.get(id)?.exercises.map((e) => e.id)
  store.lessonOfExercise = (id) => exerciseById.get(id)?.lesson.id
  const forms: string[] = []
  for (const v of verbs) for (const t of TENSES) if (!['perf', 'plus', 'futperf', 'condperf', 'subjperf', 'subjplus', 'impneg'].includes(t.id)) for (const f of conjugate(v, t.id)) if (f) forms.push(...accepted(f).map((x) => x.split(' ').at(-1)!))
  setKnownForms(forms)
  setVoice(getPref('stimme') || undefined)
  await store.load()
  store.startSync()
  // Nur im Testbau: Zugriff für den Abgleichstest
  if (import.meta.env.VITE_TESTBAU) Object.assign(window, { store })
  void navigator.storage?.persist?.()
  root.render(<App />)
} catch (e) {
  root.render(<main className="page"><h1>Die App konnte nicht starten</h1><p className="lead-text">Dein Lernstand ist noch gespeichert. Schließ die App ganz und öffne sie wieder.</p><p className="soft small lead-text">{String((e as Error)?.message ?? e)}</p></main>)
}

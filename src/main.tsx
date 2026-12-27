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
  const own = document.querySelector<HTMLScriptElement>('script[src*="/assets/index"]')?.src.split('/').pop()
  const tries = Number(sessionStorage.getItem('spanisch-app:update') ?? 0)
  if (navigator.serviceWorker.controller && own && tries < 3) {
    // Maßgeblich ist, welche Startseite der Service Worker ausliefert, nicht ein Ereignis des Browsers: Das kommt nicht überall zuverlässig
    const outdated = async () => {
      const html = await fetch(import.meta.env.BASE_URL + 'index.html').then((r) => (r.ok ? r.text() : '')).catch(() => '')
      return html.includes('/assets/index') && !html.includes(own)
    }
    let reload = await outdated()
    for (let i = 0; !reload && reg?.waiting && i < 12; i++) {
      reg.waiting.postMessage({ type: 'SKIP_WAITING' })
      await new Promise((r) => setTimeout(r, i ? 300 : 60))
      reload = await outdated()
    }
    if (reload) { sessionStorage.setItem('spanisch-app:update', String(tries + 1)); location.reload(); await new Promise(() => undefined) }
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

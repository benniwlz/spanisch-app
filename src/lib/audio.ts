/* Ton über die spanische Stimme des Geräts, Aufnahme nur im Arbeitsspeicher. */
let voices: SpeechSynthesisVoice[] = []
const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis
const refresh = () => { voices = synth?.getVoices() ?? [] }
if (synth) { refresh(); synth.addEventListener?.('voiceschanged', refresh) }

export const spanishVoices = () => { refresh(); return voices.filter((v) => v.lang.replace('_', '-').startsWith('es')) }
const NOVELTY = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/
function rank(v: SpeechSynthesisVoice): number {
  let n = 0
  if (v.lang.replace('_', '-') === 'es-ES') n += 100
  if (/premium/i.test(v.name + v.voiceURI)) n += 30
  else if (/enhanced|erweitert|mejorada/i.test(v.name + v.voiceURI)) n += 20
  if (/M[oó]nica|Marisol|Jorge/.test(v.name)) n += 10
  if (NOVELTY.test(v.name)) n -= 50
  if (v.localService) n += 5
  return n
}
let chosen: string | undefined
export const setVoice = (uri: string | undefined) => { chosen = uri }
export function bestVoice(): SpeechSynthesisVoice | undefined {
  const es = spanishVoices()
  return es.find((v) => v.voiceURI === chosen) ?? [...es].sort((a, b) => rank(b) - rank(a))[0]
}
export const voiceChoices = () => [...spanishVoices()].filter((v) => v.lang.replace('_', '-') === 'es-ES' && !NOVELTY.test(v.name)).sort((a, b) => rank(b) - rank(a))

/** Spricht einen Text. Endet auch, wenn das Gerät kein Ende meldet. */
export function speak(text: string, opts: { slow?: boolean; second?: boolean } = {}): Promise<void> {
  if (!synth) return Promise.resolve()
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/\s*\/\s*/g, ', ').replace(/…/g, ', '))
  u.lang = 'es-ES'
  const v = bestVoice()
  if (v) u.voice = v
  if (opts.second) { const other = voiceChoices().find((x) => x !== v); if (other) u.voice = other; else u.pitch = 0.8 }
  u.rate = opts.slow ? 0.6 : 0.95
  return new Promise((resolve) => {
    const limit = setTimeout(resolve, 4000 + text.length * (opts.slow ? 220 : 130))
    const done = () => { clearTimeout(limit); resolve() }
    u.onend = done
    u.onerror = done
    synth.speak(u)
  })
}
export const stopSpeaking = () => synth?.cancel()

/* ---------- Aufnahme ---------- */
type Session = { type: string }
const audioSession = (type: string) => { const s = (navigator as Navigator & { audioSession?: Session }).audioSession; if (s) try { s.type = type } catch { /* nicht unterstützt */ } }
export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export interface Recording { stop: () => Promise<Blob | null> }
export async function record(): Promise<Recording> {
  stopSpeaking()
  audioSession('play-and-record')
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t))
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined)
  const parts: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data) }
  const ended = new Promise<void>((r) => { rec.onstop = () => r() })
  rec.start()
  return {
    stop: async () => {
      if (rec.state !== 'inactive') rec.stop()
      await ended
      stream.getTracks().forEach((t) => t.stop())
      audioSession('playback')
      return parts.length ? new Blob(parts, { type: rec.mimeType }) : null
    },
  }
}
export function play(blob: Blob): Promise<void> {
  const url = URL.createObjectURL(blob)
  const a = new Audio(url)
  return new Promise((resolve) => {
    const done = () => { URL.revokeObjectURL(url); resolve() }
    a.onended = done
    a.onerror = done
    a.play().catch(done)
  })
}

import { useSyncExternalStore } from 'react'
const read = () => decodeURI(location.hash.replace(/^#/, '')) || '/'
let depth = 0
export const go = (path: string, replace = false) => {
  if (replace) location.replace('#' + path)
  else { depth++; location.hash = path }
  window.scrollTo(0, 0)
}
/** Zurück in der App, sonst zur Übersicht darüber. */
export const back = (parent: string) => { if (depth > 0) { depth--; history.back() } else go(parent, true) }
export const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, read)

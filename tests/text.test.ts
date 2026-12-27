import { expect, it } from 'vitest'
import { compare, fillGap, minutes, setKnownForms } from '../src/lib/text.ts'
it('wertet Antworten wie im Konzept', () => {
  setKnownForms(['hablo', 'habló', 'comí', 'tomo', 'tomó'])
  const v = (a: string, ...b: string[]) => compare(a, b).verdict
  expect(v('¿Dónde está?', 'dónde está')).toBe('richtig')
  expect(v('donde está', 'dónde está')).toBe('fast')
  expect(v('hablo', 'habló')).toBe('falsch')
  expect(v('comi', 'comí')).toBe('fast')
  expect(v('ano', 'año')).toBe('falsch')
  expect(v('tu', 'tú')).toBe('falsch')
  expect(v('', 'algo')).toBe('falsch')
  expect(v('Yo vivo en Madrid', 'Vivo en Madrid.', 'Yo vivo en Madrid.')).toBe('richtig')
})
it('nennt die Dauer', () => { expect(minutes(20000)).toBe('Unter einer Minute gelernt'); expect(minutes(24 * 60000)).toBe('24 Minuten gelernt'); expect(minutes(61 * 60000)).toBe('1 Stunde 1 Minuten gelernt'.replace('1 Minuten', '1 Minute')) })
it('füllt Lücken mit richtiger Großschreibung', () => { expect(fillGap('¿___ tú bien?', 'nadas')).toBe('¿Nadas tú bien?'); expect(fillGap('Tengo frío. ___ la ventana.', 'cierra')).toBe('Tengo frío. Cierra la ventana.'); expect(fillGap('Hay dos ___ aquí. (hotel)', 'hoteles')).toBe('Hay dos hoteles aquí.') })

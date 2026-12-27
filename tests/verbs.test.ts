import { describe, expect, it } from 'vitest'
import data from '../content/verbs.json'
import type { Tense, VerbData } from '../src/lib/types.ts'
import { attach, conjugate, explain, formText, patternsOf, stressIndex, TENSES } from '../src/lib/verbs.ts'
const verbs = data as unknown as VerbData[]
const v = (id: string) => verbs.find((x) => x.id === id)!
const f = (id: string, t: Tense) => conjugate(v(id), t).map((x) => (x ? formText(x) : null))
describe('Verbformen', () => {
  it('kennt 200 Verben, davon 120 unregelmäßige', () => { expect(verbs.length).toBe(200); expect(verbs.filter((x) => x.irregular).length).toBe(120) })
  it('beherrscht die häufigen Fallen', () => {
    expect(f('tener', 'indef')).toEqual(['tuve', 'tuviste', 'tuvo', 'tuvimos', 'tuvisteis', 'tuvieron'])
    expect(f('conducir', 'indef')).toEqual(['conduje', 'condujiste', 'condujo', 'condujimos', 'condujisteis', 'condujeron'])
    expect(f('hacer', 'indef')[2]).toBe('hizo')
    expect(f('buscar', 'indef')[0]).toBe('busqué')
    expect(f('llegar', 'subjpres')).toEqual(['llegue', 'llegues', 'llegue', 'lleguemos', 'lleguéis', 'lleguen'])
    expect(f('hablar', 'imp')).toEqual([null, 'habla', 'hable', 'hablemos', 'hablad', 'hablen'])
    expect(f('hablar', 'impneg')[4]).toBe('no habléis')
    expect(f('construir', 'pres')).toEqual(['construyo', 'construyes', 'construye', 'construimos', 'construís', 'construyen'])
    expect(f('dormir', 'subjpres')[3]).toBe('durmamos')
    expect(f('seguir', 'pres')[0]).toBe('sigo')
    expect(f('ver', 'subjpres')[0]).toBe('vea')
    expect(f('jugar', 'pres')[0]).toBe('juego')
    expect(f('reír', 'indef')[5]).toBe('rieron')
  })
  it('setzt Akzente bei angehängten Pronomen', () => {
    expect(f('levantarse', 'imp')).toEqual([null, 'levántate', 'levántese', 'levantémonos', 'levantaos', 'levántense'])
    expect(f('vestirse', 'imp')[4]).toBe('vestíos')
    expect(attach('di', 'me')).toBe('dime'); expect(attach('compra', 'lo')).toBe('cómpralo'); expect(attach('dé', 'me')).toBe('deme')
    expect(stressIndex('hablar')).toBe(4)
  })
  it('hat für jedes Verb und jede Zeit Formen und eine Erklärung', () => {
    for (const x of verbs) for (const t of TENSES) {
      const forms = conjugate(x, t.id)
      expect(forms.length).toBe(t.id === 'ger' || t.id === 'part' ? 1 : 6)
      for (const y of forms) if (y) expect(formText(y), x.id + t.id).toMatch(/^[a-záéíóúüñ ]+$/)
      expect(explain(x, t.id, verbs).length).toBeGreaterThan(10)
      expect((explain(x, t.id, verbs).match(/\*/g) ?? []).length % 2).toBe(0)
    }
  })
  it('ordnet jedes unregelmäßige Verb einem Muster zu', () => { expect(verbs.filter((x) => x.irregular && !patternsOf(x).length).map((x) => x.id)).toEqual([]) })
})

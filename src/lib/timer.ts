/** Zählt nur aktive Zeit: pausiert im Hintergrund und nach 2 Minuten ohne Eingabe. */
export const IDLE = 120000
export class ActiveTimer {
  ms = 0
  private last: number
  private input: number
  private hidden = false
  constructor(now = Date.now()) { this.last = now; this.input = now }
  tick(now = Date.now()) {
    if (!this.hidden) this.ms += Math.max(0, Math.min(now, this.input + IDLE) - this.last)
    this.last = Math.max(this.last, now)
  }
  touch(now = Date.now()) { this.tick(now); this.input = now }
  setHidden(hidden: boolean, now = Date.now()) { this.tick(now); this.hidden = hidden; if (!hidden) this.input = now }
}

import { chromium } from '@playwright/test'
import fs from 'node:fs'
const font = fs.readFileSync('node_modules/@fontsource/ibarra-real-nova/files/ibarra-real-nova-latin-600-normal.woff2').toString('base64')
const b = await chromium.launch(); const p = await b.newPage()
const make = async (file, size, inset, round) => {
  const s = size, w = 2.6 * s / 100, i = inset * s
  await p.setViewportSize({ width: s, height: s })
  await p.setContent(`<style>@font-face{font-family:I;src:url(data:font/woff2;base64,${font})}*{margin:0}body{width:${s}px;height:${s}px;background:${round ? 'transparent' : '#0e3b2c'}}
  .b{position:relative;width:${s}px;height:${s}px;background:#0e3b2c}.f{position:absolute;inset:${i}px;border:${w}px solid #fff;border-radius:${s * 0.06}px;display:flex;align-items:center;justify-content:center}
  .g{position:absolute;left:50%;width:${s * 0.1}px;height:${w}px;margin-left:-${s * 0.05}px;background:#0e3b2c}span{font:600 ${s * (1 - 2 * inset) * 0.78}px/1 I;color:#0e3b2c;background:linear-gradient(transparent 9%,#f5c518 9%,#f5c518 90%,transparent 90%);padding:0 ${s * 0.035}px;margin-top:-${s * 0.04}px}</style><div class="b"><div class="f"><i class="g" style="top:-${w}px"></i><i class="g" style="bottom:-${w}px"></i><span>ñ</span></div></div>`)
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150)
  await p.screenshot({ path: 'public/' + file, omitBackground: true })
}
await make('icon-192.png', 192, 0.14); await make('icon-512.png', 512, 0.14); await make('icon-maskable.png', 512, 0.22); await make('apple-touch-icon.png', 180, 0.14)
await b.close()

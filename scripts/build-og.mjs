#!/usr/bin/env node
/**
 * Rasterize public/og-cover.svg → public/og-cover.png at 1200×630.
 * Run after editing the SVG: `node scripts/build-og.mjs`
 * Uses @resvg/resvg-js (pure-rust, no system deps).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const src = 'public/og-cover.svg'
const out = 'public/og-cover.png'

const svg = readFileSync(src)
const resvg = new Resvg(svg, {
  fitTo: { mode: 'width', value: 1200 },
  background: '#0a0c10',
  font: {
    // Let resvg pick locally-installed sans-serif fonts. The SVG declares
    // Helvetica/Arial fallbacks so this works on any host.
    loadSystemFonts: true,
  },
})
const png = resvg.render().asPng()
writeFileSync(out, png)
console.log(`wrote ${out} (${(png.byteLength / 1024).toFixed(1)} KB)`)

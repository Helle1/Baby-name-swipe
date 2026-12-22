/** Renders the app icons into public/icons. Run after changing the drawing: npm run icons */
import { mkdirSync } from 'node:fs'
import sharp from 'sharp'

const HEART = 'M50 86S14 64 14 38a18 18 0 0 1 36-6 18 18 0 0 1 36 6c0 26-36 48-36 48z'
const STAR = 'M50 12 61 38l28 2-21 18 7 28-25-15-25 15 7-28-21-18 28-2z'

/** Two charms on a mobile: a star and a heart. */
const drawing = `
  <path d="M116 130h280" stroke="#f4b429" stroke-width="20" stroke-linecap="round"/>
  <path d="M256 60v70M176 130v90M336 130v120" stroke="#173f4a" stroke-width="8" stroke-linecap="round"/>
  <g transform="translate(96 200) scale(1.6)" fill="#f4b429" stroke="#f4b429" stroke-width="6" stroke-linejoin="round"><path d="${STAR}"/></g>
  <g transform="translate(246 236) scale(1.8)" fill="#cc3d66" stroke="#cc3d66" stroke-width="6" stroke-linejoin="round"><path d="${HEART}"/></g>`

const icon = (scale: number, radius: number) => Buffer.from(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${radius}" fill="#cfe4e6"/>
    <g transform="translate(256 256) scale(${scale}) translate(-256 -246)">${drawing}</g>
  </svg>`)
const badge = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="${HEART}" fill="#fff"/></svg>`)

const outputs: [string, Buffer, number][] = [
  ['icon-192', icon(1, 96), 192],
  ['icon-512', icon(1, 96), 512],
  ['icon-maskable-512', icon(0.78, 0), 512],
  ['apple-touch-icon', icon(0.92, 0), 180],
  ['badge', badge, 96],
]

mkdirSync('public/icons', { recursive: true })
for (const [name, svg, size] of outputs) {
  await sharp(svg, { density: 300 }).resize(size).png().toFile(`public/icons/${name}.png`)
}

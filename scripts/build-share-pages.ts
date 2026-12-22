/**
 * Runs after "vite build". Chat apps do not execute JavaScript when they create
 * a link preview, so invitations and names get small static pages with their
 * own Open Graph tags and image.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { nameSlug } from '../src/domain/links.ts'
import { parseNameFile, type NameRecord } from '../src/domain/nameFile.ts'
import { APP_URL } from './app-url.ts'

const LISTS = ['data/names/de-girl.csv', 'data/names/de-boy.csv']
const FONTS = [
  'node_modules/@expo-google-fonts/baloo-2/600SemiBold/Baloo2_600SemiBold.ttf',
  'node_modules/@expo-google-fonts/nunito/600SemiBold/Nunito_600SemiBold.ttf',
]
const TAGLINE = 'Findet gemeinsam den Vornamen, der euch beiden gefällt.'

const escape = (text: string) =>
  text.replace(/[&<>"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]!)

/** Breaks text into lines of at most the given number of characters. */
function wrap(text: string, width: number): string[] {
  const lines = ['']
  for (const word of text.split(' ')) {
    if (lines.at(-1) !== '' && `${lines.at(-1)} ${word}`.length > width) lines.push(word)
    else lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim()
  }
  return lines
}

function renderImage(title: string, text: string): Buffer {
  const titleSize = Math.min(170, 1650 / title.length)
  const lines = wrap(text, 46).map((line, i) => `<text x="600" y="${430 + i * 52}" font-size="40">${escape(line)}</text>`)
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
      <rect width="1200" height="630" fill="#cfe4e6"/>
      <path d="M420 40h360" stroke="#f4b429" stroke-width="12" stroke-linecap="round"/>
      <rect x="80" y="110" width="1040" height="450" rx="48" fill="#fff"/>
      <path d="M600 40v104" stroke="#4d6d75" stroke-width="4"/>
      <circle cx="600" cy="146" r="10" fill="#cfe4e6"/>
      <g fill="#173f4a" text-anchor="middle" font-family="Nunito">
        <text x="600" y="330" font-family="Baloo 2" font-size="${titleSize}">${escape(title)}</text>
        ${lines.join('')}
        <text x="600" y="606" font-size="26">Baby Name Finder</text>
      </g>
    </svg>`
  return new Resvg(svg, { font: { fontFiles: FONTS, loadSystemFonts: false, defaultFontFamily: 'Nunito' } }).render().asPng()
}

interface Page {
  path: string
  title: string
  description: string
  image: string
  body: string
  script?: string
}

function writePage({ path, title, description, image, body, script }: Page): void {
  mkdirSync(`dist/${path}`, { recursive: true })
  writeFileSync(`dist/${path}/index.html`, `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${APP_URL}${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${APP_URL}${path}/">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${APP_URL}icons/icon-192.png">
<style>
body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;padding:24px;box-sizing:border-box;background:#e3f0f1;color:#173f4a;font:1.1rem/1.5 system-ui,sans-serif;text-align:center}
h1{margin:0;font-size:clamp(2.2rem,12vw,4rem);line-height:1.1;overflow-wrap:anywhere}p{margin:0;max-width:32rem}
a{padding:12px 24px;border-radius:24px;background:#17616f;color:#fff;font-weight:700;text-decoration:none}
</style>
</head>
<body>
${body}
${script ? `<script>${script}</script>` : ''}
</body>
</html>
`)
}

function writeNamePage(record: NameRecord): string {
  const slug = nameSlug(record.name)
  const { origin, meaning } = record.texts.de!
  const description = [meaning, origin && `Herkunft: ${origin}`].filter(Boolean).join('. ')
  writeFileSync(`dist/og/${slug}.png`, renderImage(record.name, meaning || `Herkunft: ${origin}`))
  writePage({
    path: `n/${slug}`,
    title: `Wie findest du ${record.name}?`,
    description,
    image: `og/${slug}.png`,
    body: `<h1>${escape(record.name)}</h1><p>${escape(description)}</p><p>${TAGLINE}</p><a href="${APP_URL}">Baby Name Finder öffnen</a>`,
  })
  return slug
}

mkdirSync('dist/og', { recursive: true })
writeFileSync('dist/og/app.png', renderImage('Baby Name Finder', TAGLINE))
writePage({
  path: 'invite',
  title: 'Finden wir gemeinsam einen Namen?',
  description: 'Du bist eingeladen. Jeder wischt für sich, und wo ihr euch einig seid, zeigt euch die App.',
  image: 'og/app.png',
  body: `<h1>Baby Name Finder</h1><p>${TAGLINE}</p><a id="open" href="${APP_URL}">Einladung öffnen</a>`,
  // The token stays behind the "#" and never reaches the web server.
  script: `var t=location.hash.slice(1);if(/^[0-9a-f]{64}$/.test(t)){var u='../#/join/'+t;document.getElementById('open').href=u;location.replace(u)}`,
})

const records = LISTS.flatMap((file) => parseNameFile(readFileSync(file, 'utf8')).records).filter((record) => record.texts.de)
const slugs = new Set(records.map(writeNamePage))
writeFileSync('dist/n/index.json', JSON.stringify([...slugs]))
console.log(`${slugs.size} name pages written`)

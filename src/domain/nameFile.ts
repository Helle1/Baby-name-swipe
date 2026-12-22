import { isKnownStyle } from './nameStyles.ts'

/**
 * The import format for name lists: a semicolon-separated file that Excel opens
 * directly. Only "name" is required. Texts per language use the columns
 * origin_<language> and meaning_<language>, e.g. origin_de. "styles" holds the
 * comma-separated codes from nameStyles.ts; unknown codes are ignored.
 */
export interface NameText {
  origin: string
  meaning: string
}

export interface NameRecord {
  name: string
  count: number
  variants: string[]
  styles: string[]
  texts: Record<string, NameText>
}

export interface ParsedNameFile {
  records: NameRecord[]
  /** One-based line numbers that could not be read. */
  invalidLines: number[]
}

export const TEMPLATE_CSV = [
  'name;count;variants;styles;origin_de;meaning_de;origin_en;meaning_en',
  'Anna;39543;Ánna;german,italian,slavic,christian;Hebräisch;die Begnadete, Form von Hannah;Hebrew;favour, grace, form of Hannah',
  'Beispielname;12;;;;;;',
].join('\r\n')

const LIST_LINE = /^(.+?)\s*\(([\d.]+)\)$/
const MAX_NAME_LENGTH = 60

/** Reads the CSV format above, or plain lines such as "Anna (39.543)". */
export function parseNameFile(content: string): ParsedNameFile {
  const lines = content.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  const headerIndex = lines.findIndex((line) => line.trim() !== '')
  const header = lines[headerIndex] ?? ''
  const separator = ['\t', ';', ','].find((candidate) => header.includes(candidate)) ?? ';'
  const columns = splitCsvLine(header, separator).map((column) => column.toLowerCase())
  const isCsv = columns.includes('name')

  const result: ParsedNameFile = { records: [], invalidLines: [] }
  lines.forEach((line, index) => {
    if (line.trim() === '' || (isCsv && index <= headerIndex)) return
    const record = isCsv ? parseCsvRecord(splitCsvLine(line, separator), columns) : parseListLine(line)
    if (record) result.records.push(record)
    else result.invalidLines.push(index + 1)
  })
  return result
}

function parseListLine(line: string): NameRecord | null {
  const match = LIST_LINE.exec(line.trim())
  const name = cleanName(match?.[1] ?? line)
  return name ? { name, count: parseCount(match?.[2] ?? ''), variants: [], styles: [], texts: {} } : null
}

function parseCsvRecord(cells: string[], columns: string[]): NameRecord | null {
  const cell = (column: string) => cells[columns.indexOf(column)] ?? ''
  const name = cleanName(cell('name'))
  const count = parseCount(cell('count'))
  if (!name || Number.isNaN(count)) return null

  const texts: Record<string, NameText> = {}
  for (const column of columns) {
    const language = /^(?:origin|meaning)_([a-z]{2})$/.exec(column)?.[1]
    if (!language || texts[language]) continue
    const text = { origin: cell(`origin_${language}`), meaning: cell(`meaning_${language}`) }
    if (text.origin || text.meaning) texts[language] = text
  }
  const list = (column: string) => cell(column).split(',').map((value) => value.trim()).filter(Boolean)
  return { name, count, variants: list('variants'), styles: list('styles').filter(isKnownStyle), texts }
}

function cleanName(value: string): string | null {
  const name = value.normalize('NFC').trim()
  return name !== '' && name.length <= MAX_NAME_LENGTH ? name : null
}

function parseCount(value: string): number {
  const digits = value.replace(/[.\s]/g, '')
  if (digits === '') return 0
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN
}

function splitCsvLine(line: string, separator: string): string[] {
  const cells: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const char = line[i]!
    if (quoted) {
      if (char !== '"') cell += char
      else if (line[i + 1] === '"') cell += line[++i]
      else quoted = false
    } else if (char === '"' && cell.trim() === '') {
      quoted = true
      cell = ''
    } else if (char === separator) {
      cells.push(cell.trim())
      cell = ''
    } else {
      cell += char
    }
  }
  cells.push(cell.trim())
  return cells
}

export function toCsv(records: readonly NameRecord[], languages: readonly string[]): string {
  const header = ['name', 'count', 'variants', 'styles', ...languages.flatMap((l) => [`origin_${l}`, `meaning_${l}`])]
  const rows = records.map((record) => [
    record.name,
    record.count ? String(record.count) : '',
    record.variants.join(','),
    record.styles.join(','),
    ...languages.flatMap((l) => [record.texts[l]?.origin ?? '', record.texts[l]?.meaning ?? '']),
  ])
  return [header, ...rows].map((row) => row.map(quoteCell).join(';')).join('\n') + '\n'
}

function quoteCell(value: string): string {
  return /[";\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value
}

/** Where a name is at home or sounds like it is. A name can have several styles. */
export const NAME_STYLES = [
  'german', 'english', 'french', 'italian', 'iberian', 'nordic', 'celtic', 'slavic', 'hungarian', 'romanian', 'greek',
  'hebrew', 'turkish', 'arabic', 'persian', 'albanian', 'asian',
] as const
/** Describes the name, never the faith of a family. Stored together with the styles. */
export const NAME_TRADITIONS = ['christian', 'muslim'] as const

export type NameStyle = (typeof NAME_STYLES)[number]
export type NameTradition = (typeof NAME_TRADITIONS)[number]

const known: ReadonlySet<string> = new Set([...NAME_STYLES, ...NAME_TRADITIONS])

export const isKnownStyle = (value: string): value is NameStyle | NameTradition => known.has(value)
export const isTradition = (value: string): value is NameTradition => (NAME_TRADITIONS as readonly string[]).includes(value)

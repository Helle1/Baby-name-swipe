export type AppLink = { kind: 'invite' | 'access'; token: string }

/**
 * Tokens travel after the "#", so browsers never send them to the web server
 * and link previews cannot use them.
 */
export function inviteUrl(appUrl: string, token: string): string {
  return `${appUrl}invite/#${token}`
}

export function accessUrl(appUrl: string, token: string): string {
  return `${appUrl}#/access/${token}`
}

/** Finds an invite or access link in pasted text, such as a whole chat message. */
export function parseLink(text: string): AppLink | null {
  const invite = /invite\/?#([0-9a-f]{64})\b/.exec(text) ?? /#\/join\/([0-9a-f]{64})\b/.exec(text)
  if (invite) return { kind: 'invite', token: invite[1]! }
  const access = /#\/access\/([0-9a-f]{64})\b/.exec(text)
  return access ? { kind: 'access', token: access[1]! } : null
}

/** URL-safe and unique per spelling: Zoe and Zoë get different pages. */
export function nameSlug(name: string): string {
  return name
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^a-z0-9-]/gu, (char) => `_${char.codePointAt(0)!.toString(16)}`)
}

export function nameUrl(appUrl: string, slug: string): string {
  return `${appUrl}n/${slug}/`
}

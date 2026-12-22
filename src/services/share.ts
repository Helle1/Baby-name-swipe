export const appUrl = new URL(import.meta.env.BASE_URL, location.origin).href

export type ShareResult = 'shared' | 'copied' | 'cancelled'

/** Opens the system share sheet, or copies the link where there is none. */
export async function share(text: string, url: string): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  await navigator.clipboard.writeText(`${text} ${url}`)
  return 'copied'
}

let pageIndex: Promise<Set<string>> | undefined

/** Slugs of the names that have their own preview page (see scripts/build-share-pages.ts). */
export function sharePageSlugs(): Promise<Set<string>> {
  pageIndex ??= fetch(`${import.meta.env.BASE_URL}n/index.json`)
    .then(async (response) => new Set<string>(response.ok ? await response.json() : []))
    .catch(() => {
      pageIndex = undefined
      return new Set<string>()
    })
  return pageIndex
}

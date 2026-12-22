/** iPads call themselves Macs, but no Mac has a touchscreen. */
export const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** Whether the app runs from the home screen instead of a browser tab. */
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches

import { watchEffect } from 'vue'
import { createI18n } from 'vue-i18n'
import { usePreference } from '../services/preferences'
import { de, type Messages } from './de'
import { en } from './en'

/** To add a language, add its messages here. TypeScript reports missing texts. */
export const UI_LANGUAGES = { de: 'Deutsch', en: 'English' } as const
export type UiLanguage = keyof typeof UI_LANGUAGES

/** Languages for which name lists exist or are planned. */
export const NAME_LOCALES = ['de'] as const
export const DEFAULT_NAME_LOCALE = NAME_LOCALES[0]

const browserLanguage = navigator.language.slice(0, 2)
export const language = usePreference<UiLanguage>(
  'language', browserLanguage in UI_LANGUAGES ? (browserLanguage as UiLanguage) : 'en')

export const i18n = createI18n<[Messages], UiLanguage, false>({
  legacy: false, locale: language.value, fallbackLocale: 'de', messages: { de, en },
})

watchEffect(() => {
  i18n.global.locale.value = language.value
  document.documentElement.lang = language.value
})

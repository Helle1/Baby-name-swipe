import { ref, watch, type Ref } from 'vue'

/** A small setting that stays on this device. */
export function usePreference<T extends string | boolean>(key: string, fallback: T): Ref<T> {
  const storageKey = `bnf-${key}`
  const stored = localStorage.getItem(storageKey)
  const preference = ref(stored === null ? fallback : JSON.parse(stored)) as Ref<T>
  watch(preference, (value) => localStorage.setItem(storageKey, JSON.stringify(value)))
  return preference
}

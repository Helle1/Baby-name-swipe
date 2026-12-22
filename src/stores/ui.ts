import { defineStore } from 'pinia'
import { ref } from 'vue'
import { usePreference } from '../services/preferences'

interface InstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const useUiStore = defineStore('ui', () => {
  const toast = ref('')
  const matchHints = usePreference('match-hints', true)
  const installPrompt = ref<InstallPromptEvent | null>(null)
  let timer: number | undefined

  function showToast(message: string): void {
    toast.value = message
    clearTimeout(timer)
    timer = window.setTimeout(() => (toast.value = ''), 3500)
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt.value = event as InstallPromptEvent
  })
  window.addEventListener('appinstalled', () => (installPrompt.value = null))

  async function install(): Promise<void> {
    await installPrompt.value?.prompt()
    installPrompt.value = null
  }

  return { toast, matchHints, installPrompt, showToast, install }
})

import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { errorCode } from '../services/errors'
import { useUiStore } from '../stores/ui'

/** Runs a server action, blocks double taps and shows errors as a toast. */
export function useAction() {
  const { t } = useI18n()
  const ui = useUiStore()
  const busy = ref(false)

  async function run(action: () => Promise<void>): Promise<void> {
    if (busy.value) return
    busy.value = true
    try {
      await action()
    } catch (error) {
      ui.showToast(t(`errors.${errorCode(error)}`))
    } finally {
      busy.value = false
    }
  }
  return { busy, run }
}

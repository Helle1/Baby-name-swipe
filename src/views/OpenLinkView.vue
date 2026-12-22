<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { accessUrl, inviteUrl, type AppLink } from '../domain/links'
import { errorCode } from '../services/errors'
import { appUrl } from '../services/share'
import { useCoupleStore } from '../stores/couple'
import { useUiStore } from '../stores/ui'

const props = defineProps<{ kind: AppLink['kind']; token: string }>()
const { t } = useI18n()
const router = useRouter()
const couple = useCoupleStore()
const ui = useUiStore()

const busy = ref(false)
const error = ref('')
const confirmReplace = ref(false)

const isInvite = computed(() => props.kind === 'invite')
/** An installed iPhone app does not share its storage with Safari. */
const needsInstallFirst = /iPhone|iPad|iPod/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches

async function open(replace: boolean) {
  busy.value = true
  error.value = ''
  confirmReplace.value = false
  try {
    await couple.openLink({ kind: props.kind, token: props.token }, replace)
    await router.replace('/swipe')
  } catch (cause) {
    const code = errorCode(cause)
    if (code === 'already_member') confirmReplace.value = true
    else error.value = t(`errors.${code}`)
  } finally {
    busy.value = false
  }
}

async function copyLink() {
  const build = isInvite.value ? inviteUrl : accessUrl
  await navigator.clipboard.writeText(build(appUrl, props.token))
  ui.showToast(t('common.copied'))
}
</script>

<template>
  <main class="page">
    <h1>{{ $t(isInvite ? 'join.title' : 'join.accessTitle') }}</h1>
    <p>{{ $t(isInvite ? 'join.text' : 'join.accessText') }}</p>
    <section v-if="needsInstallFirst" class="panel stack">
      <p>{{ $t('join.iosHint') }}</p>
      <button class="button" @click="copyLink">{{ $t('join.copyLink') }}</button>
    </section>
    <button class="button primary" :disabled="busy" @click="open(false)">
      {{ $t(isInvite ? 'join.accept' : 'join.accessAccept') }}
    </button>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <RouterLink to="/help">{{ $t('more.help') }}</RouterLink>
    <ConfirmDialog
      v-if="confirmReplace" :title="$t('join.replaceTitle')" :text="$t('join.replaceText')"
      :confirm="$t('join.replaceAccept')" @confirm="open(true)" @cancel="confirmReplace = false"
    />
  </main>
</template>

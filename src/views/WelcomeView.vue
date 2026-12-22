<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import MobileCharm from '../components/MobileCharm.vue'
import SearchForm from '../components/SearchForm.vue'
import { parseLink } from '../domain/links'
import type { NewSearch } from '../services/coupleApi'
import { errorCode } from '../services/errors'
import { useCoupleStore } from '../stores/couple'

const { t } = useI18n()
const router = useRouter()
const couple = useCoupleStore()

const busy = ref(false)
const error = ref('')
const link = ref('')
const linkError = ref('')

async function start(search: NewSearch) {
  busy.value = true
  error.value = ''
  try {
    await couple.start(search)
    await router.replace('/swipe')
  } catch (cause) {
    error.value = t(`errors.${errorCode(cause)}`)
  } finally {
    busy.value = false
  }
}

function openLink() {
  const parsed = parseLink(link.value)
  if (!parsed) linkError.value = t('welcome.linkInvalid')
  else void router.push(`/${parsed.kind === 'invite' ? 'join' : 'access'}/${parsed.token}`)
}
</script>

<template>
  <main class="page">
    <div class="mobile" aria-hidden="true">
      <span v-for="index in 5" :key="index" :style="{ '--drop': `${[30, 56, 38, 62, 26][index - 1]}px` }">
        <MobileCharm :index="index - 1" />
      </span>
    </div>
    <header class="stack">
      <h1>{{ $t('welcome.title') }}</h1>
      <p>{{ $t('welcome.intro') }}</p>
    </header>
    <p v-if="couple.wasRemoved" class="panel">{{ $t('welcome.removed') }}</p>
    <section class="panel stack">
      <h2>{{ $t('welcome.start') }}</h2>
      <SearchForm :busy="busy" @submit="start" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <p class="soft small">{{ $t('welcome.noAccount') }}</p>
    </section>
    <section class="panel">
      <form class="stack" @submit.prevent="openLink">
        <h2>{{ $t('welcome.haveLink') }}</h2>
        <p class="small">{{ $t('welcome.linkHint') }}</p>
        <label class="field">{{ $t('welcome.linkLabel') }}<input v-model="link" autocomplete="off" /></label>
        <p v-if="linkError" class="error" role="alert">{{ linkError }}</p>
        <button class="button">{{ $t('welcome.openLink') }}</button>
      </form>
    </section>
    <footer class="row small">
      <RouterLink to="/help">{{ $t('more.help') }}</RouterLink>
      <RouterLink to="/imprint">{{ $t('more.imprint') }}</RouterLink>
      <RouterLink to="/privacy">{{ $t('more.privacy') }}</RouterLink>
    </footer>
  </main>
</template>

<style scoped>
.mobile { display: flex; justify-content: space-around; margin: 8px 24px 0; border-top: 6px solid var(--sun); border-radius: 3px; }
.mobile span { display: grid; justify-items: center; align-content: start; }
.mobile span::before { content: ''; width: 2px; height: var(--drop); background: var(--ink-soft); }
.mobile svg { width: 38px; height: 38px; margin-top: -4px; }
footer { gap: 20px; justify-content: center; }
footer a { padding: 10px 0; }
</style>

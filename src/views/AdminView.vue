<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AdminImport from '../components/AdminImport.vue'
import { useAction } from '../components/useAction'
import { adminApi, type CatalogSummary, type UsageCount } from '../services/adminApi'

const { t } = useI18n()
const { busy, run } = useAction()

const isSignedIn = ref(false)
const email = ref('')
const password = ref('')
const error = ref('')
const catalogs = ref<CatalogSummary[]>([])
const usage = ref<UsageCount[]>([])

const EVENTS = [
  'app_opened', 'active_member', 'couple_created', 'partner_joined', 'search_created',
  'invite_created', 'invite_shared', 'name_shared', 'app_installed',
] as const
const usageDays = computed(() => {
  const days = new Map<string, Record<string, number>>()
  for (const { day, event, count } of usage.value) days.set(day, { ...days.get(day), [event]: count })
  return [...days]
})

const load = () => run(async () => {
  const isAdmin = await adminApi.isAdmin()
  if (isAdmin) ({ catalogs: catalogs.value, usage: usage.value } = await adminApi.overview())
  isSignedIn.value = isAdmin
})
async function signIn() {
  error.value = ''
  await run(async () => {
    if (!(await adminApi.signIn(email.value, password.value))) error.value = t('admin.wrongLogin')
    else if (!(await adminApi.isAdmin())) error.value = t('errors.not_an_admin')
  })
  password.value = ''
  if (!error.value) await load()
}
async function signOut() {
  await adminApi.signOut()
  isSignedIn.value = false
}
onMounted(load)
</script>

<template>
  <main class="page">
    <h1>{{ $t('admin.title') }}</h1>
    <form v-if="!isSignedIn" class="panel stack" @submit.prevent="signIn">
      <label class="field">{{ $t('admin.email') }}<input v-model="email" type="email" autocomplete="username" required /></label>
      <label class="field">{{ $t('admin.password') }}<input v-model="password" type="password" autocomplete="current-password" required /></label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="button primary" :disabled="busy">{{ $t('admin.signIn') }}</button>
    </form>
    <template v-else>
      <section class="panel stack">
        <h2>{{ $t('admin.lists') }}</h2>
        <div class="scroll">
          <table>
            <thead><tr><th>{{ $t('admin.language') }}</th><th>{{ $t('admin.gender') }}</th><th>{{ $t('admin.names') }}</th><th>{{ $t('admin.withMeaning') }}</th></tr></thead>
            <tbody>
              <tr v-for="catalog in catalogs" :key="catalog.locale + catalog.gender">
                <td>{{ catalog.locale }}</td><td>{{ $t(`genderList.${catalog.gender}`) }}</td>
                <td>{{ $n(catalog.names) }}</td><td>{{ $n(catalog.withMeaning) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <AdminImport @imported="load" />
      <section class="panel stack">
        <h2>{{ $t('admin.usage') }}</h2>
        <p class="soft small">{{ $t('admin.usageHint') }}</p>
        <div class="scroll">
          <table>
            <thead><tr><th>{{ $t('admin.day') }}</th><th v-for="event in EVENTS" :key="event">{{ $t(`admin.events.${event}`) }}</th></tr></thead>
            <tbody>
              <tr v-for="[day, counts] in usageDays" :key="day">
                <td class="day">{{ $d(new Date(day)) }}</td><td v-for="event in EVENTS" :key="event">{{ $n(counts[event] ?? 0) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <button class="button" @click="signOut">{{ $t('admin.signOut') }}</button>
    </template>
  </main>
</template>

<style scoped>
.scroll { overflow-x: auto; }
table { border-collapse: collapse; font-size: .9rem; font-variant-numeric: tabular-nums; }
th, td { padding: 8px 14px 8px 0; border-bottom: 1px solid var(--line); text-align: left; vertical-align: bottom; }
.day { white-space: nowrap; }
</style>

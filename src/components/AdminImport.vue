<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseNameFile, TEMPLATE_CSV, type ParsedNameFile } from '../domain/nameFile'
import { mergeRareSpellings, RARE_NAME_THRESHOLD } from '../domain/nameVariants'
import type { Gender } from '../domain/types'
import { DEFAULT_NAME_LOCALE } from '../i18n'
import { adminApi } from '../services/adminApi'
import { useUiStore } from '../stores/ui'
import { useAction } from './useAction'

const emit = defineEmits<{ imported: [] }>()
const { t, n } = useI18n()
const ui = useUiStore()
const { busy, run } = useAction()

const locale = ref<string>(DEFAULT_NAME_LOCALE)
const gender = ref<Gender>('girl')
const collapse = ref(false)
const replace = ref(false)
const parsed = ref<ParsedNameFile | null>(null)

const names = computed(() => {
  const records = parsed.value?.records ?? []
  return collapse.value ? mergeRareSpellings(records) : records
})
const withText = computed(() => names.value.filter((name) => Object.keys(name.texts).length > 0).length)
const templateUrl = `data:text/csv;charset=utf-8,${encodeURIComponent('\uFEFF' + TEMPLATE_CSV)}`

async function readFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  parsed.value = file ? parseNameFile(await file.text()) : null
}
const submit = () => run(async () => {
  const count = await adminApi.importNames(locale.value, gender.value, names.value, replace.value)
  ui.showToast(t('admin.imported', { count: n(count) }))
  emit('imported')
})
</script>

<template>
  <form class="panel stack" @submit.prevent="submit">
    <h2>{{ $t('admin.import') }}</h2>
    <p class="small">{{ $t('admin.formatHint') }}</p>
    <a :href="templateUrl" download="names-template.csv">{{ $t('admin.template') }}</a>
    <label class="field">{{ $t('admin.file') }}<input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" required @change="readFile" /></label>
    <label class="field">{{ $t('admin.language') }}<input v-model.trim="locale" pattern="[a-z]{2}(-[A-Z]{2})?" required /></label>
    <label class="field">
      {{ $t('admin.gender') }}
      <select v-model="gender">
        <option value="girl">{{ $t('genderList.girl') }}</option>
        <option value="boy">{{ $t('genderList.boy') }}</option>
      </select>
    </label>
    <label class="check"><input v-model="collapse" type="checkbox" /><span>{{ $t('admin.collapse', { threshold: RARE_NAME_THRESHOLD }) }}<br /><small class="soft">{{ $t('admin.collapseHint') }}</small></span></label>
    <label class="check"><input v-model="replace" type="checkbox" /><span>{{ $t('admin.replace') }}<br /><small class="soft">{{ $t('admin.replaceHint') }}</small></span></label>
    <template v-if="parsed">
      <p><b>{{ $t('admin.preview', { count: $n(names.length), texts: $n(withText) }) }}</b></p>
      <p v-if="parsed.invalidLines.length" class="error">
        {{ $t('admin.invalid', { lines: parsed.invalidLines.slice(0, 20).join(', ') }) }}
      </p>
    </template>
    <button class="button primary" :disabled="busy || names.length === 0">{{ $t('admin.submit') }}</button>
  </form>
</template>

<style scoped>
.check { display: flex; gap: 12px; align-items: flex-start; padding: 6px 0; }
.check input { flex: none; width: 24px; height: 24px; margin: 0; accent-color: var(--action); }
</style>

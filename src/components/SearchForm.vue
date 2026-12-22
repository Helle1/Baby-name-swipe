<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SearchGender } from '../domain/types'
import { DEFAULT_NAME_LOCALE } from '../i18n'
import type { NewSearch } from '../services/coupleApi'

defineProps<{ busy: boolean }>()
const emit = defineEmits<{ submit: [search: NewSearch] }>()
const { t } = useI18n()

const GENDERS: SearchGender[] = ['girl', 'boy', 'any']
const label = ref('')
const gender = ref<SearchGender>('any')

function submit() {
  emit('submit', {
    label: label.value.trim() || t('searchForm.defaultLabel'), gender: gender.value, nameLocale: DEFAULT_NAME_LOCALE,
  })
}
</script>

<template>
  <form class="stack" @submit.prevent="submit">
    <fieldset>
      <legend>{{ $t('searchForm.gender') }}</legend>
      <label v-for="option in GENDERS" :key="option">
        <input v-model="gender" type="radio" name="gender" :value="option" />
        <span>{{ $t(`gender.${option}`) }}</span>
      </label>
    </fieldset>
    <label class="field">
      {{ $t('searchForm.label') }}
      <input v-model="label" maxlength="40" :placeholder="$t('searchForm.placeholder')" />
    </label>
    <button class="button primary" :disabled="busy">{{ $t('searchForm.submit') }}</button>
  </form>
</template>

<style scoped>
form { gap: 18px; }
fieldset { margin: 0; padding: 0; border: 0; display: flex; flex-wrap: wrap; gap: 8px; }
legend { margin-bottom: 6px; padding: 0; font-weight: 700; }
fieldset label { flex: 1; position: relative; }
input[type='radio'] { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
fieldset span {
  display: grid; place-content: center; min-height: 48px; padding: 6px 14px; border: 2px solid var(--line);
  border-radius: 14px; text-align: center; white-space: nowrap;
}
input:checked + span { border-color: var(--action); background: var(--sky-deep); font-weight: 700; }
input:focus-visible + span { outline: 3px solid var(--action); outline-offset: 2px; }
</style>

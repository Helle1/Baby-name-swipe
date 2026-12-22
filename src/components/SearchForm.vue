<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SearchGender } from '../domain/types'
import { DEFAULT_NAME_LOCALE } from '../i18n'
import type { NewSearch } from '../services/coupleApi'
import OptionGroup from './OptionGroup.vue'

defineProps<{ busy: boolean }>()
const emit = defineEmits<{ submit: [search: NewSearch] }>()
const { t } = useI18n()

const GENDERS: SearchGender[] = ['girl', 'boy', 'any']
const genderOptions = computed(() => GENDERS.map((value) => ({ value, label: t(`gender.${value}`) })))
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
    <OptionGroup v-model="gender" :legend="$t('searchForm.gender')" :options="genderOptions" />
    <label class="field">
      {{ $t('searchForm.label') }}
      <input v-model="label" maxlength="40" :placeholder="$t('searchForm.placeholder')" />
    </label>
    <button class="button primary" :disabled="busy">{{ $t('searchForm.submit') }}</button>
  </form>
</template>

<style scoped>
form { gap: 18px; }
</style>

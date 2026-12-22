<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { addExcludedNames, filterNames, LETTERS, MIN_COUNTS, NAME_LENGTHS, NO_FILTER, type NameFilter } from '../domain/nameFilter'
import { countDecided } from '../domain/swipes'
import { useNamesStore } from '../stores/names'
import BaseDialog from './BaseDialog.vue'
import OptionGroup from './OptionGroup.vue'

const emit = defineEmits<{ close: [] }>()
const { t, n } = useI18n()
const names = useNamesStore()

const draft = shallowRef<NameFilter>(names.filter)
const newName = ref('')
const showLetters = draft.value.letters.length > 0

const change = (part: Partial<NameFilter>) => { draft.value = { ...draft.value, ...part } }
const field = <K extends keyof NameFilter>(key: K) =>
  computed({ get: () => draft.value[key], set: (value) => change({ [key]: value }) })

const hideDoubleNames = field('hideDoubleNames')
const minCount = field('minCount')
const lengths = field('lengths')
const letterMode = field('letterMode')
const letters = field('letters')
const excludeSimilar = field('excludeSimilar')

const minCountOptions = computed(() =>
  MIN_COUNTS.map((value) => ({ value: value as number, label: value ? t('filter.minCount', { count: n(value) }) : t('filter.all') })))
const lengthOptions = computed(() => NAME_LENGTHS.map((value) => ({ value, label: t(`filter.lengths.${value}`) })))
const letterModeOptions = computed(() =>
  (['hide', 'only'] as const).map((value) => ({ value, label: t(`filter.letterModes.${value}`) })))
const letterOptions = LETTERS.map((value) => ({ value, label: value }))

const matching = computed(() => filterNames(names.deck, draft.value))
const seenCount = computed(() => countDecided(matching.value, names.swipes))

function addName() {
  change({ excludedNames: addExcludedNames(draft.value.excludedNames, newName.value) })
  newName.value = ''
}
const removeName = (name: string) => change({ excludedNames: draft.value.excludedNames.filter((other) => other !== name) })

function apply() {
  addName() // A name that was typed but not added yet is clearly meant to count.
  names.setFilter(draft.value)
  emit('close')
}
</script>

<template>
  <BaseDialog :title="$t('filter.title')" @close="emit('close')">
    <p class="soft small">{{ $t('filter.hint') }}</p>

    <label class="check"><input v-model="hideDoubleNames" type="checkbox" />{{ $t('filter.hideDoubleNames') }}</label>
    <OptionGroup v-model="minCount" :legend="$t('filter.frequency')" :options="minCountOptions" />
    <OptionGroup v-model="lengths" :legend="$t('filter.length')" :options="lengthOptions" multiple />

    <details :open="showLetters">
      <summary>{{ $t('filter.letters') }}</summary>
      <div class="stack">
        <OptionGroup v-model="letterMode" :legend="$t('filter.letterMode')" :options="letterModeOptions" />
        <OptionGroup v-model="letters" :legend="$t('filter.letterChoice')" :options="letterOptions" multiple grid />
      </div>
    </details>

    <form class="stack" @submit.prevent="addName">
      <label class="field">
        {{ $t('filter.excluded') }}
        <input v-model="newName" maxlength="200" autocomplete="off" :placeholder="$t('filter.excludedPlaceholder')" />
      </label>
      <button class="button compact" :disabled="!newName.trim()">{{ $t('filter.exclude') }}</button>
      <ul v-if="draft.excludedNames.length">
        <li v-for="name in draft.excludedNames" :key="name">
          <button type="button" :aria-label="$t('filter.include', { name })" @click="removeName(name)">
            {{ name }} <span aria-hidden="true">×</span>
          </button>
        </li>
      </ul>
      <label class="check"><input v-model="excludeSimilar" type="checkbox" />{{ $t('filter.excludeSimilar') }}</label>
    </form>

    <div class="actions">
      <p class="soft small" role="status">{{ $t('filter.matching', { total: n(matching.length), seen: n(seenCount) }) }}</p>
      <button class="button primary" @click="apply">{{ $t('filter.apply', { count: n(matching.length - seenCount) }) }}</button>
      <div class="row">
        <button class="button compact" @click="draft = NO_FILTER">{{ $t('filter.reset') }}</button>
        <button class="button compact" @click="emit('close')">{{ $t('common.cancel') }}</button>
      </div>
    </div>
  </BaseDialog>
</template>

<style scoped>
.check { display: flex; align-items: center; gap: 12px; min-height: 44px; font-weight: 700; }
.check input { flex: none; width: 24px; height: 24px; margin: 0; accent-color: var(--action); }
summary { min-height: 44px; padding: 10px 0; font-weight: 700; cursor: pointer; }
ul { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
li { max-width: 100%; }
li button { min-height: 44px; padding: 4px 14px; border: 0; border-radius: 22px; background: var(--sky-deep); overflow-wrap: anywhere; }
.actions {
  position: sticky; bottom: 0; display: grid; gap: 8px; margin: 0 -24px -24px; padding: 14px 24px 18px;
  background: var(--paper); border-top: 1px solid var(--line);
}
.actions .row { flex-wrap: nowrap; }
.actions .row .button { flex: 1; }
.actions p { text-align: center; }
</style>

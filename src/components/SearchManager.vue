<script setup lang="ts">
import { ref } from 'vue'
import type { Search } from '../domain/types'
import type { NewSearch } from '../services/coupleApi'
import { useCoupleStore } from '../stores/couple'
import { useAction } from './useAction'
import BaseDialog from './BaseDialog.vue'
import SearchForm from './SearchForm.vue'

const couple = useCoupleStore()
const { busy, run } = useAction()
const isAdding = ref(false)
const renaming = ref<Search | null>(null)
const newLabel = ref('')

const add = (search: NewSearch) => run(async () => {
  await couple.addSearch(search)
  isAdding.value = false
})
const setArchived = (search: Search, archived: boolean) => run(() => couple.updateSearch(search.id, search.label, archived))
const startRenaming = (search: Search) => {
  renaming.value = search
  newLabel.value = search.label
}
const rename = () => run(async () => {
  if (renaming.value) await couple.updateSearch(renaming.value.id, newLabel.value.trim(), renaming.value.archived)
  renaming.value = null
})
</script>

<template>
  <section class="panel stack">
    <h2>{{ $t('more.children') }}</h2>
    <ul>
      <li v-for="search in couple.activeSearches" :key="search.id">
        <span><b>{{ search.label }}</b><br /><span class="soft small">{{ $t(`gender.${search.gender}`) }}</span></span>
        <span class="row">
          <button class="button compact" :disabled="busy" @click="startRenaming(search)">{{ $t('more.rename') }}</button>
          <button
            v-if="couple.activeSearches.length > 1" class="button compact" :disabled="busy"
            @click="setArchived(search, true)"
          >{{ $t('more.archive') }}</button>
        </span>
      </li>
    </ul>
    <button class="button" @click="isAdding = true">{{ $t('more.newChild') }}</button>
    <details v-if="couple.archivedSearches.length">
      <summary>{{ $t('more.archived') }}</summary>
      <ul>
        <li v-for="search in couple.archivedSearches" :key="search.id">
          <span>{{ search.label }}</span>
          <button class="button compact" :disabled="busy" @click="setArchived(search, false)">{{ $t('more.restore') }}</button>
        </li>
      </ul>
    </details>

    <BaseDialog v-if="isAdding" :title="$t('more.newChild')" @close="isAdding = false">
      <SearchForm :busy="busy" @submit="add" />
      <button class="button" @click="isAdding = false">{{ $t('common.cancel') }}</button>
    </BaseDialog>
    <BaseDialog v-if="renaming" :title="$t('more.rename')" @close="renaming = null">
      <form class="stack" @submit.prevent="rename">
        <label class="field">{{ $t('more.newName') }}<input v-model="newLabel" maxlength="40" required pattern=".*\S.*" /></label>
        <button class="button primary" :disabled="busy">{{ $t('common.save') }}</button>
      </form>
    </BaseDialog>
  </section>
</template>

<style scoped>
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 10px 0; overflow-wrap: anywhere; }
li + li { border-top: 1px solid var(--line); }
summary { padding: 10px 0; cursor: pointer; }
</style>

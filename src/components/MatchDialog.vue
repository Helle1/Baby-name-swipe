<script setup lang="ts">
import { computed, watch } from 'vue'
import { useNamesStore } from '../stores/names'
import { useUiStore } from '../stores/ui'
import BaseDialog from './BaseDialog.vue'

const names = useNamesStore()
const ui = useUiStore()
const current = computed(() => (ui.matchHints ? names.news[0] : undefined))

watch(() => names.news.length, (count) => { if (count && !ui.matchHints) names.dismissNews() })
</script>

<template>
  <BaseDialog
    v-if="current"
    :key="`${current.nameId}-${current.kind}`"
    :title="$t(current.kind === 'favourite' ? 'match.favouriteTitle' : 'match.title')"
    @close="names.dismissNews()"
  >
    <p class="name" lang="de">{{ current.name.name }}</p>
    <p>{{ $t(current.kind === 'favourite' ? 'match.favouriteText' : 'match.text') }}</p>
    <div class="row">
      <button class="button primary" @click="names.dismissNews()">{{ $t('match.continue') }}</button>
      <RouterLink class="button" to="/results" @click="names.dismissNews()">{{ $t('nav.results') }}</RouterLink>
    </div>
  </BaseDialog>
</template>

<style scoped>
.name {
  padding: 20px 12px; border-radius: 18px; background: var(--tone-2);
  font: 600 2.4rem/1.1 var(--display); text-align: center; overflow-wrap: anywhere;
}
</style>

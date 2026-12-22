<script setup lang="ts">
import { ref } from 'vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import PartnerPanel from '../components/PartnerPanel.vue'
import SearchManager from '../components/SearchManager.vue'
import SettingsPanel from '../components/SettingsPanel.vue'
import { useAction } from '../components/useAction'
import { useCoupleStore } from '../stores/couple'

const couple = useCoupleStore()
const { busy, run } = useAction()
const confirmDelete = ref(false)
</script>

<template>
  <main class="page">
    <h1>{{ $t('nav.more') }}</h1>
    <PartnerPanel />
    <SearchManager />
    <SettingsPanel />
    <section class="panel links">
      <RouterLink to="/help">{{ $t('more.help') }}</RouterLink>
      <RouterLink to="/imprint">{{ $t('more.imprint') }}</RouterLink>
      <RouterLink to="/privacy">{{ $t('more.privacy') }}</RouterLink>
    </section>
    <button class="button danger" @click="confirmDelete = true">{{ $t('more.delete') }}</button>
    <p class="soft small">{{ $t('more.source') }}</p>
    <ConfirmDialog
      v-if="confirmDelete" :title="$t('more.deleteTitle')" :text="$t('more.deleteText')" :busy="busy"
      :confirm="$t('more.deleteAccept')" @confirm="run(() => couple.deleteMyData())" @cancel="confirmDelete = false"
    />
  </main>
</template>

<style scoped>
.links { display: grid; padding-block: 6px; }
.links a { display: flex; align-items: center; min-height: 48px; font-weight: 700; }
.links a + a { border-top: 1px solid var(--line); }
</style>

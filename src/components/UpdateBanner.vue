<script setup lang="ts">
import { onMounted } from 'vue'
import { appUpdate } from '../services/appUpdate'

const { isUpdateReady } = appUpdate
onMounted(() => appUpdate.start().catch(() => {}))
</script>

<template>
  <div v-if="isUpdateReady" class="banner" role="status">
    <span>{{ $t('update.text') }}</span>
    <button class="button compact primary" @click="appUpdate.apply()">{{ $t('update.action') }}</button>
  </div>
</template>

<style scoped>
.banner {
  position: sticky; top: 0; z-index: 20; display: flex; flex-wrap: wrap; justify-content: center; align-items: center;
  gap: 8px 16px; padding: calc(8px + env(safe-area-inset-top)) 16px 8px; background: var(--tone-2); font-weight: 700;
}
</style>

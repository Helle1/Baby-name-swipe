<script setup lang="ts">
import { computed } from 'vue'
import { gendersOf } from '../domain/types'
import { useNamesStore } from '../stores/names'

const names = useNamesStore()
const genders = computed(() => (names.search ? gendersOf(names.search) : []))
</script>

<template>
  <div v-if="genders.length > 1" class="tabs">
    <button v-for="gender in genders" :key="gender" :aria-pressed="names.gender === gender" @click="names.gender = gender">
      {{ $t(`genderList.${gender}`) }}
    </button>
  </div>
</template>

<style scoped>
.tabs { display: flex; padding: 4px; border-radius: 24px; background: var(--sky-deep); }
button { flex: 1; min-height: 44px; border: 0; border-radius: 20px; background: none; font-weight: 700; }
button[aria-pressed='true'] { background: var(--paper); }
</style>

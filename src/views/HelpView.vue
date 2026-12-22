<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BackLink from '../components/BackLink.vue'
import type { Messages } from '../i18n/de'

const { tm, rt } = useI18n()
const steps = computed(() => (tm('help.steps') as Messages['help']['steps']).map((step) => ({ title: rt(step.title), text: rt(step.text) })))
</script>

<template>
  <main class="page">
    <BackLink />
    <h1>{{ $t('help.title') }}</h1>
    <section v-for="step in steps" :key="step.title" class="panel stack">
      <h2>{{ step.title }}</h2>
      <p>{{ step.text }}</p>
    </section>
  </main>
</template>

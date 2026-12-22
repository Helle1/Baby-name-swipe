<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = useTemplateRef('dialog')

onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" :aria-label="title" @cancel.prevent="emit('close')" @click.self="emit('close')">
    <div class="content stack">
      <h2>{{ title }}</h2>
      <slot />
      <div v-if="$slots.footer" class="footer stack"><slot name="footer" /></div>
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(420px, calc(100vw - 32px)); padding: 0; border: 0; border-radius: 24px;
  background: var(--paper); color: var(--ink); box-shadow: var(--shadow);
}
dialog::backdrop { background: rgb(10 30 38 / 55%); }
.content { padding: 24px; gap: 16px; }
.footer {
  position: sticky; bottom: 0; gap: 8px; margin: 0 -24px -24px; padding: 14px 24px 18px;
  background: var(--paper); border-top: 1px solid var(--line);
}
</style>

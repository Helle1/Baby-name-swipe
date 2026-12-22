<script setup lang="ts">
import BaseDialog from './BaseDialog.vue'

defineProps<{ title: string; text: string; confirm: string; busy?: boolean }>()
defineEmits<{ confirm: []; cancel: [] }>()
</script>

<template>
  <BaseDialog :title="title" @close="$emit('cancel')">
    <p>{{ text }}</p>
    <div class="row">
      <button class="button danger" :disabled="busy" @click="$emit('confirm')">{{ confirm }}</button>
      <button class="button" @click="$emit('cancel')">{{ $t('common.cancel') }}</button>
    </div>
  </BaseDialog>
</template>

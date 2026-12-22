<script setup lang="ts" generic="T extends string | number">
import { useId } from 'vue'

/** Buttons to pick one option, or any number of them when "multiple" is set. */
defineProps<{ legend: string; options: { value: T; label: string }[]; multiple?: boolean; grid?: boolean }>()
const model = defineModel<T | T[]>({ required: true })
const group = useId()
</script>

<template>
  <fieldset :class="{ grid }">
    <legend>{{ legend }}</legend>
    <label v-for="option in options" :key="option.value">
      <input v-model="model" :type="multiple ? 'checkbox' : 'radio'" :name="group" :value="option.value" />
      <span>{{ option.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
fieldset { margin: 0; padding: 0; border: 0; display: flex; flex-wrap: wrap; gap: 8px; }
fieldset.grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
legend { margin-bottom: 6px; padding: 0; font-weight: 700; }
label { flex: 1; position: relative; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
span {
  display: grid; place-content: center; min-height: 48px; padding: 6px 14px; border: 2px solid var(--line);
  border-radius: 14px; text-align: center; white-space: nowrap;
}
.grid span { min-height: 44px; padding: 4px; }
input:checked + span { border-color: var(--action); background: var(--sky-deep); font-weight: 700; }
input:focus-visible + span { outline: 3px solid var(--action); outline-offset: 2px; }
</style>

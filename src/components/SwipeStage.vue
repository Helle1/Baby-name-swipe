<script setup lang="ts">
import { computed, ref } from 'vue'
import type { BabyName } from '../domain/types'
import NameCard from './NameCard.vue'

const props = defineProps<{ name: BabyName; next?: BabyName }>()
const emit = defineEmits<{ decide: [liked: boolean] }>()

const DECISION_DISTANCE = 90
const EXIT_MS = 260

const distance = ref(0)
const isDragging = ref(false)
const exit = ref<'left' | 'right' | null>(null)
let startX = 0

const cardStyle = computed(() => {
  if (exit.value) {
    const direction = exit.value === 'right' ? 1 : -1
    return { transform: `translateX(${direction * 130}%) rotate(${direction * -24}deg)`, opacity: 0 }
  }
  // Swings around the string above the card like a pendulum.
  return { transform: `translateX(${distance.value * 0.75}px) rotate(${distance.value * -0.05}deg)` }
})
const stampOpacity = (direction: 1 | -1) => ({ opacity: Math.min(1, Math.max(0, (distance.value * direction) / DECISION_DISTANCE)) })

function start(event: PointerEvent) {
  if (exit.value || !event.isPrimary) return
  isDragging.value = true
  startX = event.clientX
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (isDragging.value) distance.value = event.clientX - startX
}
function end() {
  if (!isDragging.value) return
  isDragging.value = false
  if (Math.abs(distance.value) >= DECISION_DISTANCE) decide(distance.value > 0)
  else distance.value = 0
}
function cancel() {
  isDragging.value = false
  distance.value = 0
}

function decide(liked: boolean) {
  if (exit.value) return
  exit.value = liked ? 'right' : 'left'
  window.setTimeout(() => {
    emit('decide', liked)
    exit.value = null
    distance.value = 0
  }, EXIT_MS)
}
defineExpose({ decide })
</script>

<template>
  <div class="stage">
    <div v-if="next" class="slot waiting" aria-hidden="true"><NameCard :key="next.id" :name="next" /></div>
    <div
      :key="props.name.id" class="slot front" :class="{ dragging: isDragging }" :style="cardStyle"
      @pointerdown="start" @pointermove="move" @pointerup="end" @pointercancel="cancel"
    >
      <span class="string" />
      <NameCard :name="name" />
      <b class="stamp yes" :style="stampOpacity(1)">{{ $t('swipe.stampLike') }}</b>
      <b class="stamp no" :style="stampOpacity(-1)">{{ $t('swipe.stampNope') }}</b>
    </div>
  </div>
</template>

<style scoped>
.stage { position: relative; height: clamp(260px, calc(100dvh - 380px), 480px); margin-top: 26px; }
.stage::before {
  content: ''; position: absolute; top: -26px; left: 50%; width: 180px; height: 6px; border-radius: 3px;
  background: var(--sun); transform: translateX(-50%);
}
.slot { position: absolute; inset: 0; }
.waiting { transform: scale(.94) translateY(14px); opacity: .6; }
.front {
  transform-origin: 50% -26px; touch-action: pan-y; user-select: none; cursor: grab;
  transition: transform .26s ease-in, opacity .26s ease-in;
}
.front.dragging { transition: none; cursor: grabbing; }
.string { position: absolute; top: -24px; left: calc(50% - 1px); width: 2px; height: 46px; background: var(--ink-soft); z-index: 1; }
.stamp {
  position: absolute; top: 22px; padding: 2px 16px; border-radius: 16px; font: 600 1.4rem/1.5 var(--display); color: var(--paper);
}
.yes { right: 18px; background: var(--berry); }
.no { left: 18px; background: var(--slate); }
</style>

<script setup lang="ts">
import { useNamesStore } from '../stores/names'

const names = useNamesStore()
const items = [
  { path: '/swipe', key: 'nav.swipe', icon: 'M4 5h11a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2zM9 2h9a3 3 0 0 1 3 3v10' },
  { path: '/rate', key: 'nav.rate', icon: 'm12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1L3.2 9.4l6.1-.8z' },
  { path: '/results', key: 'nav.results', icon: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z' },
  { path: '/more', key: 'nav.more', icon: 'M4 7h16M4 12h16M4 17h16' },
]
</script>

<template>
  <nav>
    <RouterLink v-for="item in items" :key="item.path" :to="item.path">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="item.icon" /></svg>
      <span>{{ $t(item.key) }}</span>
      <b v-if="item.path === '/rate' && names.unratedCount">{{ names.unratedCount }}</b>
    </RouterLink>
  </nav>
</template>

<style scoped>
nav {
  position: fixed; inset: auto 0 0; z-index: 10; display: flex; justify-content: center;
  padding: 0 8px env(safe-area-inset-bottom); background: var(--paper); border-top: 1px solid var(--line);
}
a {
  position: relative; flex: 1; max-width: 140px; min-height: var(--nav-height);
  display: grid; place-content: center; justify-items: center; gap: 2px;
  color: var(--ink-soft); font-size: .8rem; font-weight: 700; text-decoration: none;
}
a.router-link-active { color: var(--action); }
a.router-link-active svg { background: var(--sky-deep); }
svg {
  width: 46px; height: 28px; padding: 3px 0; border-radius: 14px;
  fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round;
}
b {
  position: absolute; top: 6px; left: calc(50% + 10px); min-width: 20px; padding: 0 5px; border-radius: 10px;
  background: var(--sun); color: #3a2a00; font-size: .75rem; line-height: 20px; text-align: center;
}
</style>

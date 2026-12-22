<script setup lang="ts">
import ResultList from '../components/ResultList.vue'
import SearchHeader from '../components/SearchHeader.vue'
import { useCoupleStore } from '../stores/couple'
import { useNamesStore } from '../stores/names'

const names = useNamesStore()
const couple = useCoupleStore()
</script>

<template>
  <main class="page">
    <SearchHeader />
    <section class="panel favourites">
      <h2>{{ $t('results.favourites') }}</h2>
      <p class="small">{{ $t(names.results.sharedFavourites.length ? 'results.favouritesHint' : 'results.favouritesEmpty') }}</p>
      <ResultList :entries="names.results.sharedFavourites" />
    </section>
    <section class="panel">
      <h2>{{ $t('results.matches') }}</h2>
      <p v-if="names.results.matches.length" class="soft small">{{ $t('results.matchesHint') }}</p>
      <p v-else-if="couple.state?.partnerJoined" class="soft small">{{ $t('results.matchesEmpty') }}</p>
      <p v-else class="small"><RouterLink to="/more">{{ $t('results.matchesNoPartner') }}</RouterLink></p>
      <ResultList :entries="names.results.matches" />
    </section>
    <section class="panel">
      <h2>{{ $t('results.onlyMine') }}</h2>
      <p class="soft small">{{ $t(names.results.onlyMine.length ? 'results.onlyMineHint' : 'results.onlyMineEmpty') }}</p>
      <ResultList :entries="names.results.onlyMine" />
    </section>
  </main>
</template>

<style scoped>
.favourites { background: var(--tone-2); }
.favourites :deep(.stars) { color: inherit; }
</style>

<script setup lang="ts">
import BackLink from '../components/BackLink.vue'
</script>

<template>
  <main class="page">
    <BackLink />
    <h1>{{ $t('more.imprint') }}</h1>
    <section class="panel stack">
      <address>
        Helmuth Gottfried Lammer, MSc<br />
        Obere Augartenstraße 18a<br />
        1020 Wien<br />
        Österreich
      </address>
      <p>
        Telefon: <a href="tel:+436503017556">+43 650 3017556</a><br />
        E-Mail: <a href="mailto:helmuth.lammer@gerichts-sv.at">helmuth.lammer@gerichts-sv.at</a>
      </p>
    </section>
    <section class="panel stack">
      <h2>Datenquelle</h2>
      <p>
        Vornamen und Häufigkeiten: Statistik Austria, Statistik der natürlichen Bevölkerungsbewegung,
        Vornamen 1984 bis 2025. Schreibvarianten wurden zusammengefasst.
      </p>
    </section>
  </main>
</template>

<style scoped>
address { font-style: normal; }
</style>

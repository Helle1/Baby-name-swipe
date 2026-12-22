<script setup lang="ts">
import BackLink from '../components/BackLink.vue'
import { language } from '../i18n'
</script>

<template>
  <main class="page">
    <BackLink />
    <h1>{{ $t('more.privacy') }}</h1>
    <article v-if="language === 'de'" class="panel stack">
      <h2>Verantwortlich</h2>
      <p>Siehe <RouterLink to="/imprint">Impressum</RouterLink>.</p>
      <h2>Was gespeichert wird</h2>
      <p>Du brauchst kein Konto, und die App fragt weder Namen noch E-Mail-Adresse ab. Dein Gerät bekommt eine zufällige Kennung. Dazu speichert der Server deine Suchen mit ihrer Bezeichnung, deine Likes und Sterne, das Datum deiner letzten Nutzung und, falls du Push-Nachrichten einschaltest, die Zustelladresse deines Browsers.</p>
      <p>Dein Partner sieht Übereinstimmungen und ob ihr beide 5 Sterne vergeben habt. Deine einzelnen Sterne sieht er nicht.</p>
      <h2>Statistik</h2>
      <p>Gezählt wird nur pro Tag, zum Beispiel wie oft die App geöffnet wurde. Diese Zahlen enthalten keine Kennung und keine IP-Adresse. Es gibt keine Werbung, keine Analyse-Dienste und keine Cookies. Der Browser speichert nur, was die App zum Funktionieren braucht.</p>
      <h2>Dienstleister</h2>
      <p>Die Datenbank läuft bei Supabase in Frankfurt. Die App wird über GitHub Pages ausgeliefert. Beide verarbeiten beim Aufruf technisch bedingt deine IP-Adresse. Push-Nachrichten stellt der Anbieter deines Browsers zu, etwa Google, Apple oder Mozilla.</p>
      <h2>Löschen</h2>
      <p>Unter „Mehr“ löschst du deine Daten jederzeit selbst. Außerdem hast du das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung und Datenübertragbarkeit sowie auf Beschwerde bei der österreichischen Datenschutzbehörde.</p>
    </article>
    <article v-else class="panel stack">
      <h2>Controller</h2>
      <p>See <RouterLink to="/imprint">imprint</RouterLink>.</p>
      <h2>What is stored</h2>
      <p>You don’t need an account, and the app asks for neither your name nor your email address. Your device gets a random identifier. The server also stores your searches and their labels, your likes and stars, the date you last used the app and, if you turn on push notifications, your browser’s delivery address.</p>
      <p>Your partner sees matches and whether you both gave 5 stars. They do not see your individual stars.</p>
      <h2>Statistics</h2>
      <p>Only daily totals are counted, such as how often the app was opened. These numbers contain no identifier and no IP address. There are no ads, no analytics services and no cookies. The browser only stores what the app needs to work.</p>
      <h2>Service providers</h2>
      <p>The database runs at Supabase in Frankfurt. The app is delivered through GitHub Pages. For technical reasons both process your IP address when you use the app. Push notifications are delivered by your browser’s provider, such as Google, Apple or Mozilla.</p>
      <h2>Deletion</h2>
      <p>You can delete your data yourself at any time under “More”. You also have the right to access, rectification, erasure, restriction and data portability, and to lodge a complaint with the Austrian data protection authority.</p>
    </article>
  </main>
</template>

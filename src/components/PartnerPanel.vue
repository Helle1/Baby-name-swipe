<script setup lang="ts">
import { ref, watch } from 'vue'
import { accessUrl, inviteUrl } from '../domain/links'
import { coupleApi } from '../services/coupleApi'
import { appUrl } from '../services/share'
import { useCoupleStore } from '../stores/couple'
import ConfirmDialog from './ConfirmDialog.vue'
import LinkPanel from './LinkPanel.vue'
import { useAction } from './useAction'

const couple = useCoupleStore()
const { busy, run } = useAction()
const inviteLink = ref('')
const accessLink = ref('')
const confirmReplace = ref(false)

const invite = (replacePartner: boolean) => run(async () => {
  inviteLink.value = inviteUrl(appUrl, await couple.createInvite(replacePartner))
  confirmReplace.value = false
})
const createAccessLink = () => run(async () => {
  accessLink.value = accessUrl(appUrl, await coupleApi.createAccessLink())
})
watch(() => couple.state?.partnerJoined, (joined) => { if (joined) inviteLink.value = '' })
</script>

<template>
  <section class="panel stack">
    <h2>{{ $t('more.partner') }}</h2>
    <template v-if="couple.state?.partnerJoined">
      <p>{{ $t('more.partnerJoined') }}</p>
      <button class="button" @click="confirmReplace = true">{{ $t('more.replacePartner') }}</button>
    </template>
    <template v-else>
      <p>{{ $t('more.partnerMissing') }}</p>
      <LinkPanel
        v-if="inviteLink" :title="$t('more.inviteReady')" :hint="$t('more.inviteReadyText')"
        :share-text="$t('more.inviteText')" :url="inviteLink" @shared="coupleApi.trackEvent('invite_shared')"
      />
      <template v-else>
        <p v-if="couple.state?.inviteOpen" class="soft small">{{ $t('more.inviteOpen') }}</p>
        <button class="button primary" :disabled="busy" @click="invite(false)">
          {{ $t(couple.state?.inviteOpen ? 'more.inviteAgain' : 'more.invite') }}
        </button>
      </template>
    </template>
  </section>

  <section class="panel stack">
    <h2>{{ $t('more.access') }}</h2>
    <p>{{ $t('more.accessText') }}</p>
    <LinkPanel
      v-if="accessLink" :title="$t('more.accessReady')" :hint="$t('more.accessReadyText')"
      :share-text="$t('more.accessShare')" :url="accessLink"
    />
    <button v-else class="button" :disabled="busy" @click="createAccessLink">{{ $t('more.accessCreate') }}</button>
  </section>

  <ConfirmDialog
    v-if="confirmReplace" :title="$t('more.replaceTitle')" :text="$t('more.replaceText')"
    :confirm="$t('more.replaceAccept')" :busy="busy" @confirm="invite(true)" @cancel="confirmReplace = false"
  />
</template>

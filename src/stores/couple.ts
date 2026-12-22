import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import type { CoupleState } from '../domain/types'
import type { AppLink } from '../domain/links'
import { coupleApi, type NewSearch } from '../services/coupleApi'
import { errorCode } from '../services/errors'
import { localStore } from '../services/localStore'
import { usePreference } from '../services/preferences'

/** Who I am, who my partner is, and which searches we share. */
export const useCoupleStore = defineStore('couple', () => {
  const state = shallowRef<CoupleState | null>(null)
  const isLoaded = ref(false)
  /** Set when the server says this device was removed from its couple. */
  const wasRemoved = ref(false)
  const selectedId = usePreference<string>('search', '')

  const activeSearches = computed(() => state.value?.searches.filter((search) => !search.archived) ?? [])
  const archivedSearches = computed(() => state.value?.searches.filter((search) => search.archived) ?? [])
  const currentSearch = computed(
    () => activeSearches.value.find((search) => search.id === selectedId.value) ?? activeSearches.value[0] ?? null,
  )

  async function load(): Promise<void> {
    state.value = (await localStore.getState()) ?? null
    if (!state.value && (await coupleApi.hasSession())) await refresh().catch(() => {})
    isLoaded.value = true
  }

  async function refresh(): Promise<void> {
    const hadState = state.value !== null
    const fresh = await coupleApi.getState()
    if (fresh) {
      await localStore.setState(fresh)
    } else {
      wasRemoved.value = hadState
      await localStore.clear()
    }
    state.value = fresh
  }

  async function start(search: NewSearch): Promise<void> {
    await coupleApi.signInAnonymously()
    try {
      await coupleApi.createCouple(search)
    } catch (error) {
      // An earlier attempt succeeded but its answer got lost.
      if (errorCode(error) !== 'already_member') throw error
    }
    wasRemoved.value = false
    await refresh()
  }

  async function openLink(link: AppLink, replaceExisting: boolean): Promise<void> {
    await coupleApi.signInAnonymously()
    if (link.kind === 'invite') await coupleApi.acceptInvite(link.token, replaceExisting)
    else await coupleApi.redeemAccessLink(link.token, replaceExisting)
    wasRemoved.value = false
    await localStore.clear()
    await refresh()
  }

  async function addSearch(search: NewSearch): Promise<void> {
    const id = await coupleApi.createSearch(search)
    await refresh()
    selectedId.value = id
  }

  async function updateSearch(id: string, label: string, archived: boolean): Promise<void> {
    await coupleApi.updateSearch(id, label, archived)
    await refresh()
  }

  async function createInvite(replacePartner: boolean): Promise<string> {
    const token = await coupleApi.createInvite(replacePartner)
    await refresh()
    return token
  }

  async function deleteMyData(): Promise<void> {
    await coupleApi.deleteMyData()
    await localStore.clear()
    state.value = null
  }

  return {
    state, isLoaded, wasRemoved, selectedId, activeSearches, archivedSearches, currentSearch,
    load, refresh, start, openLink, addSearch, updateSearch, createInvite, deleteMyData,
  }
})

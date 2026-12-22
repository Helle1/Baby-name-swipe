import { createRouter, createWebHashHistory } from 'vue-router'
import { useCoupleStore } from './stores/couple'

declare module 'vue-router' {
  interface RouteMeta {
    /** Can be opened without belonging to a couple. */
    public?: boolean
  }
}

export const router = createRouter({
  // Static hosting has no server-side routing, so routes live after the "#".
  history: createWebHashHistory(import.meta.env.BASE_URL),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', redirect: '/swipe' },
    { path: '/welcome', component: () => import('./views/WelcomeView.vue'), meta: { public: true } },
    { path: '/join/:token', component: () => import('./views/OpenLinkView.vue'), props: (r) => ({ kind: 'invite', token: r.params.token }), meta: { public: true } },
    { path: '/access/:token', component: () => import('./views/OpenLinkView.vue'), props: (r) => ({ kind: 'access', token: r.params.token }), meta: { public: true } },
    { path: '/swipe', component: () => import('./views/SwipeView.vue') },
    { path: '/rate', component: () => import('./views/RateView.vue') },
    { path: '/results', component: () => import('./views/ResultsView.vue') },
    { path: '/more', component: () => import('./views/MoreView.vue') },
    { path: '/help', component: () => import('./views/HelpView.vue'), meta: { public: true } },
    { path: '/imprint', component: () => import('./views/ImprintView.vue'), meta: { public: true } },
    { path: '/privacy', component: () => import('./views/PrivacyView.vue'), meta: { public: true } },
    { path: '/admin', component: () => import('./views/AdminView.vue'), meta: { public: true } },
    { path: '/:unknown(.*)', redirect: '/swipe' },
  ],
})

router.beforeEach(async (to) => {
  const couple = useCoupleStore()
  if (!couple.isLoaded) await couple.load()
  if (!to.meta.public && !couple.state) return '/welcome'
  if (to.path === '/welcome' && couple.state) return '/swipe'
  return true
})

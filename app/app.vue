<script setup>
import { normalizeAppRoutePath } from '@/utils/app-route.js'

const route = useRoute()
const appShell = provideAppShell()
const auth = provideAuth()
provideGearPlanPersistence({ auth })

const shellRoutes = {
  '/': { active: 'calculator', title: 'Enchant Calculator', showHelp: true },
  '/upgrade': { active: 'upgrade', title: 'Upgrade Workbench' },
  '/plan': { active: 'planner', title: 'Gear Planner', showHelp: true },
  '/auth/error': { active: 'auth', title: 'Account access' },
}

const shellRoute = computed(() => {
  const path = normalizeAppRoutePath(route.path)
  if (path.startsWith('/build/')) return { active: 'planner', title: 'Shared Build' }
  return shellRoutes[path] ?? shellRoutes['/']
})
</script>

<template>
  <TooltipProvider>
    <div class="parade-page" :data-animate-prirings="appShell.animatePrirings.value || undefined">
      <AppShellHeader
        :active="shellRoute.active"
        :title="shellRoute.title"
        :show-help="shellRoute.showHelp"
        @help="appShell.openHelp(shellRoute.active)"
      >
        <template #utilities>
          <div id="app-shell-utilities" class="parade-shell-utilities" />
        </template>
      </AppShellHeader>

      <NuxtRouteAnnouncer />
      <NuxtPage />
    </div>
  </TooltipProvider>
</template>

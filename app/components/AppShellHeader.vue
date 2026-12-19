<script setup>
import {
  CalculatorIcon,
  GemIcon,
  HelpCircleIcon,
  LoaderCircleIcon,
  LogInIcon,
  LogOutIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  LayersIcon,
} from '@lucide/vue'

const props = defineProps({
  active: {
    type: String,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  showHelp: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['help'])
const route = useRoute()
const {
  displayName,
  isSessionPending,
  isSignedIn,
  isSigningIn,
  isSigningOut,
  isRefreshing,
  isAccountUnavailable,
  signInWithDiscord,
  signOut,
  refreshSession,
} = useAuth()

const navItems = [
  { value: 'calculator', label: 'Calculator', to: '/', icon: CalculatorIcon },
  { value: 'upgrade', label: 'Upgrade', to: '/upgrade', icon: GemIcon },
  { value: 'planner', label: 'Planner', to: '/plan', icon: LayersIcon },
]

function startMobileSignIn() {
  void signInWithDiscord(route.fullPath)
}

function startMobileSignOut() {
  void signOut()
}

function retryMobileSession() {
  void refreshSession()
}
</script>

<template>
  <header class="parade-app-header" :data-active="props.active">
    <a class="parade-skip-link" href="#main-content">Skip to main content</a>

    <div class="parade-appbar">
      <NuxtLink
        to="/"
        class="parade-brand"
        aria-label="LaTale Gear Toolkit home"
        aria-current-value="false"
      >
        <span class="priring-logo" aria-hidden="true"><img src="/cool_priring.png" alt=""></span>
        <strong>LaTale <span>Gear</span></strong>
      </NuxtLink>

      <nav class="parade-primary-nav" aria-label="Primary navigation">
        <NuxtLink
          v-for="item in navItems"
          :key="item.value"
          :to="item.to"
          :aria-current="props.active === item.value ? 'page' : undefined"
        >
          <component :is="item.icon" />
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="parade-utilities">
        <Button
          v-if="props.showHelp"
          variant="ghost"
          size="icon"
          aria-label="Help"
          title="Help"
          @click="emit('help')"
        >
          <HelpCircleIcon data-icon="inline-start" />
        </Button>
        <AuthAccountControl />
        <ModeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline" size="icon" aria-label="More options">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem v-if="props.showHelp" @click="emit('help')">
                <HelpCircleIcon />
                Help
              </DropdownMenuItem>
              <DropdownMenuItem as-child>
                <a href="https://www.latale.com/Main/" target="_blank" rel="noreferrer">
                  Official LaTale site
                </a>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div class="parade-mobile-actions">
        <ModeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="outline" size="icon" aria-label="More options">
              <MoreHorizontalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="w-64">
            <DropdownMenuLabel v-if="isAccountUnavailable">
              <span class="block font-medium text-foreground">Account unavailable</span>
              <span class="mt-0.5 block font-normal leading-relaxed">
                The toolkit still works without signing in.
              </span>
            </DropdownMenuLabel>
            <DropdownMenuLabel v-else-if="isSignedIn">
              <span class="block text-[10px] font-semibold uppercase tracking-[0.08em]">
                Signed in with Discord
              </span>
              <span class="mt-1 block truncate text-sm font-medium text-foreground">
                {{ displayName }}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuGroup>
              <DropdownMenuItem v-if="isSessionPending" disabled>
                <LoaderCircleIcon class="animate-spin" />
                Checking account…
              </DropdownMenuItem>
              <DropdownMenuItem
                v-else-if="isAccountUnavailable"
                :disabled="isRefreshing"
                @select="retryMobileSession"
              >
                <LoaderCircleIcon v-if="isRefreshing" class="animate-spin" />
                <RefreshCwIcon v-else />
                {{ isRefreshing ? 'Checking again…' : 'Check account again' }}
              </DropdownMenuItem>
              <DropdownMenuItem
                v-else-if="isSignedIn"
                :disabled="isSigningOut"
                @select="startMobileSignOut"
              >
                <LoaderCircleIcon v-if="isSigningOut" class="animate-spin" />
                <LogOutIcon v-else />
                {{ isSigningOut ? 'Signing out…' : 'Sign out' }}
              </DropdownMenuItem>
              <DropdownMenuItem
                v-else
                :disabled="isSigningIn"
                @select="startMobileSignIn"
              >
                <LoaderCircleIcon v-if="isSigningIn" class="animate-spin" />
                <LogInIcon v-else />
                {{ isSigningIn ? 'Opening Discord…' : 'Sign in with Discord' }}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem v-if="props.showHelp" @click="emit('help')">
                <HelpCircleIcon />
                Help
              </DropdownMenuItem>
              <DropdownMenuItem as-child>
                <a href="https://www.latale.com/Main/" target="_blank" rel="noreferrer">
                  Official LaTale site
                </a>
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>

    <div class="tool-heading">
      <h1>{{ props.title }}<span class="title-spark" aria-hidden="true">✦</span></h1>
      <slot name="utilities" />
    </div>

    <nav class="parade-bottom-nav" aria-label="Mobile navigation">
      <NuxtLink
        v-for="item in navItems"
        :key="`mobile-${item.value}`"
        :to="item.to"
        :class="{ 'is-active': props.active === item.value }"
        :aria-current="props.active === item.value ? 'page' : undefined"
      >
        <component :is="item.icon" />
        <span>{{ item.label }}</span>
      </NuxtLink>
    </nav>
  </header>
</template>

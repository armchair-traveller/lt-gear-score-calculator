import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2026-12-26',
  nitroLegacy: false,
  runtimeConfig: {
    public: {
      damageCalculatorUrl: 'https://ltdmg.vercel.app/',
    },
  },
  experimental: {
    viteEnvironmentApi: true,
    nitroAutoImports: false,
    viewTransition: true,
  },
  components: [
    { path: '~/components', pathPrefix: false, extensions: ['.vue'] },
    { path: '~/features/gear-score/components', pathPrefix: false, extensions: ['.vue'] },
    { path: '~/features/gear-plan/components', pathPrefix: false, extensions: ['.vue'] },
  ],
  imports: {
    dirs: [
      '~/features/*/context.js',
      '~/features/*/use*.js',
    ],
  },
  css: ['~/styles/main.css'],
  nitro: {
    // Keep libSQL's WebSocket driver with its optional native dependencies.
    traceDeps: ['ws'],
    vercel: {
      functions: {
        maxDuration: 240,
      },
    },
  },
  app: {
    pageTransition: {
      name: 'motion-swap',
      mode: 'out-in',
    },
    head: {
      htmlAttrs: {
        lang: 'en',
      },
      title: 'LaTale Enchant Calculator',
      link: [
        { rel: 'icon', href: '/cool_priring.png' },
      ],
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1.0' },
      ],
      script: [
        {
          key: 'color-mode-init',
          innerHTML: `(function () {
            try {
              var mode = localStorage.getItem('vueuse-color-scheme') || 'auto'
              var isDark = mode === 'dark' || (mode === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches)
              document.documentElement.classList.toggle('dark', isDark)
            } catch (_) {}
          })()`,
          tagPosition: 'head',
        },
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              { name: 'vue', test: /node_modules\/(?:@vue|vue|vue-router)\//, priority: 1 },
              { name: 'entry', tags: ['$initial'] },
            ],
          },
        },
      },
    },
  },
})

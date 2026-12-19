import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const appDirectory = fileURLToPath(new URL('./app', import.meta.url))

export default defineNuxtConfig({
  ssr: false,
  compatibilityDate: '2026-06-13',
  runtimeConfig: {
    public: {
      damageCalculatorUrl: 'https://ltdmg.vercel.app/',
    },
  },
  experimental: {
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
    externals: {
      inline: [appDirectory],
    },
    serverAssets: [
      {
        baseName: 'gear-images',
        dir: '../app/assets',
        ignore: [
          'background.png',
          'hammer.png',
          'priring-faces.png',
          'priring/**',
          'Icon_*.png',
          'Note_*.png',
        ],
      },
      {
        baseName: 'snapshot-display',
        dir: '../node_modules/@fontsource/fredoka/files',
        pattern: 'fredoka-latin-600-normal.woff2',
      },
      {
        baseName: 'snapshot-fonts',
        dir: '../node_modules/@fontsource/geist/files',
        pattern: 'geist-latin-{400,500,600,700,800,900}-normal.woff2',
      },
    ],
    vercel: {
      functions: {
        maxDuration: 240,
        runtime: 'nodejs24.x',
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
  },
})

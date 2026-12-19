/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { injectSplashLinks } from './src/pwa/splashScreens.ts'
import { injectThemeInit } from './src/theme/themeInit.ts'
import { injectWebCsp } from './src/app/csp.ts'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

const tauriPlatform = process.env.TAURI_ENV_PLATFORM
const isNativeBuild = Boolean(tauriPlatform)

const FONT_PRELOADS = [
  {
    face: 'jetbrains-mono-latin-wght-normal',
    dev: '/node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
  },
  {
    face: 'vazirmatn-arabic-wght-normal',
    dev: '/node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2',
  },
  {
    face: 'vazirmatn-latin-wght-normal',
    dev: '/node_modules/@fontsource-variable/vazirmatn/files/vazirmatn-latin-wght-normal.woff2',
  },
] as const

function fontPreloadPlugin(base: string) {
  return {
    name: 'clytrade-font-preloads',
    transformIndexHtml: {
      order: 'post' as const,
      handler(html: string, ctx: { bundle?: Record<string, { type: string; fileName: string }> }) {
        const links = FONT_PRELOADS.flatMap(({ face, dev }) => {
          if (!ctx.bundle) {
            return [`<link rel="preload" href="${dev}" as="font" type="font/woff2" crossorigin />`]
          }
          const asset = Object.values(ctx.bundle).find(
            (item) =>
              item.type === 'asset' &&
              item.fileName.includes(face) &&
              item.fileName.endsWith('.woff2'),
          )
          if (!asset) return []
          return [
            `<link rel="preload" href="${base}${asset.fileName}" as="font" type="font/woff2" crossorigin />`,
          ]
        })
        return html.replace('</head>', `    ${links.join('\n    ')}\n  </head>`)
      },
    },
  }
}

export default defineConfig(({ command }) => ({
  base: process.env.VITE_BASE ?? '/',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __APP_PLATFORM__: JSON.stringify(tauriPlatform ?? 'web'),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'clytrade-theme-init',
      transformIndexHtml: {
        order: 'pre',
        handler(html: string) {
          return injectThemeInit(html)
        },
      },
    },
    {
      name: 'clytrade-splash-links',
      transformIndexHtml: {
        order: 'pre',
        handler(html: string) {
          return injectSplashLinks(html, process.env.VITE_BASE ?? '/')
        },
      },
    },
    {
      name: 'clytrade-web-csp',
      transformIndexHtml: {
        order: 'post',
        handler(html: string) {
          if (isNativeBuild) return html
          return injectWebCsp(html, { dev: command === 'serve' })
        },
      },
    },
    fontPreloadPlugin(process.env.VITE_BASE ?? '/'),
    VitePWA({
      disable: isNativeBuild,
      registerType: 'prompt',
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        id: '.',
        name: 'ClyTrade',
        short_name: 'ClyTrade',
        lang: 'en',
        description: 'Fast, local-first trading journal, portfolio and calculators.',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'any',
        background_color: '#141414',
        theme_color: '#141414',
        categories: ['finance', 'productivity', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,txt}'],
        globIgnores: ['splash/**'],
        importScripts: ['notification-click.js'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
    css: false,
    include: ['src/**/*.{test,spec}.{ts,tsx}', 'scripts/**/*.test.mjs'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.{test,spec}.{ts,tsx}',
        'src/test/**',
        'src/**/*.d.ts',
        'src/market/fixtures/**',
      ],
      thresholds: {
        lines: 91,
        statements: 88,
        branches: 84,
        functions: 88,
      },
    },
  },
}))

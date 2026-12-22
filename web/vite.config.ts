import { fileURLToPath, URL } from "node:url"

import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// Em dev, a API Node roda em :18090 (veja o README).
const backend = "http://localhost:18090"

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(new Date().toISOString().slice(0, 16).replace("T", " ")) },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5173,
    proxy: Object.fromEntries(["/api", "/login", "/logout", "/mcp", "/oauth", "/.well-known"].map((path) => [path, { target: backend, changeOrigin: false }])),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/*.png", "icons/icon.svg"],
      manifest: {
        id: "/",
        name: "Conteúdo Lenke",
        short_name: "Conteúdo",
        description: "Planejamento de conteúdo do Lenke: Instagram @lenke.ai e LinkedIn.",
        lang: "pt-BR",
        start_url: "/",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone"],
        orientation: "any",
        background_color: "#07070b",
        theme_color: "#07070b",
        categories: ["productivity", "social"],
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        shortcuts: [
          { name: "Novo post", url: "/#/quadro?novo=1", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
          { name: "Novidades", url: "/#/novidades", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
          { name: "Calendário", url: "/#/calendario", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        globIgnores: ["previews/**"],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        navigateFallback: "/index.html",
        // Rotas do servidor nunca caem no app em cache.
        navigateFallbackDenylist: [/^\/(api|login|logout|mcp|oauth|\.well-known|health|design-system|previews)/],
        runtimeCaching: [
          {
            // Leitura da API: rede primeiro, cache como reserva offline.
            urlPattern: ({ url, request }) => url.pathname.startsWith("/api/") && request.method === "GET",
            handler: "NetworkFirst",
            options: { cacheName: "api", networkTimeoutSeconds: 4, expiration: { maxEntries: 60, maxAgeSeconds: 7 * 86400 } },
          },
        ],
      },
    }),
  ],
})

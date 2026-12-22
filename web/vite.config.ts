import { execSync } from "node:child_process"
import { fileURLToPath, URL } from "node:url"

import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { VitePWA } from "vite-plugin-pwa"

// Em dev, a API Node roda em :18090 (veja o README).
const backend = "http://localhost:18090"

/** Commit do build: vem do deploy.sh (no Docker não há .git) ou do repositório local. */
function commit() {
  if (process.env.APP_COMMIT) return process.env.APP_COMMIT
  try { return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() } catch { return "" }
}

// Ex.: "22/12/2026 10:41 · ae8b61b" (horário de São Paulo).
const builtAt = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).replace(",", "")
const version = [builtAt, commit()].filter(Boolean).join(" · ")

/** Publica /version.json, para o app em cache saber qual é a versão no servidor. */
const versionFile: Plugin = {
  name: "version-file",
  apply: "build",
  generateBundle() { this.emitFile({ type: "asset", fileName: "version.json", source: JSON.stringify({ version }) }) },
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    port: 5173,
    proxy: Object.fromEntries(["/api", "/login", "/logout", "/mcp", "/oauth", "/.well-known"].map((path) => [path, { target: backend, changeOrigin: false }])),
  },
  plugins: [
    react(),
    tailwindcss(),
    versionFile,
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
        navigateFallbackDenylist: [/^\/(api|login|logout|mcp|oauth|\.well-known|health|design-system|previews|version\.json)/],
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

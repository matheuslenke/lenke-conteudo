# 1) Build do app web (React + Vite + PWA)
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
# Muda a cada commit: todo deploy gera uma versão nova do app, mesmo se só o servidor mudou.
ARG APP_COMMIT=""
RUN APP_COMMIT="$APP_COMMIT" npm run build

# 2) Servidor (API, MCP, arquivos do build)
FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY *.mjs ./
COPY mcp ./mcp
COPY migrations ./migrations
COPY docs ./docs
COPY --from=web /web/dist ./web/dist
ENV NODE_ENV=production PORT=8080
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "server.mjs"]

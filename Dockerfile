FROM node:22-bookworm-slim AS frontend
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

COPY . .
RUN pnpm install --frozen-lockfile
RUN node scripts/build-chat-preview-css.mjs \
  && pnpm run build:workers \
  && pnpm exec vite build --config my-i18n/vite.config.ts \
  && node scripts/build-railway-api.mjs

FROM golang:1.24-alpine AS soundcloud
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY api ./api
COPY cmd ./cmd
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /soundcloud-server ./cmd/railway

FROM node:22-alpine AS runtime
RUN apk add --no-cache ca-certificates
WORKDIR /app

COPY --from=frontend /app/dist ./dist
COPY --from=frontend /app/dist-server ./dist-server
COPY server/railway-server.mjs ./server.mjs
COPY --from=soundcloud /soundcloud-server ./soundcloud-server

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "/app/server.mjs"]

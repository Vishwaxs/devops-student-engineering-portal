# Multi-stage production Dockerfile for CIA-3 Student Engineering Portal
FROM node:20-alpine AS builder
WORKDIR /app

ARG APP_VERSION=1.0.0
ARG DEPLOY_SOURCE=Docker
ARG BUILD_NUMBER=1
ARG GIT_COMMIT=local

ENV APP_VERSION=${APP_VERSION} \
    DEPLOY_SOURCE=${DEPLOY_SOURCE} \
    BUILD_NUMBER=${BUILD_NUMBER} \
    GIT_COMMIT=${GIT_COMMIT}

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY src/ ./src/
COPY scripts/ ./scripts/
COPY webhook-receiver.js ./webhook-receiver.js
RUN node scripts/build.js

FROM node:20-alpine AS runtime
WORKDIR /app

ARG APP_VERSION=1.0.0
ARG DEPLOY_SOURCE=Docker
ARG BUILD_NUMBER=1
ARG GIT_COMMIT=local

LABEL org.opencontainers.image.title="cia3-student-portal" \
      org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.authors="Vishwas Vashishtha (2547255)" \
      org.opencontainers.image.license="MIT"

ENV NODE_ENV=production \
    PORT=8080 \
    APP_VERSION=${APP_VERSION} \
    DEPLOY_SOURCE=${DEPLOY_SOURCE} \
    BUILD_NUMBER=${BUILD_NUMBER} \
    GIT_COMMIT=${GIT_COMMIT}

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY package.json ./
COPY src/ ./src/
COPY webhook-receiver.js ./webhook-receiver.js

USER node
EXPOSE 8080 9099

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider "http://127.0.0.1:${PORT:-8080}/healthz" || exit 1

CMD ["node", "src/server.js"]

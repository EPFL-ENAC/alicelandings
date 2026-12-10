FROM node:26-alpine AS build-stage
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY ./ .
RUN npm run build && node compress.mjs dist/assets

# nginx as user 101 on port 8080, pinned by digest (nginx 1.30, stable).
FROM nginx/nginx-unprivileged:stable-alpine-slim@sha256:169b069632fc542f6cee7a4bc7df2c50c27364faa26df14a0fbff44ea2092607 AS production-stage
# Trivy stops the deploy on a HIGH or CRITICAL finding that has a fix. This
# upgrade takes the fixes that the base image does not have yet.
# GIT_SHA changes on each commit, so the upgrade never comes from the cache.
ARG GIT_SHA=local
USER root
RUN echo "Alpine packages upgraded at commit ${GIT_SHA}" && apk upgrade --no-cache
USER 101
COPY nginx.conf /etc/nginx/nginx.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build-stage /app/dist /app
EXPOSE 8080

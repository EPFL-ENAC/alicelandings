FROM node:26-alpine AS build-stage
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY ./ .
RUN npm run build && node compress.mjs dist/assets

FROM nginx:1.31-alpine AS production-stage
# Trivy stops the deploy on a HIGH or CRITICAL finding that has a fix. This
# upgrade takes the fixes that the base image does not have yet.
# GIT_SHA changes on each commit, so the upgrade never comes from the cache.
ARG GIT_SHA=local
RUN echo "Alpine packages upgraded at commit ${GIT_SHA}" && apk upgrade --no-cache
RUN mkdir /app
COPY nginx.conf /etc/nginx/nginx.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build-stage /app/dist /app

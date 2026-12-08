FROM node:26-alpine AS build-stage
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY ./ .
RUN npm run build

FROM nginx:1.31-alpine AS production-stage
# The base image lags behind the Alpine security fixes. The Trivy scan in the
# deploy workflow stops on a HIGH finding that has a fix.
RUN apk upgrade --no-cache
RUN mkdir /app
COPY nginx.conf /etc/nginx/nginx.conf
COPY security-headers.conf /etc/nginx/security-headers.conf
COPY --from=build-stage /app/dist /app

# Multi-stage: build the SPA with Node, then serve the static output with nginx. The final image
# carries only the compiled assets + nginx — no Node, no source, no node_modules.

FROM node:26-alpine AS build
WORKDIR /app

# Copy the lockfile first so `npm ci` is cached until dependencies actually change.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite inlines VITE_-prefixed env vars at build time, so the API base URL is baked into the bundle
# here. It's a build arg (not runtime) for that reason; pass it per environment via the compose build
# args or `docker build --build-arg`.
ARG VITE_API_BASE_URL
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM nginx:1.31-alpine AS runtime
# The image fills ${API_ORIGIN} in templates at start-up and writes the result to conf.d, replacing
# the default site. The API URL is an origin, so it doubles as the CSP's connect-src.
ARG VITE_API_BASE_URL
ENV API_ORIGIN=$VITE_API_BASE_URL
# The image sources these before filling the templates, and skips them without the exec bit.
COPY --chmod=0755 docker-entrypoint.d/ /docker-entrypoint.d/
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

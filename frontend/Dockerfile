# Build context: ./frontend
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# Copy only frontend source files so host node_modules, dist, or .env never enter the build stage
COPY index.html vite.config.js jsconfig.json ./
COPY public ./public
COPY src ./src

ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL}

RUN npm run build

FROM nginx:1.27-alpine

ENV BACKEND_HOST=vm2-api \
    BACKEND_PORT=8000 \
    TLS_ENABLED=false \
    TLS_SERVER_NAME=_ \
    TLS_REDIRECT_PORT= \
    HSTS_MAX_AGE=63072000

RUN mkdir -p /etc/nginx/templates-available /etc/nginx/certs /var/www/certbot

COPY nginx.conf.template /etc/nginx/templates-available/http.conf.template
COPY nginx-tls.conf.template /etc/nginx/templates-available/tls.conf.template
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY docker-entrypoint.d/15-configure-tls.sh /docker-entrypoint.d/15-configure-tls.sh

RUN sed -i 's/\r$//' /docker-entrypoint.d/15-configure-tls.sh \
    && chmod +x /docker-entrypoint.d/15-configure-tls.sh

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80 443

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
    CMD ["wget", "-qO-", "http://127.0.0.1/nginx-health"]

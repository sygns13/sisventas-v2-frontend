# syntax=docker/dockerfile:1
# Las imágenes base se fijan en plataforma/versions.env (SV_IMG_NODE, SV_IMG_NGINX).
ARG SV_IMG_NODE
ARG SV_IMG_NGINX

FROM ${SV_IMG_NODE} AS build
WORKDIR /src
ENV NG_CLI_ANALYTICS=false
COPY package.json package-lock.json .npmrc ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --ignore-scripts
COPY angular.json tsconfig.json tsconfig.app.json ./
COPY public ./public
COPY api ./api
COPY contratos/permisos ./contratos/permisos
COPY src ./src
COPY scripts/presupuestos.mjs ./scripts/
RUN npm run build && npm run presupuestos

FROM ${SV_IMG_NGINX}
USER root
# Parches de Alpine posteriores a la imagen base (la CI exige Trivy sin HIGH/CRITICAL con parche)
RUN apk upgrade --no-cache && rm -rf /usr/share/nginx/html/* /etc/nginx/conf.d/*
COPY --from=build /src/dist/frontend/browser /usr/share/nginx/html
COPY docker/nginx.conf /etc/nginx/sv.conf.template
COPY --chmod=755 docker/arranque.sh /arranque.sh
USER 101
EXPOSE 8080
ENTRYPOINT ["/arranque.sh"]

# =============================================================
#  Mi Nube — Dockerfile multi-stage
#  Stage 1: compila el frontend React (web/) → web/dist
#  Stage 2: imagen Node con el server + el dist copiado adentro
#
#  IMPORTANTE: el layout dentro del contenedor mantiene la
#  relación /app/server/src  ↔  /app/web/dist  para que la ruta
#  relativa ../../web/dist del server funcione igual que en local.
# =============================================================

# ---------- Stage 1: build del frontend ----------
FROM node:20-alpine AS web-build

WORKDIR /web

# Cachear dependencias
COPY web/package.json web/package-lock.json* ./
RUN npm install

# Copiar sources y compilar
COPY web/ ./
RUN npm run build
# → sale en /web/dist


# ---------- Stage 2: server de producción ----------
FROM node:20-alpine AS server

# Dependencias nativas para sharp (procesamiento de imágenes)
RUN apk add --no-cache python3 make g++ vips-dev wget

WORKDIR /app

# Instalar deps del server (solo producción)
COPY server/package.json server/package-lock.json* ./server/
WORKDIR /app/server
RUN npm install --production && npm cache clean --force

# Copiar código del server
COPY server/src ./src

# Traer el frontend ya compilado desde el stage anterior.
# Lo dejamos en /app/web/dist para que la ruta relativa que usa
# express.static (../../web/dist desde src/) resuelva bien.
COPY --from=web-build /web/dist /app/web/dist

# Crear storage (se monta como volumen en producción)
RUN mkdir -p /mnt/storage/files /mnt/storage/photos /mnt/storage/thumbnails

ENV NODE_ENV=production \
    STORAGE_PATH=/mnt/storage \
    PORT=3000

EXPOSE 3000

# Healthcheck: el endpoint raíz devuelve 200 (HTML o JSON fallback)
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:3000/ >/dev/null || exit 1

CMD ["node", "src/index.js"]

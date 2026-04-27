FROM node:20-alpine

# sharp necesita dependencias nativas
RUN apk add --no-cache python3 make g++ vips-dev

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY src/ ./src/

# Carpeta de storage (montada como volumen en producción)
RUN mkdir -p /mnt/storage/files /mnt/storage/photos /mnt/storage/thumbnails

ENV STORAGE_PATH=/mnt/storage
ENV PORT=3000

EXPOSE 3000

CMD ["node", "src/index.js"]

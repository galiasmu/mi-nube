# Mi Nube — Servidor API

API REST en Node.js/Express para el sistema de nube personal.

## Estructura

```
server/
├── src/
│   ├── index.js              ← entry point
│   ├── middleware/
│   │   └── auth.js           ← JWT
│   ├── routes/
│   │   ├── auth.js           ← POST /api/auth/login
│   │   ├── files.js          ← CRUD archivos
│   │   ├── photos.js         ← galería + thumbnails
│   │   └── storage.js        ← stats de espacio
│   └── utils/
│       └── disk.js           ← utilidades de disco
├── .env.example
├── Dockerfile
└── package.json
```

## Endpoints

### Auth
| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login con contraseña, devuelve JWT |
| GET | `/api/auth/verify` | Verifica si el token sigue activo |

### Archivos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/files?path=carpeta` | Lista archivos y carpetas |
| POST | `/api/files/upload?path=carpeta` | Sube archivos (multipart) |
| GET | `/api/files/download?path=archivo` | Descarga un archivo |
| DELETE | `/api/files?path=archivo` | Borra archivo o carpeta |
| POST | `/api/files/mkdir` | Crea carpeta |
| POST | `/api/files/rename` | Renombra archivo o carpeta |

### Fotos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/photos?page=1&limit=50` | Lista fotos paginadas |
| GET | `/api/photos/thumbnail?name=foto.jpg` | Thumbnail 300x300 (auto-generado) |
| GET | `/api/photos/view?name=foto.jpg` | Foto original |
| POST | `/api/photos/upload` | Sube fotos (genera thumbnails) |
| DELETE | `/api/photos?name=foto.jpg` | Borra foto y thumbnail |

### Storage
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/storage/stats` | Espacio usado, disponible, conteos |
| GET | `/api/storage/activity?limit=10` | Archivos recientes |

## Setup local (desarrollo)

```bash
cd server
cp .env.example .env
# Editá .env con tu contraseña y config

npm install
npm run dev
```

## Setup con Docker

```bash
# Copiar y completar variables
cp .env.example .env

# Levantar solo el servidor
docker compose up -d server

# Levantar con Cloudflare Tunnel (necesita CLOUDFLARE_TOKEN en .env)
docker compose --profile tunnel up -d
```

## Variables de entorno

| Variable | Default | Descripción |
|----------|---------|-------------|
| `PORT` | 3000 | Puerto del servidor |
| `STORAGE_PATH` | ./storage | Dónde se guardan los archivos |
| `JWT_SECRET` | — | Secret para firmar tokens (obligatorio en prod) |
| `ADMIN_PASSWORD` | admin123 | Contraseña del panel |
| `DEVICE_NAME` | Mi Nube | Nombre del dispositivo |
| `CLOUDFLARE_TOKEN` | — | Token del tunnel de Cloudflare |

## Próximos pasos

- [ ] Frontend React (panel web)
- [ ] App Flutter (Android/iOS)
- [ ] Cliente Windows (sync de carpeta)
- [ ] Script de instalación automática para el dispositivo

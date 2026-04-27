# Mi Nube — Nube personal local

Alternativa auto-hospedada a Google Drive y Google Photos, pensada para el mercado argentino. Corré tu propia nube en un mini PC en tu casa, sin suscripciones mensuales, accesible desde cualquier lugar del mundo vía Cloudflare Tunnel.

El hardware objetivo es un mini PC de ~$80-120 USD + un disco externo, y se deja enchufado 24/7 en casa. Apunta a uso personal propio (un solo usuario por instalación).

---

## Características

- **Archivos**: subida, descarga, explorador con carpetas, drag & drop, borrar y renombrar.
- **Fotos**: galería con thumbnails WebP generados automáticamente, lightbox, paginación.
- **Dashboard**: estadísticas de espacio usado y actividad reciente.
- **Auth**: login con contraseña única, JWT de 7 días, rate-limiting anti-fuerza-bruta.
- **Cliente web**: panel React accesible desde cualquier navegador.
- **Cliente Android**: app Flutter con sincronización automática de fotos en background (cada 1 hora).
- **Acceso remoto**: Cloudflare Tunnel resuelve el CG-NAT de los ISPs argentinos y la IP dinámica. 100% gratis, sin abrir puertos en el router.
- **Deploy con un comando**: `sudo bash install.sh` instala Docker, configura secretos y levanta todo.

---

## Arquitectura

```
 ┌─────────────────────────────────────────────────────────────┐
 │                    Mini PC (en casa, 24/7)                  │
 │                                                             │
 │   ┌──────────────────────────────┐    ┌──────────────────┐  │
 │   │  Contenedor: mi-nube-server  │    │  Contenedor:     │  │
 │   │  ────────────────────────    │    │  cloudflared     │  │
 │   │  Node.js 20 + Express        │◀───│  (Cloudflare     │  │
 │   │  Sirve API /api/*            │    │   Tunnel)        │  │
 │   │  Sirve frontend /dist/       │    │                  │  │
 │   └──────────────────────────────┘    └──────────────────┘  │
 │              │                                 ▲            │
 │              ▼                                 │            │
 │   ┌──────────────────────────────┐             │            │
 │   │  Volumen: /mnt/disco         │             │            │
 │   │   ├── files/                 │             │            │
 │   │   ├── photos/                │             │            │
 │   │   └── thumbnails/            │             │            │
 │   └──────────────────────────────┘             │            │
 │                                                │            │
 └────────────────────────────────────────────────┼────────────┘
                                                  │
                                                  │ HTTPS
                     ┌────────────────────────────┴─────────────┐
                     │                                          │
               ┌─────▼──────┐                        ┌──────────▼────┐
               │  Navegador │                        │  App Flutter  │
               │  (web)     │                        │  (Android)    │
               └────────────┘                        └───────────────┘
```

El backend corre en un solo contenedor Docker que expone el puerto 3000 y sirve tanto la API REST (`/api/*`) como el frontend React compilado (todo lo demás). El acceso remoto pasa por un túnel de Cloudflare: el contenedor `cloudflared` abre una conexión saliente a la red de Cloudflare, que después rutea el tráfico de tu subdominio hasta el mini PC. No hace falta abrir puertos ni tener IP fija.

---

## Estructura del repositorio

```
mi-nube-v2/
├── server/                     # Backend Node.js (API REST)
│   ├── src/
│   │   ├── index.js            # Entry point, middlewares, rutas
│   │   ├── middleware/
│   │   │   └── auth.js         # verifyToken + generateToken (JWT)
│   │   ├── routes/
│   │   │   ├── auth.js         # POST /login, GET /verify
│   │   │   ├── files.js        # CRUD archivos y carpetas
│   │   │   ├── photos.js       # Galería + thumbnails WebP
│   │   │   └── storage.js      # Stats de espacio, actividad
│   │   └── utils/
│   │       └── disk.js         # Tamaño de dirs, info de disco
│   ├── .env.example
│   ├── package.json
│   └── README.md               # Doc técnica detallada del server
│
├── web/                        # Frontend React (panel de usuario)
│   ├── src/
│   │   ├── main.jsx            # Bootstrap React
│   │   ├── App.jsx             # Routing + guard de rutas privadas
│   │   ├── api/client.js       # Axios + interceptor JWT
│   │   ├── context/
│   │   │   └── AuthContext.jsx # Estado global de sesión
│   │   ├── components/
│   │   │   └── Layout.jsx      # Sidebar + navegación
│   │   ├── pages/
│   │   │   ├── Login.jsx       # Pantalla de login
│   │   │   ├── Dashboard.jsx   # Stats + barra de disco + actividad
│   │   │   ├── Files.jsx       # Explorador drag & drop + breadcrumb
│   │   │   └── Photos.jsx      # Grid + lightbox + paginación
│   │   └── utils/helpers.js
│   ├── index.html
│   ├── vite.config.js          # Proxy /api → localhost:3000 en dev
│   └── package.json
│
├── app/                        # App Flutter (Android)
│   ├── lib/
│   │   ├── main.dart
│   │   ├── services/
│   │   │   ├── api_service.dart    # Cliente HTTP (Dio) + endpoints
│   │   │   └── sync_service.dart   # WorkManager (sync cada 1h)
│   │   └── screens/
│   │       ├── splash_screen.dart
│   │       ├── login_screen.dart   # URL del server + contraseña
│   │       ├── home_screen.dart
│   │       ├── photos_screen.dart  # Grid + lightbox + sync manual
│   │       ├── files_screen.dart   # Explorador + upload
│   │       └── profile_screen.dart # Stats + config + logout
│   ├── pubspec.yaml
│   └── android_manifest_instructions.xml
│
├── tunnel/                     # Cloudflare Tunnel (acceso remoto)
│   ├── setup-tunnel.sh         # Instala cloudflared, crea tunnel, DNS, systemd
│   └── config.yml.example
│
├── Dockerfile                  # Multi-stage: compila web + empaqueta server
├── docker-compose.yml          # Orquestación (server + cloudflared)
├── install.sh                  # Instalador one-shot para el mini PC
├── .dockerignore
├── .gitignore
└── README.md                   # Este archivo
```

---

## Stack técnico

**Backend (`server/`)**
- Node.js 20 + Express 4
- JWT (`jsonwebtoken`) para auth, `bcryptjs` para hashear la contraseña admin
- `multer` para uploads (multipart/form-data)
- `sharp` para generar thumbnails WebP 300x300
- `express-rate-limit` para anti fuerza-bruta en `/login`
- `fs-extra` para operaciones de filesystem
- `dotenv` para cargar variables de entorno

**Frontend web (`web/`)**
- React 18 + Vite 5
- React Router para navegación
- Axios con interceptor que inyecta el JWT en cada request y redirige a login si expira
- Tema oscuro propio (CSS vars en `index.css`)

**App Mobile (`app/`)**
- Flutter + Material 3
- Dio para HTTP
- WorkManager para sincronización en background cada 1 hora
- `photo_manager` para acceder a las fotos del dispositivo

**Infra**
- Docker + Docker Compose (multi-stage build)
- Cloudflare Tunnel (acceso remoto gratis, resuelve CG-NAT + IP dinámica)

---

## Setup local (desarrollo)

Requisitos: **Node.js 18+** y **npm**.

```powershell
# 1. Backend
cd server
npm install
# copiar y editar .env
cp .env.example .env
# editar .env con tu contraseña y un JWT_SECRET random
npm run dev      # nodemon, recarga en cambios
# queda en http://localhost:3000
```

En otra terminal:

```powershell
# 2. Frontend
cd web
npm install
npm run dev      # Vite con hot-reload
# queda en http://localhost:5173  (con proxy automático a :3000)
```

Abrí `http://localhost:5173/` en el navegador y entrá con la contraseña definida en `server/.env`.

### Probar el modo producción local (sin Vite)

Si querés ver cómo se comporta con el frontend compilado y servido por el backend:

```powershell
cd web
npm run build   # genera web/dist/
cd ../server
npm run dev
```

Ahora todo está en `http://localhost:3000/`.

---

## Deploy en el mini PC

Requisitos del mini PC:
- Ubuntu 22.04+ o Debian 12+ (ARM64 o x86_64)
- Conexión a internet
- Un disco donde guardar los archivos (puede ser el mismo del sistema o un externo USB)

**Paso 1 — Pasar los archivos del proyecto al mini PC**

Tres opciones:
- Copiar vía USB (si tenés acceso físico al mini PC).
- Clonar desde un repo git si subiste el código a GitHub/GitLab.
- `scp -r ./mi-nube-v2 usuario@ip-minipc:~/`.

**Paso 2 — Correr el instalador**

```bash
cd ~/mi-nube-v2
sudo bash install.sh
```

El script hace automáticamente:

1. Valida que sea Ubuntu/Debian y arquitectura soportada.
2. Instala Docker Engine + Compose plugin (método oficial de `get.docker.com`).
3. Agrega tu usuario al grupo `docker` (para no tener que usar `sudo` cada vez).
4. Te pregunta la ruta donde guardar archivos (default: `/mnt/disco`) y la crea.
5. Te pide una contraseña admin con confirmación.
6. Genera un `JWT_SECRET` aleatorio de 64 caracteres hex.
7. Buildea la imagen Docker (compila el frontend y lo empaqueta con el backend).
8. Levanta los contenedores.
9. Te muestra tu IP local y los próximos pasos.

Al terminar deberías poder acceder a `http://<ip-del-minipc>:3000` desde cualquier dispositivo de tu red local.

**Paso 3 (opcional) — Acceso remoto con Cloudflare Tunnel**

Requisitos: un dominio registrado en Cloudflare (aunque sea gratuito tipo `.tk`).

```bash
sudo bash tunnel/setup-tunnel.sh
```

El script crea el tunnel, el DNS y un servicio systemd. Después, pegá el token en `.env` como `CLOUDFLARE_TOKEN=...` y levantá con:

```bash
docker compose --profile tunnel up -d
```

A partir de ese momento, tu nube está disponible en `https://tu-subdominio.tu-dominio.com` desde cualquier lugar.

---

## Variables de entorno (`server/.env`)

| Variable | Default | Descripción |
|---|---|---|
| `PORT` | `3000` | Puerto del servidor |
| `STORAGE_PATH` | `./storage` | Carpeta donde se guardan archivos y fotos |
| `JWT_SECRET` | — | Secret para firmar los tokens. **Obligatorio** en producción |
| `ADMIN_PASSWORD` | — | Contraseña del panel |
| `DEVICE_NAME` | `Mi Nube` | Nombre que aparece en el panel |
| `CLOUDFLARE_TOKEN` | — | (Opcional) Token del tunnel para acceso remoto |

El `install.sh` genera este archivo automáticamente con secretos aleatorios y la contraseña que elijas.

---

## Endpoints de la API

Todas las rutas protegidas esperan el header `Authorization: Bearer <jwt>`.

**Auth** (rate-limited: 10 intentos cada 15min)

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/auth/login` | Body `{password}`. Devuelve `{token}` |
| `GET` | `/api/auth/verify` | Verifica que el token siga vigente |

**Archivos**

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/files?path=carpeta` | Lista archivos y carpetas |
| `POST` | `/api/files/upload?path=carpeta` | Sube archivos (multipart) |
| `GET` | `/api/files/download?path=archivo` | Descarga un archivo |
| `DELETE` | `/api/files?path=archivo` | Borra archivo o carpeta |
| `POST` | `/api/files/mkdir` | Crea carpeta `{path, name}` |
| `POST` | `/api/files/rename` | Renombra `{path, newName}` |

**Fotos**

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/photos?page=1&limit=50` | Lista paginada |
| `GET` | `/api/photos/thumbnail?name=...` | Thumbnail WebP 300x300 |
| `GET` | `/api/photos/view?name=...` | Foto original |
| `POST` | `/api/photos/upload` | Sube fotos (genera thumbnails) |
| `DELETE` | `/api/photos?name=...` | Borra foto y thumbnail |

**Storage**

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/storage/stats` | Total, usado, libre, conteos |
| `GET` | `/api/storage/activity?limit=10` | Archivos recientes |

---

## Troubleshooting

**El frontend no carga al abrir `index.html` con doble clic**
Normal — React/Vite necesitan un servidor HTTP. Usá `npm run dev` en `web/` (modo dev) o `npm run build` + abrir `http://localhost:3000/` (modo prod, servido por el backend).

**`npm install` tarda mucho o da error en `sharp`**
`sharp` necesita compilar dependencias nativas. En Windows puede requerir Build Tools. En Linux/macOS suele andar directo. Si falla, probá `npm install --include=optional sharp` o actualizá Node a 18+.

**El login devuelve 401 o 403**
- 401 = falta token. Asegurate de loguearte primero.
- 403 = token inválido o expirado. Cerrá sesión y volvé a entrar (el token dura 7 días).

**`Too many requests` al loguearte**
Te pasaste del rate limit (10 intentos en 15min). Esperá o reiniciá el contenedor para limpiar el contador en memoria.

**Docker Compose en Windows falla con "path not found" al montar `/mnt/disco`**
En Windows usá una ruta tipo `C:/Users/g-g-e/mi-nube-data:/mnt/storage` en `docker-compose.yml`. En el mini PC (Linux) `/mnt/disco` es el default.

**`.git` fantasma después de mover desde OneDrive**
OneDrive puede dejar archivos con atributos que Linux/WSL no puede leer. Borralos desde PowerShell con `Remove-Item -Recurse -Force .git` y volvé a `git init`.

---

## Seguridad (qué tener en cuenta)

- **El `.env` nunca se commitea.** Contiene el `JWT_SECRET` y la contraseña admin. Ya está en `.gitignore`.
- **`JWT_SECRET` debe ser largo y aleatorio.** El `install.sh` lo genera con 64 caracteres hex.
- **Contraseña admin**: es la única barrera. Elegí algo fuerte (mínimo 12 caracteres, mezcla de letras/números/símbolos). El sistema hashea la contraseña al iniciar (bcrypt), pero si alguien accede al `.env` la ve en claro hasta ese primer arranque.
- **Rate limiting**: 10 intentos cada 15min en `/login`. Si usás el tunnel de Cloudflare, además podés agregar reglas de WAF de Cloudflare.
- **HTTPS**: el Cloudflare Tunnel te da HTTPS automáticamente. En red local (sin tunnel) el tráfico va en HTTP plano — no accedas desde redes públicas sin el tunnel.
- **Path traversal**: el backend valida los paths de archivos para evitar que alguien lea `/etc/passwd` con `?path=../../etc/passwd`. Mantené el código actualizado.
- **Backups**: si el disco muere, perdés todo. Hacé un backup periódico de `/mnt/disco` (rsync a otro disco, por ejemplo).

---

## Roadmap / próximos pasos

- [ ] Cliente Windows (sync de carpeta al estilo Google Drive)
- [ ] Soporte multi-usuario (actualmente es single-user)
- [ ] Compartir archivos con link público temporal
- [ ] Vista previa de PDF y videos en el navegador
- [ ] Thumbnails para videos
- [ ] Versionado de archivos (guardar N versiones anteriores)
- [ ] App iOS
- [ ] Integración opcional con S3 / Backblaze B2 para backup automático

---

## Licencia

Proyecto personal de gali. Uso no comercial.

#!/usr/bin/env bash
# =============================================================
#  Mi Nube — Instalador automático (one-shot)
#  Uso:
#    sudo bash install.sh
#
#  Requisitos:
#    - Ubuntu 22.04+ / Debian 12+ (x86_64 o arm64)
#    - Conexión a internet
#    - Ejecutar con sudo (no como root puro vía login si es posible)
#
#  Qué hace:
#    1. Valida el sistema
#    2. Instala Docker Engine + Compose plugin (si falta)
#    3. Crea la carpeta de storage y la deja lista
#    4. Genera un .env con secretos aleatorios seguros
#    5. Construye e inicia los contenedores
#    6. Muestra resumen y próximos pasos (tunnel, etc.)
# =============================================================

set -Eeuo pipefail

# ---------- Colores ----------
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
BOLD='\033[1m'
NC='\033[0m'

log()   { echo -e "${GREEN}[✓]${NC} $*"; }
info()  { echo -e "${BLUE}[i]${NC} $*"; }
warn()  { echo -e "${YELLOW}[!]${NC} $*"; }
err()   { echo -e "${RED}[x]${NC} $*" >&2; }
die()   { err "$*"; exit 1; }

# ---------- Banner ----------
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║${NC}  ${BOLD}Mi Nube — Instalador automático${NC}                 ${GREEN}║${NC}"
echo -e "${GREEN}║${NC}  Nube personal local (Argentina)                  ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""

# ---------- 1. Validaciones del sistema ----------
info "Paso 1/6 — Validando sistema..."

if [ "$(id -u)" -ne 0 ]; then
  die "Este script necesita sudo. Ejecutá: sudo bash install.sh"
fi

# Usuario real (el que corrió sudo), para agregarlo al grupo docker después
REAL_USER="${SUDO_USER:-$USER}"
REAL_HOME=$(getent passwd "$REAL_USER" | cut -d: -f6)

# Detectar distro
if [ ! -f /etc/os-release ]; then
  die "No se pudo detectar la distribución (falta /etc/os-release)"
fi
. /etc/os-release
case "${ID:-}" in
  ubuntu|debian|raspbian) log "Sistema detectado: $PRETTY_NAME" ;;
  *) warn "Distro '$ID' no probada — el script asume apt. Continuando…" ;;
esac

# Detectar arquitectura
ARCH=$(uname -m)
case "$ARCH" in
  x86_64|aarch64|armv7l) log "Arquitectura: $ARCH" ;;
  *) die "Arquitectura no soportada: $ARCH" ;;
esac

# Directorio del proyecto = directorio donde vive este script
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
log "Directorio del proyecto: $PROJECT_DIR"

# Verificar que estén los archivos esperados
for f in docker-compose.yml server/Dockerfile server/.env.example; do
  [ -f "$f" ] || die "Falta archivo esperado: $f  (corré este script desde la raíz del repo)"
done
log "Archivos del proyecto verificados"
echo ""

# ---------- 2. Instalar Docker ----------
info "Paso 2/6 — Instalando Docker y Compose..."

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  log "Docker y Compose ya instalados ($(docker --version))"
else
  apt-get update -y
  apt-get install -y --no-install-recommends \
    ca-certificates curl gnupg lsb-release

  if ! command -v docker >/dev/null 2>&1; then
    info "Instalando Docker Engine (método oficial)..."
    curl -fsSL https://get.docker.com | sh
    log "Docker instalado"
  fi

  # Compose plugin (get.docker.com ya lo incluye, pero por las dudas)
  if ! docker compose version >/dev/null 2>&1; then
    apt-get install -y docker-compose-plugin || true
  fi

  systemctl enable --now docker
  log "Servicio docker habilitado y activo"
fi

# Agregar usuario al grupo docker (evita tener que usar sudo para docker)
if [ -n "$REAL_USER" ] && [ "$REAL_USER" != "root" ]; then
  if ! id -nG "$REAL_USER" | grep -qw docker; then
    usermod -aG docker "$REAL_USER"
    warn "Agregado $REAL_USER al grupo 'docker'. Cerrá y reabrí sesión para que aplique."
  fi
fi
echo ""

# ---------- 3. Preparar storage ----------
info "Paso 3/6 — Configurando storage..."

DEFAULT_STORAGE="/mnt/disco"
read -rp "¿Ruta donde se guardan los archivos? [${DEFAULT_STORAGE}]: " STORAGE_PATH || true
STORAGE_PATH="${STORAGE_PATH:-$DEFAULT_STORAGE}"

mkdir -p "$STORAGE_PATH"/{files,photos,thumbnails}
# El contenedor corre como root por defecto; si querés cambiarlo, ajustá el Dockerfile.
chmod -R 775 "$STORAGE_PATH"
log "Storage listo en: $STORAGE_PATH"

# Si el usuario eligió algo distinto al default del docker-compose, lo reemplazamos
if [ "$STORAGE_PATH" != "/mnt/disco" ]; then
  # Backup del compose original la primera vez
  [ -f docker-compose.yml.bak ] || cp docker-compose.yml docker-compose.yml.bak
  # Reemplazar la ruta del volumen
  sed -i "s|- /mnt/disco:/mnt/storage|- ${STORAGE_PATH}:/mnt/storage|" docker-compose.yml
  log "docker-compose.yml actualizado con la ruta elegida"
fi
echo ""

# ---------- 4. Configurar .env ----------
info "Paso 4/6 — Generando configuración (.env)..."

ENV_FILE="$PROJECT_DIR/.env"

if [ -f "$ENV_FILE" ]; then
  warn ".env ya existe — no lo sobreescribo. Si querés regenerarlo, borralo y volvé a correr el script."
else
  # Pedir contraseña de admin
  while true; do
    read -rsp "Contraseña para el panel admin (mínimo 8 caracteres): " ADMIN_PASSWORD
    echo ""
    if [ "${#ADMIN_PASSWORD}" -lt 8 ]; then
      warn "Muy corta, probá de nuevo."
      continue
    fi
    read -rsp "Repetila: " ADMIN_PASSWORD2
    echo ""
    if [ "$ADMIN_PASSWORD" != "$ADMIN_PASSWORD2" ]; then
      warn "No coincide, probá de nuevo."
      continue
    fi
    break
  done

  read -rp "Nombre del dispositivo [Mi Nube]: " DEVICE_NAME || true
  DEVICE_NAME="${DEVICE_NAME:-Mi Nube}"

  # JWT_SECRET aleatorio (64 bytes hex)
  JWT_SECRET="$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | xxd -p -c 64)"

  cat > "$ENV_FILE" <<EOF
# Generado automáticamente por install.sh — $(date -Iseconds)
PORT=3000
STORAGE_PATH=/mnt/storage
JWT_SECRET=${JWT_SECRET}
ADMIN_PASSWORD=${ADMIN_PASSWORD}
DEVICE_NAME=${DEVICE_NAME}

# Completar después de correr tunnel/setup-tunnel.sh
# CLOUDFLARE_TOKEN=
# PUBLIC_URL=
EOF
  chmod 600 "$ENV_FILE"
  chown "$REAL_USER:$REAL_USER" "$ENV_FILE" 2>/dev/null || true
  log ".env generado con secretos aleatorios (permisos 600)"
fi
echo ""

# ---------- 5. Build + up ----------
info "Paso 5/6 — Construyendo e iniciando contenedores..."

docker compose pull || true
docker compose build
docker compose up -d server
log "Contenedor 'server' corriendo"

# Esperar a que el server responda
info "Esperando a que el server esté listo..."
for i in {1..30}; do
  if curl -fsS -o /dev/null "http://localhost:3000/api/auth/verify" --max-time 2 \
     || curl -fsS -o /dev/null "http://localhost:3000/" --max-time 2; then
    log "Server respondiendo en http://localhost:3000"
    break
  fi
  sleep 1
  [ "$i" -eq 30 ] && warn "El server no respondió en 30s — revisá 'docker compose logs server'"
done
echo ""

# ---------- 6. Resumen ----------
info "Paso 6/6 — ¡Listo!"
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║${NC}  ${BOLD}Mi Nube instalada y corriendo${NC}                   ${GREEN}║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
IP_LOCAL=$(hostname -I 2>/dev/null | awk '{print $1}')
echo -e "  ${BOLD}Acceso local:${NC}     http://${IP_LOCAL:-localhost}:3000"
echo -e "  ${BOLD}Storage:${NC}          $STORAGE_PATH"
echo -e "  ${BOLD}Config:${NC}           $ENV_FILE"
echo ""
echo -e "  ${BOLD}Comandos útiles:${NC}"
echo -e "    docker compose logs -f server     # ver logs en vivo"
echo -e "    docker compose restart server     # reiniciar"
echo -e "    docker compose down               # parar todo"
echo -e "    docker compose up -d              # volver a levantar"
echo ""
echo -e "  ${BOLD}Próximo paso (opcional) — Acceso remoto con Cloudflare:${NC}"
echo -e "    1) Tené un dominio en Cloudflare (podés usar uno gratis tipo .tk o comprar uno)"
echo -e "    2) Corré:  sudo bash tunnel/setup-tunnel.sh"
echo -e "    3) Pegá el TOKEN del tunnel en .env como CLOUDFLARE_TOKEN=..."
echo -e "    4) Levantá con:  docker compose --profile tunnel up -d"
echo ""
if id -nG "$REAL_USER" | grep -qw docker; then :; else
  warn "Recordá: cerrá y reabrí sesión para poder usar 'docker' sin sudo."
fi
echo ""
